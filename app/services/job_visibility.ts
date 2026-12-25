import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import Job from '#models/job'
import { requestAccess } from '#services/permission_service'

type Ctx = { auth: { getUserOrFail(): { id: number } } }

/** Today in the UK, so a job appears at midnight UK time all year round. */
export const ukToday = () => DateTime.now().setZone('Europe/London').toISODate()!

/**
 * The jobs the signed-in user is on but must not see yet, because their
 * "show from" date has not come. The person who created the job and anyone
 * with full access always see it, and a completed job is never hidden.
 */
export async function hiddenJobIds(ctx: Ctx): Promise<number[]> {
  const access = await requestAccess(ctx)
  if (access.fullAccess) return []
  const userId = ctx.auth.getUserOrFail().id
  const rows = await db
    .from('jobs')
    .join('job_users', 'job_users.job_id', 'jobs.id')
    .where('job_users.user_id', userId)
    .whereNot('jobs.status', 'completed')
    .where('jobs.visible_from', '>', ukToday())
    .where((q) => q.whereNull('jobs.created_by').orWhereNot('jobs.created_by', userId))
    .select('jobs.id')
  return rows.map((r) => Number(r.id))
}

/** Finds a job; one the signed-in user must not see yet is "not found". */
export async function findVisibleJob(ctx: Ctx, id: number | string) {
  return Job.query()
    .where('id', id)
    .whereNotIn('id', await hiddenJobIds(ctx))
    .firstOrFail()
}

/** Only the person who created the job, or someone with full access, sets the date. */
export async function ensureCanSetVisibleFrom(ctx: Ctx, job: Job) {
  if (job.createdBy === ctx.auth.getUserOrFail().id) return
  const access = await requestAccess(ctx)
  if (access.fullAccess) return
  throw new Exception('Only the person who created the job can change when it shows', {
    status: 403,
    code: 'E_FORBIDDEN',
  })
}
