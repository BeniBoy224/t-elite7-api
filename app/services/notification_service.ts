import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Job from '#models/job'
import { lowStockReport } from '#services/stock_service'
import { checkReceipts, inBackground, pushTo } from '#services/push_service'

/**
 * What the phone app gets notified about, and when. Nobody is told about
 * something they did themselves. The kinds (and who can get each) are in
 * push_service.ts.
 */

/** Reminders go by UK time; the server itself runs on UTC. */
const ZONE = 'Europe/London'
const DAY_BEFORE_HOUR = 17
const OVERDUE_HOUR = 8
/** No reminders this late, e.g. when the API was down at the usual time. */
const LATEST_HOUR = 21

const reference = (id: number) => `JOB-${String(id).padStart(4, '0')}`
const day = (date: DateTime) => date.setLocale('en-GB').toFormat('ccc d LLL')

function dates(job: Job) {
  if (!job.scheduledFor) return null
  return job.scheduledUntil
    ? `${day(job.scheduledFor)} to ${day(job.scheduledUntil)}`
    : day(job.scheduledFor)
}

/** e.g. "Fit new feeder for Acme Boards, Tue 5 Jan". */
function summary(job: Job) {
  const when = dates(job)
  return `${job.title} for ${job.customerName}${when ? `, ${when}` : ''}`
}

const others = (ids: number[], actorId?: number | null) => ids.filter((id) => id !== actorId)

async function peopleOn(jobId: number): Promise<number[]> {
  const rows = await db.from('job_users').where('job_id', jobId).select('user_id')
  return rows.map((r) => Number(r.user_id))
}

/** People were put on a job (a new job, an edited one, or a planned visit). */
export function notifyAssigned(job: Job, userIds: number[], actorId?: number | null) {
  inBackground(() =>
    pushTo(others(userIds, actorId), 'job_assigned', {
      title: `New job: ${reference(job.id)}`,
      body: summary(job),
      url: `/jobs/${job.id}`,
    })
  )
}

/** A planned maintenance visit made its job: tells the people the plan puts on it. */
export function notifyVisitMade(job: Job, actorId?: number | null) {
  inBackground(async () => notifyAssigned(job, await peopleOn(job.id), actorId))
}

/** What people on a job would want to know has changed. */
export type JobSnapshot = {
  people: number[]
  machines: number[]
  dates: string
  details: string
}

export async function snapshot(job: Job): Promise<JobSnapshot> {
  const machines = await db
    .from('job_machines')
    .where('job_id', job.id)
    .orderBy('position')
    .select('machine_id')
  return {
    people: await peopleOn(job.id),
    machines: machines.map((m) => Number(m.machine_id)),
    dates: `${job.scheduledFor?.toISODate() ?? ''}/${job.scheduledUntil?.toISODate() ?? ''}`,
    details: JSON.stringify([
      job.title,
      job.jobType,
      job.customerId,
      job.description || null,
      job.notes || null,
    ]),
  }
}

/** A job was edited: tells people put on it, taken off it, and still on it. */
export function notifyEdited(job: Job, before: JobSnapshot, after: JobSnapshot, actorId: number) {
  const added = after.people.filter((id) => !before.people.includes(id))
  const removed = before.people.filter((id) => !after.people.includes(id))
  const stayed = after.people.filter((id) => before.people.includes(id))
  const url = `/jobs/${job.id}`

  if (added.length) notifyAssigned(job, added, actorId)
  if (removed.length) {
    inBackground(() =>
      pushTo(others(removed, actorId), 'job_updated', {
        title: `${reference(job.id)}: no longer yours`,
        body: `You have been taken off ${job.title} for ${job.customerName}`,
        url,
      })
    )
  }

  const moved = before.dates !== after.dates
  const changed =
    before.details !== after.details || before.machines.join() !== after.machines.join()
  if (!moved && !changed) return
  inBackground(() =>
    pushTo(others(stayed, actorId), 'job_updated', {
      title: `${reference(job.id)} ${moved ? 'has new dates' : 'was changed'}`,
      body: moved && !dates(job) ? `${summary(job)}. It has no date now.` : summary(job),
      url,
    })
  )
}

export function notifyReopened(job: Job, actorId: number) {
  inBackground(async () =>
    pushTo(others(await peopleOn(job.id), actorId), 'job_updated', {
      title: `${reference(job.id)} was reopened`,
      body: summary(job),
      url: `/jobs/${job.id}`,
    })
  )
}

