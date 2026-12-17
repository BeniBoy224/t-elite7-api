import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Asset management and planned preventive maintenance.
 *
 * - machines get the details an asset register needs (make, asset tag,
 *   install date, warranty, in service or not).
 * - maintenance_plans: a recurring service on a machine. The API creates the
 *   job for each visit automatically a set number of days before it is due.
 * - jobs.plan_id links a job back to the plan that created it.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('machines', (table) => {
      table.string('manufacturer', 200).nullable()
      table.string('asset_tag', 100).nullable()
      table.date('install_date').nullable()
      table.date('warranty_expires').nullable()
      table.string('status', 30).notNullable().defaultTo('active')
      table.index(['asset_tag'])
      table.index(['status'])
    })

    this.schema.createTable('maintenance_plans', (table) => {
      table.increments('id').notNullable()
      table
        .integer('machine_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('machines')
        .onDelete('CASCADE')
      table.string('title', 200).notNullable()
      table.string('job_type', 30).notNullable().defaultTo('service')
      table.text('description').nullable()
      // Every N days / weeks / months / years.
      table.integer('interval_value').notNullable()
      table.string('interval_unit', 10).notNullable()
      // Date of the next visit that has not had a job made yet.
      table.date('next_due').notNullable()
      // The job is created this many days before the visit is due.
      table.integer('lead_days').notNullable().defaultTo(14)
      // People put on each job it creates (JSON array of user ids).
      table.text('default_user_ids').nullable()
      table.boolean('is_active').notNullable().defaultTo(true)
      table.timestamp('last_generated_at').nullable()
      table
        .integer('created_by')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['machine_id'])
      table.index(['is_active', 'next_due'])
    })

    this.schema.alterTable('jobs', (table) => {
      table
        .integer('plan_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('maintenance_plans')
        .onDelete('SET NULL')
      table.index(['plan_id'])
      table.index(['machine_id'])
    })
  }

  async down() {
    this.schema.alterTable('jobs', (table) => {
      table.dropIndex(['machine_id'])
      table.dropForeign(['plan_id'])
      table.dropIndex(['plan_id'])
      table.dropColumn('plan_id')
    })
    this.schema.dropTable('maintenance_plans')
    this.schema.alterTable('machines', (table) => {
      table.dropIndex(['asset_tag'])
      table.dropIndex(['status'])
      table.dropColumn('manufacturer')
      table.dropColumn('asset_tag')
      table.dropColumn('install_date')
      table.dropColumn('warranty_expires')
      table.dropColumn('status')
    })
  }
}
