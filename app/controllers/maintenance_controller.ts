import type { HttpContext } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import MaintenancePlan from '#models/maintenance_plan'
import Machine from '#models/machine'
import Job from '#models/job'
import User from '#models/user'
import {
  createPlanValidator,
  updatePlanValidator,
  planListValidator,
  upcomingValidator,
} from '#validators/asset'
import {
  generateDueJobs,
  generateForPlan,
  isInWindow,
  jobReference,
  today,
} from '#services/maintenance_service'
import { audit } from '#services/audit_service'
import { hiddenJobIds } from '#services/job_visibility'

const nameOf = (user: { fullName: string | null; email: string }) =>
  user.fullName?.trim() || user.email

type Extras = {
  machines: Map<number, Machine>
  openJobs: Map<number, Job>
  lastDone: Map<number, Job>
  names: Map<number, string>
  /** Jobs the signed-in user must not see yet (their "show from" date is ahead). */
  hidden: Set<number>
}

/** Loads what the plan list shows next to each plan: machine, open job, last visit, people. */
export async function loadPlanExtras(
  plans: MaintenancePlan[],
  hiddenIds: number[]
): Promise<Extras> {
  const planIds = plans.map((p) => p.id)
  const machineIds = [...new Set(plans.map((p) => p.machineId))]
  const userIds = [...new Set(plans.flatMap((p) => (p.defaultUserIds as number[]) ?? []))]

  const [machines, jobs, users] = await Promise.all([
    machineIds.length
      ? Machine.query()
          .whereIn('id', machineIds)
          .preload('customer', (c) => c.select('id', 'name'))
      : [],
    planIds.length ? Job.query().whereIn('plan_id', planIds).orderBy('id', 'desc') : ([] as Job[]),
    userIds.length ? User.query().whereIn('id', userIds) : [],
  ])

  const openJobs = new Map<number, Job>()
  const lastDone = new Map<number, Job>()
  for (const job of jobs) {
    const pid = job.planId!
    if (job.status !== 'completed') {
      if (!openJobs.has(pid)) openJobs.set(pid, job)
    } else {
      const prev = lastDone.get(pid)
      if (!prev || (job.completedAt && prev.completedAt && job.completedAt > prev.completedAt)) {
        lastDone.set(pid, job)
      }
    }
  }
  return {
    machines: new Map(machines.map((m) => [m.id, m])),
    openJobs,
    lastDone,
    names: new Map(users.map((u) => [u.id, nameOf(u)])),
    hidden: new Set(hiddenIds),
  }
}

/**
 * How the apps see a plan. `state` is:
 *   overdue   - the visit date has passed and the work is not done
 *   due_soon  - a job has been made, or will be at the next check
 *   scheduled - the next visit is further away than the lead time
 *   paused    - the plan is switched off
 */
export function presentPlan(plan: MaintenancePlan, x: Extras) {
  const machine = x.machines.get(plan.machineId)
  const open = x.openJobs.get(plan.id)
  const last = x.lastDone.get(plan.id)
  const on = today()
  const visitDate = open?.scheduledFor ?? plan.nextDue
  let state: 'overdue' | 'due_soon' | 'scheduled' | 'paused'
  if (!plan.isActive) state = 'paused'
  else if (visitDate < on) state = 'overdue'
  else if (open || isInWindow(plan, on)) state = 'due_soon'
  else state = 'scheduled'

  const ids: number[] = plan.defaultUserIds ?? []
  return {
    id: plan.id,
    title: plan.title,
    jobType: plan.jobType,
    description: plan.description,
    machineId: plan.machineId,
    machineName: machine?.name ?? null,
    machineStatus: machine?.status ?? null,
    customerId: machine?.customerId ?? null,
    customerName: machine?.customer?.name ?? null,
    intervalValue: plan.intervalValue,
    intervalUnit: plan.intervalUnit,
    nextDue: plan.nextDue.toISODate(),
    leadDays: plan.leadDays,
    isActive: plan.isActive,
    people: ids.map((id) => ({ id, name: x.names.get(id) ?? 'Removed user' })),
    state,
    /** The date of the next visit still to do (the open job's date when there is one). */
    nextVisit: visitDate.toISODate()!,
    openJob:
      open && !x.hidden.has(open.id)
        ? {
            id: open.id,
            reference: jobReference(open.id),
            status: open.status,
            scheduledFor: open.scheduledFor?.toISODate() ?? null,
          }
        : null,
    lastCompleted: last
      ? { id: last.id, reference: jobReference(last.id), completedAt: last.completedAt }
      : null,
    lastGeneratedAt: plan.lastGeneratedAt,
    createdAt: plan.createdAt,
  }
}

