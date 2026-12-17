import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Jobs: a piece of work for a customer (service, fix or new install), the
 * people on it, the parts used (taken out of stock) and a signed service sheet.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('jobs', (table) => {
      table.increments('id').notNullable()
      table.string('title', 200).notNullable()
      table.string('job_type', 30).notNullable()
      table.string('status', 30).notNullable().defaultTo('open')
      table
        .integer('customer_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('customers')
        .onDelete('SET NULL')
      // Kept so the job still shows the company if the customer is deleted.
      table.string('customer_name', 200).notNullable()
      table
        .integer('machine_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('machines')
        .onDelete('SET NULL')
      table.text('description').nullable()
      table.date('scheduled_for').nullable()
      // Service sheet: answers are JSON keyed by field so fields can change later.
      table.text('sheet_answers').nullable()
      table.string('signature_path', 255).nullable()
      table.string('signed_by_name', 200).nullable()
      table.timestamp('signed_at').nullable()
      table.timestamp('sheet_completed_at').nullable()
      table.timestamp('completed_at').nullable()
      table
        .integer('completed_by')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table
        .integer('created_by')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['status'])
      table.index(['customer_id'])
    })

    this.schema.createTable('job_users', (table) => {
      table
        .integer('job_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('jobs')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.primary(['job_id', 'user_id'])
    })

    this.schema.createTable('job_parts', (table) => {
      table.increments('id').notNullable()
      table
        .integer('job_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('jobs')
        .onDelete('CASCADE')
      table
        .integer('product_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('products')
        .onDelete('SET NULL')
      table
        .integer('unit_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('units')
        .onDelete('SET NULL')
      // Copies so the record stays readable if the product is deleted later.
      table.string('product_name', 200).notNullable()
      table.string('barcode', 128).nullable()
      table.string('serial_number', 200).nullable()
      table.integer('quantity').notNullable()
      table
        .integer('added_by')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('created_at').notNullable()
      table.index(['job_id'])
    })
  }

  async down() {
    this.schema.dropTable('job_parts')
    this.schema.dropTable('job_users')
    this.schema.dropTable('jobs')
  }
}