/** `people` were on the job (their link to it is deleted with it). */
export function notifyDeleted(job: Job, people: number[], actorId: number) {
  inBackground(() =>
    pushTo(others(people, actorId), 'job_updated', {
      title: `${reference(job.id)} was deleted`,
      body: summary(job),
      url: '/jobs',
    })
  )
}

export function notifyCompleted(job: Job, actorName: string, actorId: number) {
  inBackground(async () => {
    const people = await peopleOn(job.id)
    if (job.createdBy) people.push(job.createdBy)
    await pushTo(others(people, actorId), 'job_completed', {
      title: `${reference(job.id)} completed`,
      body: `${job.title} for ${job.customerName}, completed by ${actorName}`,
      url: `/jobs/${job.id}`,
    })
  })
}

/** Jobs starting tomorrow (from 5pm) and jobs that ran out yesterday (from 8am). */
export async function sendJobReminders(now = DateTime.now()) {
  const local = now.setZone(ZONE)
  if (local.hour >= LATEST_HOUR) return
  const open = () => Job.query().whereNot('status', 'completed')

  if (local.hour >= DAY_BEFORE_HOUR) {
    const tomorrow = local.plus({ days: 1 }).toISODate()!
    for (const job of await open().where('scheduled_for', tomorrow)) {
      await pushTo(
        await peopleOn(job.id),
        'job_reminder',
        {
          title: `Tomorrow: ${job.title}`,
          body: `${reference(job.id)} for ${job.customerName}`,
          url: `/jobs/${job.id}`,
        },
        `tomorrow:${job.id}:${tomorrow}`
      )
    }
  }

  if (local.hour >= OVERDUE_HOUR) {
    const yesterday = local.minus({ days: 1 }).toISODate()!
    const late = await open().whereRaw('COALESCE(scheduled_until, scheduled_for) = ?', [yesterday])
    for (const job of late) {
      await pushTo(
        await peopleOn(job.id),
        'job_reminder',
        {
          title: `Overdue: ${job.title}`,
          body: `${reference(job.id)} for ${job.customerName} was due to finish yesterday`,
          url: `/jobs/${job.id}`,
        },
        `overdue:${job.id}:${yesterday}`
      )
    }
  }
}

/**
 * Tells everyone who can see the low stock list about products that have
 * just joined it or just run out. Products that recover are forgotten, so
 * the next time they run low counts as news again.
 */
export async function sendLowStockAlerts() {
  const entries = await lowStockReport()
  const reported = await db.from('push_low_stock')
  const known = new Map<number, boolean>(
    reported.map((r) => [Number(r.product_id), !!r.out_of_stock])
  )
  const isOut = (e: (typeof entries)[number]) => e.urgency === 'out_of_stock'
  const news = entries.filter((e) => {
    const wasOut = known.get(e.product.id)
    return wasOut === undefined || (isOut(e) && !wasOut)
  })

  const stillLow = new Set(entries.map((e) => e.product.id))
  const recovered = [...known.keys()].filter((id) => !stillLow.has(id))
  if (recovered.length) await db.from('push_low_stock').whereIn('product_id', recovered).delete()
  for (const entry of entries) {
    if (known.get(entry.product.id) === isOut(entry)) continue
    await db
      .table('push_low_stock')
      .insert({ product_id: entry.product.id, out_of_stock: isOut(entry), created_at: new Date() })
      .onConflict('product_id')
      .merge(['out_of_stock'])
  }
  if (!news.length) return

  const users = await db.from('users').where('is_active', true).select('id')
  const [first] = news
  await pushTo(
    users.map((u) => Number(u.id)),
    'low_stock',
    news.length === 1
      ? {
          title: `${isOut(first) ? 'Out of stock' : 'Low stock'}: ${first.product.name}`,
          body: first.reason,
          url: '/reminders',
        }
      : {
          title: `${news.length} products are low or out of stock`,
          body: news
            .slice(0, 5)
            .map((e) => e.product.name)
            .join(', ')
            .concat(news.length > 5 ? ` and ${news.length - 5} more` : ''),
          url: '/reminders',
        }
  )
}

/** Everything that runs on a timer (see start/scheduler.ts). */
export async function runNotificationChecks() {
  await sendJobReminders()
  await sendLowStockAlerts()
  await checkReceipts()
  // Reminder keys hold a date, so old ones can never come up again.
  await db
    .from('push_sent')
    .where('created_at', '<', DateTime.now().minus({ days: 30 }).toJSDate())
    .delete()
}
