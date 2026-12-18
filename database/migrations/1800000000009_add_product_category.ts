import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Products get a category (e.g. "Feeders"). Free text like supplier: the apps
 * offer a drop-down of categories already used plus "Add a new category".
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('products', (table) => {
      table.string('category', 100).nullable().index()
    })
  }

  async down() {
    this.schema.alterTable('products', (table) => {
      table.dropColumn('category')
    })
  }
}