async function checkUsers(ids: number[] | undefined) {
  if (!ids) return undefined
  const unique = [...new Set(ids)]
  if (unique.length) {
    const found = await User.query().whereIn('id', unique).where('is_active', true)
    if (found.length !== unique.length) {
      throw new Exception('One of the people chosen is not an active user', { status: 422 })
    }
  }
  return unique
}

/** Validated dates as a plain day in UTC (the scheduler works in UTC days). */
const toDay = (d: DateTime) => DateTime.fromISO(d.toISODate()!, { zone: 'utc' })

async function present(ctx: HttpContext, plan: MaintenancePlan) {
  return presentPlan(plan, await loadPlanExtras([plan], await hiddenJobIds(ctx)))
}

export default class MaintenanceController {
  async index(ctx: HttpContext) {
    const { request } = ctx
    const {
      q,
      customerId,
      machineId,
      show = 'active',
    } = await request.validateUsing(planListValidator, { data: request.qs() })
    const query = MaintenancePlan.query().orderBy('next_due').limit(2000)
    if (show === 'active') query.where('is_active', true)
    if (show === 'paused') query.where('is_active', false)
    if (machineId) query.where('machine_id', machineId)
    if (customerId) query.whereHas('machine', (m) => m.where('customer_id', customerId))
    if (q) {
      query.where((b) => {
        b.whereILike('title', `%${q}%`).orWhereHas('machine', (m) =>
          m
            .whereILike('name', `%${q}%`)
            .orWhereILike('asset_tag', `%${q}%`)
            .orWhereHas('customer', (c) => c.whereILike('name', `%${q}%`))
        )
      })
    }
    const plans = await query
    const extras = await loadPlanExtras(plans, await hiddenJobIds(ctx))
    const data = plans
      .map((p) => presentPlan(p, extras))
      .sort((a, b) => (a.nextVisit < b.nextVisit ? -1 : a.nextVisit > b.nextVisit ? 1 : 0))
    return { data }
  }

  async show(ctx: HttpContext) {
    const plan = await MaintenancePlan.findOrFail(ctx.params.id)
    const jobs = await Job.query()
      .where('plan_id', plan.id)
      .whereNotIn('id', await hiddenJobIds(ctx))
      .preload('people')
      .preload('completer')
      .orderBy('id', 'desc')
      .limit(200)
    return {
      data: {
        ...(await present(ctx, plan)),
        jobs: jobs.map((j) => ({
          id: j.id,
          reference: jobReference(j.id),
          title: j.title,
          status: j.status,
          scheduledFor: j.scheduledFor?.toISODate() ?? null,
          completedAt: j.completedAt,
          completedByName: j.completer ? nameOf(j.completer) : null,
          people: j.people.map((u) => ({ id: u.id, name: nameOf(u) })),
        })),
      },
    }
  }

