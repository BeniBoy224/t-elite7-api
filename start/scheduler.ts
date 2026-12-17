/*
|--------------------------------------------------------------------------
| Planned maintenance scheduler
|--------------------------------------------------------------------------
|
| While the API is running it checks the maintenance plans shortly after it
| starts and then every hour, and makes the jobs for visits that are coming
| up. Nothing else needs to be set up. (`node ace maintenance:run` does the
| same check by hand.)
|
*/

import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import { generateDueJobs } from '#services/maintenance_service'

const HOUR = 60 * 60 * 1000

async function tick() {
  try {
    await generateDueJobs()
  } catch (error) {
    logger.error({ err: error }, 'maintenance: scheduled check failed')
  }
}

app.ready(() => {
  const first = setTimeout(tick, 15_000)
  const every = setInterval(tick, HOUR)
  first.unref()
  every.unref()
  app.terminating(() => {
    clearTimeout(first)
    clearInterval(every)
  })
})
