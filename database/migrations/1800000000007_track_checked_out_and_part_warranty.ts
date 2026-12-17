import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Checked-out stock stays "ours" until it is used on a completed job, and
 * parts can carry a warranty.
 *
 * - products.checked_out_quantity: items out with people (taken off the
 *   shelf but not used yet). Low stock reminders count shelf + checked out.
 * - stock_movements.out_change: how a movement changed the checked-out count.
 *   A person's outstanding items = SUM(out_change) for their name.
 * - job_parts: who the part was taken from (person_name), when it was used
 *   (used_at, set when the job is completed) and its warranty.
 * - products.warranty_months: default warranty for that part when fitted.
 *
 * Existing data is carried over: the check out / check in history is
 * replayed to work out what each person still has, and parts already on
 * jobs that are not completed yet go back to being "checked out" to the
 * person who added them (they were taken off stock straight away before).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('products', (table) => {
      table.integer('checked_out_quantity').notNullable().defaultTo(0)
      table.integer('warranty_months').nullable()
    })
    this.schema.alterTable('stock_movements', (table) => {
      table.integer('out_change').notNullable().defaultTo(0)
    })
    this.schema.alterTable('job_parts', (table) => {
      table.string('person_name', 200).nullable()
      table.timestamp('used_at').nullable()
      table.integer('warranty_months').nullable()
      table.date('warranty_expires').nullable()
      table.index(['used_at'])
    })

    this.defer(async (db) => {
      await db.transaction(async (trx) => {
        // 1. Parts on jobs that are not completed: their stock movements were
        //    "used on job"; they become a check out to the person who added
        //    them (and a part taken off such a job becomes a check in).
        const openJobs = await trx.from('jobs').whereNot('status', 'completed').select('id')
        for (const { id } of openJobs) {
          const ref = `JOB-${String(id).padStart(4, '0')}`
          await trx
            .from('stock_movements')
            .where('movement_type', 'job')
            .whereNull('unit_id')
            .whereLike('notes', `${ref}:%`)
            .update({ movement_type: 'check_out' })
          await trx
            .from('stock_movements')
            .where('movement_type', 'job_return')
            .whereNull('unit_id')
            .whereLike('notes', `Taken off ${ref}:%`)
            .update({ movement_type: 'check_in' })
        }

        // 2. Replay check outs / check ins per person and product, in order.
        //    A check in only reduces what that person has out; anything over
        //    that is a plain add to the shelf.
        const rows = await trx
          .from('stock_movements')
          .whereIn('movement_type', ['check_out', 'check_in'])
          .whereNull('unit_id')
          .whereNotNull('person_name')
          .orderBy('id')
          .select('id', 'product_id', 'person_name', 'movement_type', 'quantity_change')
        const balance = new Map<string, number>()
        const perProduct = new Map<number, number>()
        for (const row of rows) {
          const key = `${row.product_id}|${row.person_name}`
          const have = balance.get(key) ?? 0
          const qty = Math.abs(Number(row.quantity_change))
          const change = row.movement_type === 'check_out' ? qty : -Math.min(qty, have)
          balance.set(key, have + change)
          perProduct.set(row.product_id, (perProduct.get(row.product_id) ?? 0) + change)
          if (change !== 0) {
            await trx.from('stock_movements').where('id', row.id).update({ out_change: change })
          }
        }

        // 3. Serial-numbered units that are checked out count as out too.
        const units = await trx
          .from('units')
          .where('status', 'checked_out')
          .groupBy('product_id')
          .select('product_id')
          .count('* as n')
        for (const u of units) {
          perProduct.set(u.product_id, (perProduct.get(u.product_id) ?? 0) + Number(u.n))
        }
        for (const [productId, out] of perProduct) {
          if (out > 0) {
            await trx.from('products').where('id', productId).update({ checked_out_quantity: out })
          }
        }

        // 4. Job parts: who they came from, and when completed jobs used them.
        await trx.rawQuery(`
          UPDATE job_parts jp
          SET person_name = COALESCE(NULLIF(TRIM(u.full_name), ''), u.email)
          FROM users u
          WHERE u.id = jp.added_by
        `)
        await trx.rawQuery(`
          UPDATE job_parts jp
          SET used_at = j.completed_at
          FROM jobs j
          WHERE j.id = jp.job_id AND j.status = 'completed'
        `)
      })
    })
  }

  async down() {
    this.schema.alterTable('job_parts', (table) => {
      table.dropIndex(['used_at'])
      table.dropColumn('person_name')
      table.dropColumn('used_at')
      table.dropColumn('warranty_months')
      table.dropColumn('warranty_expires')
    })
    this.schema.alterTable('stock_movements', (table) => {
      table.dropColumn('out_change')
    })
    this.schema.alterTable('products', (table) => {
      table.dropColumn('checked_out_quantity')
      table.dropColumn('warranty_months')
    })
  }
}
