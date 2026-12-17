import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('products', (table) => {
      table.increments('id').notNullable()
      table.string('barcode', 128).notNullable().unique()
      table.string('name', 200).notNullable()
      table.text('description').nullable()
      table.string('supplier', 200).nullable()
      table.string('image_path', 255).nullable()
      table.integer('quantity').notNullable().defaultTo(0)
      // Money is stored in minor units (pence/cents) to avoid rounding errors.
      table.integer('cost_price').notNullable().defaultTo(0)
      table.integer('customer_price').notNullable().defaultTo(0)
      // Low stock threshold and supplier delivery estimate.
      table.integer('reorder_level').notNullable().defaultTo(0)
      table.integer('reorder_quantity').notNullable().defaultTo(0)
      table.integer('lead_time_days').notNullable().defaultTo(7)
      // Outstanding supplier order, so reminders know it is already handled.
      table.integer('on_order_quantity').notNullable().defaultTo(0)
      table.timestamp('ordered_at').nullable()
      table.timestamp('expected_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['name'])
    })

    this.schema.raw(
      'ALTER TABLE products ADD CONSTRAINT products_quantity_non_negative CHECK (quantity >= 0)'
    )
  }

  async down() {
    this.schema.dropTable('products')
  }
}
