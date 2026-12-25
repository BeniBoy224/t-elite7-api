import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The day a job shows up for the people assigned to it (empty = straight
 * away). Who can see it before then is decided in services/job_visibility.ts.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('jobs', (table) => {
      table.date('visible_from').nullable()
    })
  }

  async down() {
    this.schema.alterTable('jobs', (table) => {
      table.dropColumn('visible_from')
    })
  }
}
