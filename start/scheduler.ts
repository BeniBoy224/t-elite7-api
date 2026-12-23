/*
|--------------------------------------------------------------------------
| Scheduler: planned maintenance and phone notifications
|--------------------------------------------------------------------------
|
| While the API is running it checks the maintenance plans shortly after it
| starts and then every hour, and makes the jobs for visits that are coming
| up. Nothing else needs to be set up. (`node ace maintenance:run` does the
| same check by hand.)
|
| Every 5 minutes it also sends the job reminders and low stock alerts that
| are due to the phone app (see app/services/notification_service.ts).
|
*/

import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { generateDueJobs } from '#services/maintenance_service'
import { runNotificationChecks } from '#services/notification_service'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

async function tick() {
  try {
    await generateDueJobs()
  } catch (error) {
    logger.error({ err: error }, 'maintenance: scheduled check failed')
  }
}

let checking = false
async function notify() {
  // A slow run must not overlap the next one, or alerts could go out twice.
  if (checking) return
  checking = true
  try {
    await runNotificationChecks()
  } catch (error) {
    logger.error({ err: error }, 'push: scheduled check failed')
  } finally {
    checking = false
  }
}

app.ready(() => {
  const first = setTimeout(tick, 15_000)
  const every = setInterval(tick, HOUR)
  const reminders = setInterval(notify, 5 * MINUTE)
  first.unref()
  every.unref()
  reminders.unref()
  app.terminating(() => {
    clearTimeout(first)
    clearInterval(every)
    clearInterval(reminders)
  })
})
