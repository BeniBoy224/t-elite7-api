import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

/**
 * Makes the jobs for planned maintenance visits that are due soon. The API
 * already does this every hour while it runs; use this to do it right now.
 *
 *   node ace maintenance:run
 */
export default class MaintenanceRun extends BaseCommand {
  static commandName = 'maintenance:run'
  static description = 'Create jobs for planned maintenance visits that are coming up'
  static options: CommandOptions = { startApp: true }

  async run() {
    const { generateDueJobs, jobReference } = await import('#services/maintenance_service')
    const jobs = await generateDueJobs()
    if (!jobs.length) {
      this.logger.info('No planned visits need a job right now')
      return
    }
    for (const job of jobs) {
      this.logger.success(
        `${jobReference(job.id)} ${job.title} (${job.customerName}) due ${job.scheduledFor?.toISODate()}`
      )
    }
  }
}
