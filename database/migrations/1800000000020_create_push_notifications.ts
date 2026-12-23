import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Push notifications for the phone app.
 *
 * - push_devices: phones that get notifications. Each belongs to the sign-in
 *   (access token) that registered it, so signing out, changing a password or
 *   deactivating an account stops them without any extra code.
 * - push_settings: which kinds a person has turned off (JSON, kind -> false).
 * - push_sent: reminders already sent, so each goes out only once even if the
 *   API restarts.
 * - push_tickets: sent messages whose delivery still has to be checked.
 * - push_low_stock: products already reported as low, so people hear about a
 *   product once when it runs low and not again until it has recovered.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('push_devices', (table) => {
      table.increments('id')
      table
        .integer('user_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
        .index()
      table
        .integer('access_token_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('auth_access_tokens')
        .onDelete('CASCADE')
        .index()
      table.string('token', 200).notNullable().unique()
      table.string('platform', 20).notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })

    this.schema.createTable('push_settings', (table) => {
      table
        .integer('user_id')
        .primary()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.text('settings').notNullable()
      table.timestamp('updated_at')
    })

    this.schema.createTable('push_sent', (table) => {
      table.increments('id')
      table
        .integer('user_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.string('key', 200).notNullable()
      table.timestamp('created_at').notNullable().index()
      table.unique(['user_id', 'key'])
    })

    this.schema.createTable('push_tickets', (table) => {
      table.string('id', 100).primary()
      table
        .integer('device_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('push_devices')
        .onDelete('CASCADE')
      table.timestamp('created_at').notNullable().index()
    })

    this.schema.createTable('push_low_stock', (table) => {
      table
        .integer('product_id')
        .primary()
        .unsigned()
        .references('id')
        .inTable('products')
        .onDelete('CASCADE')
      table.boolean('out_of_stock').notNullable()
      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable('push_low_stock')
    this.schema.dropTable('push_tickets')
    this.schema.dropTable('push_sent')
    this.schema.dropTable('push_settings')
    this.schema.dropTable('push_devices')
  }
}
