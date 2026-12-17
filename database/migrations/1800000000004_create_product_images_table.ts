import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Products can have several pictures. `products.image_path` stays as the
 * first ("cover") picture so lists and older app versions keep working.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('product_images', (table) => {
      table.increments('id').notNullable()
      table
        .integer('product_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('products')
        .onDelete('CASCADE')
      table.string('path', 255).notNullable()
      table.timestamp('created_at').notNullable()
      table.index(['product_id'])
    })

    // Carry over the picture each product already has.
    this.defer(async (db) => {
      await db.rawQuery(
        `INSERT INTO product_images (product_id, path, created_at)
         SELECT id, image_path, COALESCE(updated_at, created_at) FROM products WHERE image_path IS NOT NULL`
      )
    })
  }

  async down() {
    this.schema.dropTable('product_images')
  }
}
