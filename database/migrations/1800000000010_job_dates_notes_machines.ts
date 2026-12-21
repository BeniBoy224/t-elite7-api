import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Jobs can run over several days (scheduled_for = from, scheduled_until = to),
 * have longer notes (used mainly by "Other" jobs) and cover several machines.
 *
 * jobs.machine_id is kept as the first machine so planned maintenance, old
 * clients and reports keep working; job_machines lists every machine on the job.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('jobs', (table) => {
      table.date('scheduled_until').nullable()
      table.text('notes').nullable()
    })

    this.schema.createTable('job_machines', (table) => {
      table
        .integer('job_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('jobs')
        .onDelete('CASCADE')
      table
        .integer('machine_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('machines')
        .onDelete('CASCADE')
      table.integer('position').notNullable().defaultTo(0)
      table.primary(['job_id', 'machine_id'])
      table.index(['machine_id'])
    })

    this.defer(async (db) => {
      await db.rawQuery(
        'INSERT INTO job_machines (job_id, machine_id, position) SELECT id, machine_id, 0 FROM jobs WHERE machine_id IS NOT NULL'
      )
    })
  }

  async down() {
    this.schema.dropTable('job_machines')
    this.schema.alterTable('jobs', (table) => {
      table.dropColumn('scheduled_until')
      table.dropColumn('notes')
    })
  }
}
