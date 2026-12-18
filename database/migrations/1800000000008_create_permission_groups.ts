import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Permission groups replace the old admin/staff role.
 *
 * - groups: a named set of permissions ("stock.view", "jobs.edit", ...),
 *   stored as a JSON list. all_access = can do everything, including
 *   permissions added in future versions.
 * - user_groups: which groups each user is in (a user can be in several).
 * - users.permission_overrides: individual settings on one user, as JSON
 *   { "stock.delete": true, "stock.prices": false }: true adds a permission
 *   their groups don't give, false takes one away.
 *
 * Existing accounts keep exactly what they could do before: admins go into
 * Admin (full access) and staff into Staff, a group with the same access the
 * old staff role had. Owner, Sales and Engineer are added ready to use.
 * The old users.role column is removed.
 *
 * The permission names are written out here (not imported from the app) so
 * this migration keeps working if the list changes later.
 */
const SALES = [
  'stock.view',
  'stock.create',
  'stock.edit',
  'checkinout.use',
  'reminders.view',
  'tracker.view',
  'customers.view',
  'customers.create',
  'customers.edit',
  'assets.view',
  'jobs.view',
  'maintenance.view',
  'exports.use',
]

const ENGINEER = [
  'stock.view',
  'checkinout.use',
  'reminders.view',
  'tracker.view',
  'tracker.create',
  'tracker.edit',
  'customers.view',
  'assets.view',
  'jobs.view',
  'jobs.create',
  'jobs.edit',
  'maintenance.view',
]

/** What the old "staff" role could do: everything except deletes and admin. */
const STAFF = [
  'stock.view',
  'stock.create',
  'stock.edit',
  'stock.prices',
  'stock.adjust',
  'checkinout.use',
  'reminders.view',
  'tracker.view',
  'tracker.create',
  'tracker.edit',
  'customers.view',
  'customers.create',
  'customers.edit',
  'assets.view',
  'assets.create',
  'assets.edit',
  'jobs.view',
  'jobs.create',
  'jobs.edit',
  'maintenance.view',
  'maintenance.create',
  'maintenance.edit',
  'reports.view',
  'exports.use',
]

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('groups', (table) => {
      table.increments('id')
      table.string('name', 100).notNullable().unique()
      table.string('description', 500).nullable()
      table.boolean('all_access').notNullable().defaultTo(false)
      table.text('permissions').notNullable().defaultTo('[]')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.schema.createTable('user_groups', (table) => {
      table.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE')
      table.integer('group_id').unsigned().notNullable().references('groups.id').onDelete('CASCADE')
      table.primary(['user_id', 'group_id'])
      table.index(['group_id'])
    })

    this.schema.alterTable('users', (table) => {
      table.text('permission_overrides').nullable()
    })

    this.defer(async (db) => {
      await db.transaction(async (trx) => {
        const now = new Date()
        const make = async (
          name: string,
          description: string,
          allAccess: boolean,
          permissions: string[]
        ) => {
          const [row] = await trx
            .table('groups')
            .insert({
              name,
              description,
              all_access: allAccess,
              permissions: JSON.stringify(permissions),
              created_at: now,
              updated_at: now,
            })
            .returning('id')
          return Number(typeof row === 'object' ? row.id : row)
        }

        await make('Owner', 'Can do everything', true, [])
        const adminId = await make('Admin', 'Can do everything', true, [])
        await make(
          'Sales',
          'Customers, stock (no price changes or deletes), check in/out, low stock, CSV exports',
          false,
          SALES
        )
        await make(
          'Engineer',
          'Jobs, tracker, check in/out; view stock, customers, assets and maintenance',
          false,
          ENGINEER
        )
        const staffId = await make(
          'Staff',
          'Same access as the old "staff" role: everything except deletes and managing users',
          false,
          STAFF
        )

        const users = await trx.from('users').select('id', 'role')
        for (const u of users) {
          await trx
            .table('user_groups')
            .insert({ user_id: u.id, group_id: u.role === 'admin' ? adminId : staffId })
        }

        await trx.rawQuery('ALTER TABLE users DROP COLUMN role')
      })
    })
  }

  async down() {
    this.schema.alterTable('users', (table) => {
      table.string('role', 20).notNullable().defaultTo('staff')
    })
    this.defer(async (db) => {
      await db.rawQuery(`
        UPDATE users SET role = 'admin'
        WHERE id IN (
          SELECT ug.user_id FROM user_groups ug
          JOIN groups g ON g.id = ug.group_id
          WHERE g.all_access = true
        )
      `)
    })
    this.schema.alterTable('users', (table) => {
      table.dropColumn('permission_overrides')
    })
    this.schema.dropTable('user_groups')
    this.schema.dropTable('groups')
  }
}
