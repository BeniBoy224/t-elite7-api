import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import Job from '#models/job'
import MaintenancePlan from '#models/maintenance_plan'
import Machine from '#models/machine'
import User from '#models/user'
import Customer from '#models/customer'
import { notifyVisitMade } from '#services/notification_service'

export const today = () => DateTime.utc().startOf('day')

export const jobReference = (id: number) => `JOB-${String(id).padStart(4, '0')}`

/** The plan's newest job that is not completed yet, if any. */
export function openJobFor(planId: number, client?: any) {
  return Job.query(client ? { client } : undefined)
    .where('plan_id', planId)
    .whereNot('status', 'completed')
    .orderBy('id', 'desc')
    .first()
}

/** The first visit date on or after `from` (skips visits that were missed). */
export function nextOnOrAfter(plan: MaintenancePlan, date: DateTime, from: DateTime) {
  let next = date
  // Guard against a bad interval making this loop forever.
  for (let i = 0; i < 5000 && next < from; i++) next = plan.step(next)
  return next
}

/** True when the plan's next visit is close enough to make its job now. */
export function isInWindow(plan: MaintenancePlan, on = today()) {
  return plan.nextDue.minus({ days: plan.leadDays }) <= on
}

/**
 * Makes the job for one plan's next visit and moves the plan on to the visit
 * after that. Runs in its own transaction with the plan row locked, so two
 * runs at the same time cannot make the same visit twice.
 *
 * Without `force` nothing is made unless the visit is inside the plan's lead
 * time. Either way nothing is made while the plan still has an open job, so
 * visits never pile up: the next one is made once the last one is done.
 */
export async function generateForPlan(
  planId: number,
  opts: { force?: boolean; userId?: number | null } = {}
): Promise<Job | null> {
  const made = await db.transaction(async (trx) => {
    const plan = await MaintenancePlan.query({ client: trx })
      .where('id', planId)
      .forUpdate()
      .firstOrFail()
    if (!plan.isActive) {
      if (opts.force) throw new Exception('This plan is paused. Resume it first.', { status: 422 })
      return null
    }
    if (!opts.force && !isInWindow(plan)) return null

    const open = await openJobFor(plan.id, trx)
    if (open) {
      if (opts.force) {
        throw new Exception(
          `This plan already has an open job (${jobReference(open.id)}). Complete it first.`,
          { status: 422 }
        )
      }
      return null
    }

    const machine = await Machine.findOrFail(plan.machineId, { client: trx })
    if (machine.status !== 'active') {
      if (opts.force) {
        throw new Exception('This machine is not in service, so no visit was made', {
          status: 422,
        })
      }
      return null
    }
    const customer = await Customer.findOrFail(machine.customerId, { client: trx })

    const job = await Job.create(
      {
        title: plan.title,
        jobType: plan.jobType,
        status: 'open',
        customerId: customer.id,
        customerName: customer.name,
        machineId: machine.id,
        planId: plan.id,
        description: plan.description,
        scheduledFor: plan.nextDue,
        createdBy: opts.userId ?? plan.createdBy ?? null,
      },
      { client: trx }
    )
    await job.related('machines').attach({ [machine.id]: { position: 0 } }, trx)

    const wanted: number[] = Array.isArray(plan.defaultUserIds) ? plan.defaultUserIds : []
    if (wanted.length) {
      const active = await User.query({ client: trx })
        .whereIn('id', wanted)
        .where('is_active', true)
        .select('id')
      if (active.length) {
        await job.related('people').attach(
          active.map((u) => u.id),
          trx
        )
      }
    }

    plan.nextDue = nextOnOrAfter(plan, plan.step(plan.nextDue), today())
    plan.lastGeneratedAt = DateTime.utc()
    await plan.useTransaction(trx).save()
    return job
  })
  if (made) notifyVisitMade(made, opts.userId)
  return made
}

/**
 * Makes the jobs for every active plan whose next visit is within its lead
 * time. Called by the scheduler every hour, by `node ace maintenance:run`
 * and by POST /maintenance/run.
 */
export async function generateDueJobs(userId?: number | null) {
  const on = today()
  // Only plans whose window has opened; the exact check is repeated per plan.
  const plans = await MaintenancePlan.query()
    .where('is_active', true)
    .whereRaw('next_due - lead_days <= ?', [on.toISODate()!])
    .select('id')
  const created: Job[] = []
  for (const { id } of plans) {
    try {
      const job = await generateForPlan(id, { userId })
      if (job) created.push(job)
    } catch (error) {
      logger.error({ err: error, planId: id }, 'maintenance: could not make the job for a plan')
    }
  }
  if (created.length) {
    logger.info({ count: created.length }, 'maintenance: made jobs for planned visits')
  }
  return created
}
