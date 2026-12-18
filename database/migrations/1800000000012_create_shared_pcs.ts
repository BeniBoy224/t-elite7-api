import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Shared PCs and personal "stay signed in" for the Windows app.
 *
 * - users.account_type: 'person' (normal) or 'shared_pc'. A shared PC
 *   account can't use any screen or data; it is only used to turn a PC into
 *   a shared PC.
 * - users.failed_pins: wrong PINs in a row on shared PCs. 5 turns the PIN
 *   off until the person sets a new one.
 * - shared_pcs: the PCs set up as shared. The app keeps a random secret;
 *   the server keeps only its SHA-256. With it, the PC lists everyone and
 *   they sign in with their name and PIN.
 * - device_logins (from the previous migration) now means "keep me signed in"
 *   on a personal laptop: no PIN.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('users', (table) => {
      table.string('account_type', 20).notNullable().defaultTo('person')
      table.integer('failed_pins').notNullable().defaultTo(0)
    })

    this.schema.createTable('shared_pcs', (table) => {
      table.increments('id')
      table.string('name', 200).notNullable()
      table.string('secret_hash', 64).notNullable().unique()
      /** The shared PC account that set it up. */
      table
        .integer('set_up_by')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.timestamp('last_used_at').nullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
    })
  }

  async down() {
    this.schema.dropTable('shared_pcs')
    this.schema.alterTable('users', (table) => {
      table.dropColumn('account_type')
      table.dropColumn('failed_pins')
    })
  }
}
