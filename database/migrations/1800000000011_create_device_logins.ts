import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Quick PIN sign-in on the Windows app.
 *
 * - users.pin_hash: the person's 4-digit PIN (hashed). Set the first time
 *   they sign in on a PC with their password.
 * - device_logins: the PCs that remember a person. The app keeps a random
 *   secret for each remembered person; the server keeps only its SHA-256.
 *   Signing in with the PIN needs both, so a PIN alone is no use anywhere
 *   else. Five wrong PINs delete the row (back to the password), and so
 *   does 3 weeks without a sign-in on that PC.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.string('pin_hash').nullable()
    })

    this.schema.createTable('device_logins', (table) => {
      table.increments('id')
      table
        .integer('user_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      /** Random id the app makes once per PC (per Windows account). */
      table.string('device_id', 64).notNullable()
      /** Shown on the Users screen, e.g. "Workshop PC". */
      table.string('device_name', 200).nullable()
      table.string('secret_hash', 64).notNullable()
      table.integer('failed_pins').notNullable().defaultTo(0)
      table.timestamp('last_used_at').nullable()
      table.timestamp('expires_at').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.unique(['user_id', 'device_id'])
    })
  }

  async down() {
    this.schema.dropTable('device_logins')
    this.schema.alterTable('users', (table) => {
      table.dropColumn('pin_hash')
    })
  }
}
