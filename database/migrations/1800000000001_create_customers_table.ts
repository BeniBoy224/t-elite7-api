import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('customers', (table) => {
      table.increments('id').notNullable()
      table.string('name', 200).notNullable()
      table.string('contact_name', 200).nullable()
      table.string('email', 254).nullable()
      table.string('phone', 50).nullable()
      table.text('address').nullable()
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['name'])
    })

    this.schema.createTable('machines', (table) => {
      table.increments('id').notNullable()
      table
        .integer('customer_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('customers')
        .onDelete('CASCADE')
      table.string('name', 200).notNullable()
      table.string('model', 200).nullable()
      table.string('serial_number', 200).nullable()
      table.string('location', 200).nullable()
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['customer_id'])
    })
  }

  async down() {
    this.schema.dropTable('machines')
    this.schema.dropTable('customers')
  }
}
