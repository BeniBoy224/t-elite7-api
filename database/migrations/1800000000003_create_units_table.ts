import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    /**
     * A "unit" is one physical, serial-numbered item of a product. The tracker
     * (status, customer, machine and history timeline) works on units.
     */
    this.schema.createTable('units', (table) => {
      table.increments('id').notNullable()
      table
        .integer('product_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('products')
        .onDelete('RESTRICT')
      table.string('serial_number', 200).notNullable().unique()
      table.string('status', 30).notNullable().defaultTo('in_stock')
      table
        .integer('customer_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('customers')
        .onDelete('SET NULL')
      table
        .integer('machine_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('machines')
        .onDelete('SET NULL')
      table.string('held_by', 200).nullable()
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['product_id'])
      table.index(['customer_id'])
      table.index(['status'])
    })

    this.schema.createTable('unit_events', (table) => {
      table.increments('id').notNullable()
      table
        .integer('unit_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('units')
        .onDelete('CASCADE')
      table.string('event_type', 30).notNullable()
      table.string('from_status', 30).nullable()
      table.string('to_status', 30).nullable()
      table
        .integer('customer_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('customers')
        .onDelete('SET NULL')
      table
        .integer('machine_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('machines')
        .onDelete('SET NULL')
      table.string('person_name', 200).nullable()
      table.text('notes').nullable()
      table
        .integer('user_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['unit_id', 'created_at'])
    })

    this.schema.createTable('stock_movements', (table) => {
      table.increments('id').notNullable()
      table
        .integer('product_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('products')
        .onDelete('CASCADE')
      table
        .integer('unit_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('units')
        .onDelete('SET NULL')
      table.string('movement_type', 30).notNullable()
      // Signed change in quantity: positive in, negative out.
      table.integer('quantity_change').notNullable()
      table.integer('quantity_after').notNullable()
      table.string('person_name', 200).nullable()
      table.text('notes').nullable()
      table
        .integer('user_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['product_id', 'created_at'])
    })

    this.schema.createTable('audit_logs', (table) => {
      table.increments('id').notNullable()
      table
        .integer('user_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.string('action', 100).notNullable()
      table.string('entity_type', 50).nullable()
      table.integer('entity_id').nullable()
      table.string('ip_address', 64).nullable()
      table.text('details').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['created_at'])
    })
  }

  async down() {
    this.schema.dropTable('audit_logs')
    this.schema.dropTable('stock_movements')
    this.schema.dropTable('unit_events')
    this.schema.dropTable('units')
  }
}