  /**
   * Creates a plan. If the first visit is already within the lead time its
   * job is made straight away.
   */
  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createPlanValidator)
    await Machine.findOrFail(payload.machineId)
    const userIds = await checkUsers(payload.userIds)
    const plan = await MaintenancePlan.create({
      machineId: payload.machineId,
      title: payload.title,
      jobType: payload.jobType ?? 'service',
      description: payload.description ?? null,
      intervalValue: payload.intervalValue,
      intervalUnit: payload.intervalUnit,
      nextDue: toDay(payload.nextDue),
      leadDays: payload.leadDays ?? 14,
      defaultUserIds: userIds ?? [],
      isActive: payload.isActive ?? true,
      createdBy: ctx.auth.getUserOrFail().id,
    })
    await audit(ctx, 'maintenance.created', { type: 'maintenance_plan', id: plan.id })
    const job = await generateForPlan(plan.id, { userId: ctx.auth.getUserOrFail().id })
    await plan.refresh()
    return ctx.response.created({
      data: {
        ...(await present(ctx, plan)),
        createdJob: job ? { id: job.id, reference: jobReference(job.id) } : null,
      },
    })
  }

  async update(ctx: HttpContext) {
    const plan = await MaintenancePlan.findOrFail(ctx.params.id)
    const payload = await ctx.request.validateUsing(updatePlanValidator)
    if (payload.machineId) await Machine.findOrFail(payload.machineId)
    const userIds = await checkUsers(payload.userIds)

    if (payload.machineId !== undefined) plan.machineId = payload.machineId
    if (payload.title !== undefined) plan.title = payload.title
    if (payload.jobType !== undefined) plan.jobType = payload.jobType
    if (payload.description !== undefined) plan.description = payload.description
    if (payload.intervalValue !== undefined) plan.intervalValue = payload.intervalValue
    if (payload.intervalUnit !== undefined) plan.intervalUnit = payload.intervalUnit
    if (payload.nextDue !== undefined) plan.nextDue = toDay(payload.nextDue)
    if (payload.leadDays !== undefined) plan.leadDays = payload.leadDays
    if (userIds !== undefined) plan.defaultUserIds = userIds
    if (payload.isActive !== undefined) plan.isActive = payload.isActive
    await plan.save()
    await audit(ctx, 'maintenance.updated', { type: 'maintenance_plan', id: plan.id })

    const job = await generateForPlan(plan.id, { userId: ctx.auth.getUserOrFail().id })
    await plan.refresh()
    return {
      data: {
        ...(await present(ctx, plan)),
        createdJob: job ? { id: job.id, reference: jobReference(job.id) } : null,
      },
    }
  }

  /** Admin only. Jobs the plan made are kept. */
  async destroy(ctx: HttpContext) {
    const plan = await MaintenancePlan.findOrFail(ctx.params.id)
    await plan.delete()
    await audit(
      ctx,
      'maintenance.deleted',
      { type: 'maintenance_plan', id: plan.id },
      { title: plan.title }
    )
    return ctx.response.noContent()
  }

  /** Makes the job for the next visit now, without waiting for the lead time. */
  async generate(ctx: HttpContext) {
    const plan = await MaintenancePlan.findOrFail(ctx.params.id)
    const job = await generateForPlan(plan.id, { force: true, userId: ctx.auth.getUserOrFail().id })
    await audit(
      ctx,
      'maintenance.job_created',
      { type: 'maintenance_plan', id: plan.id },
      { jobId: job?.id }
    )
    await plan.refresh()
    return {
      data: {
        ...(await present(ctx, plan)),
        createdJob: job ? { id: job.id, reference: jobReference(job.id) } : null,
      },
    }
  }

  /** Runs the scheduled check now (makes every job that is due soon). */
  async run(ctx: HttpContext) {
    const jobs = await generateDueJobs(ctx.auth.getUserOrFail().id)
    if (jobs.length) await audit(ctx, 'maintenance.run', undefined, { created: jobs.length })
    return {
      data: {
        created: jobs.map((j) => ({
          id: j.id,
          reference: jobReference(j.id),
          title: j.title,
          customerName: j.customerName,
          scheduledFor: j.scheduledFor?.toISODate() ?? null,
        })),
      },
    }
  }

  /**
   * The visits coming up in the next `days` days (default 90): open plan
   * jobs plus the dates each active plan will fall due, for a forecast.
   */
  async upcoming(ctx: HttpContext) {
    const { request } = ctx
    const { days = 90 } = await request.validateUsing(upcomingValidator, { data: request.qs() })
    const on = today()
    const until = on.plus({ days })
    const plans = await MaintenancePlan.query()
      .where('is_active', true)
      .where('next_due', '<=', until.toISODate()!)
    const extras = await loadPlanExtras(plans, await hiddenJobIds(ctx))
    const visits: {
      planId: number
      title: string
      machineId: number
      machineName: string | null
      customerName: string | null
      date: string
      jobId: number | null
      jobReference: string | null
      overdue: boolean
    }[] = []
    for (const plan of plans) {
      const machine = extras.machines.get(plan.machineId)
      const base = {
        planId: plan.id,
        title: plan.title,
        machineId: plan.machineId,
        machineName: machine?.name ?? null,
        customerName: machine?.customer?.name ?? null,
      }
      const open = extras.openJobs.get(plan.id)
      if (open?.scheduledFor) {
        visits.push({
          ...base,
          date: open.scheduledFor.toISODate()!,
          jobId: extras.hidden.has(open.id) ? null : open.id,
          jobReference: extras.hidden.has(open.id) ? null : jobReference(open.id),
          overdue: open.scheduledFor < on,
        })
      }
      let next = plan.nextDue
      for (let i = 0; i < 400 && next <= until; i++) {
        visits.push({
          ...base,
          date: next.toISODate()!,
          jobId: null,
          jobReference: null,
          overdue: next < on,
        })
        next = plan.step(next)
      }
    }
    visits.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    return { data: visits.slice(0, 2000) }
  }
}
