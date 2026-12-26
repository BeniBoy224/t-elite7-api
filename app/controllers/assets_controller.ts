import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import Machine from '#models/machine'
import Customer from '#models/customer'
import Job, { SHEET_FIELDS } from '#models/job'
import Unit from '#models/unit'
import MaintenancePlan from '#models/maintenance_plan'
import { assetListValidator, createAssetValidator, updateAssetValidator } from '#validators/asset'
import { checkAssetTag } from '#services/asset_service'
import { jobReference, today } from '#services/maintenance_service'
import { presentPlan, loadPlanExtras } from '#controllers/maintenance_controller'
import { audit } from '#services/audit_service'
import { distinctNames } from '#services/list_service'
import { presentPart } from '#controllers/jobs_controller'
import { hiddenJobIds } from '#services/job_visibility'

const nameOf = (user: { fullName: string | null; email: string }) =>
  user.fullName?.trim() || user.email

/** Per-machine figures for lists: job counts, last service and next planned visit. */
async function machineStats(ids: number[], hidden: number[]) {
  const stats = new Map<
    number,
    {
      jobs: number
      openJobs: number
      lastServiceAt: string | null
      nextVisit: string | null
      plans: number
    }
  >()
  if (!ids.length) return stats
  for (const id of ids) {
    stats.set(id, { jobs: 0, openJobs: 0, lastServiceAt: null, nextVisit: null, plans: 0 })
  }
  // job_machines lists every machine on a job (a job can cover several).
  const jobs = await db
    .from('job_machines')
    .join('jobs', 'jobs.id', 'job_machines.job_id')
    .whereIn('job_machines.machine_id', ids)
    .whereNotIn('jobs.id', hidden)
    .groupBy('job_machines.machine_id')
    .select('job_machines.machine_id')
    .count('* as jobs')
    .select(db.raw("COUNT(*) FILTER (WHERE status <> 'completed') as open_jobs"))
    .select(db.raw('MAX(completed_at) as last_service'))
    .select(
      db.raw(
        "MIN(scheduled_for) FILTER (WHERE status <> 'completed' AND scheduled_for IS NOT NULL) as next_job"
      )
    )
  for (const row of jobs) {
    const s = stats.get(row.machine_id)!
    s.jobs = Number(row.jobs)
    s.openJobs = Number(row.open_jobs)
    s.lastServiceAt = row.last_service ? new Date(row.last_service).toISOString() : null
    s.nextVisit = row.next_job ? dateOnly(row.next_job) : null
  }
  const plans = await db
    .from('maintenance_plans')
    .whereIn('machine_id', ids)
    .where('is_active', true)
    .groupBy('machine_id')
    .select('machine_id')
    .count('* as plans')
    .min('next_due as next_due')
  for (const row of plans) {
    const s = stats.get(row.machine_id)!
    s.plans = Number(row.plans)
    const due = row.next_due ? dateOnly(row.next_due) : null
    if (due && (!s.nextVisit || due < s.nextVisit)) s.nextVisit = due
  }
  return stats
}

/** Postgres DATE values arrive as JS dates (midnight UTC); keep just the day. */
function dateOnly(value: Date | string) {
  if (typeof value === 'string') return value.slice(0, 10)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

function presentMachine(m: Machine) {
  const warranty = m.warrantyExpires
  return {
    ...m.serialize(),
    customerName: m.customer?.name ?? null,
    underWarranty: warranty ? warranty >= today() : null,
  }
}

export default class AssetsController {
  /** Manufacturers already used on assets, for the manufacturer drop-down. */
  async manufacturers() {
    return { data: await distinctNames('machines', 'manufacturer') }
  }

  async index(ctx: HttpContext) {
    const { request } = ctx
    const {
      page = 1,
      perPage = 200,
      q,
      customerId,
      status,
    } = await request.validateUsing(assetListValidator, { data: request.qs() })

    const query = Machine.query()
      .preload('customer', (c) => c.select('id', 'name'))
      .orderBy('name')
    if (customerId) query.where('customer_id', customerId)
    if (status) query.where('status', status)
    if (q) {
      query.where((b) => {
        for (const col of [
          'name',
          'model',
          'serial_number',
          'asset_tag',
          'manufacturer',
          'location',
        ]) {
          b.orWhereILike(col, `%${q}%`)
        }
        b.orWhereHas('customer', (c) => c.whereILike('name', `%${q}%`))
      })
    }
    const result = await query.paginate(page, perPage)
    const stats = await machineStats(
      result.all().map((m) => m.id),
      await hiddenJobIds(ctx)
    )
    return {
      meta: result.getMeta(),
      data: result.all().map((m) => ({ ...presentMachine(m), ...stats.get(m.id) })),
    }
  }

  /**
   * One asset with its full service history: every job on it (people, parts
   * used, service sheet answers), the serial-numbered items fitted to it and
   * its maintenance plans.
   */
  async show(ctx: HttpContext) {
    const hidden = await hiddenJobIds(ctx)
    const machine = await Machine.query()
      .where('id', ctx.params.id)
      .preload('customer', (c) => c.select('id', 'name', 'contact_name', 'phone', 'address'))
      .firstOrFail()

    const jobs = await Job.query()
      .whereNotIn('id', hidden)
      .where((b) =>
        b
          .where('machine_id', machine.id)
          .orWhereHas('machines', (m) => m.where('machines.id', machine.id))
      )
      .preload('people')
      .preload('parts', (p) => p.orderBy('created_at'))
      .preload('completer')
      .preload('plan', (p) => p.select('id', 'title'))
      .orderByRaw('COALESCE(completed_at, scheduled_for::timestamp, created_at) DESC')

    const units = await Unit.query()
      .where('machine_id', machine.id)
      .preload('product', (p) => p.select('id', 'name', 'barcode'))
      .orderBy('updated_at', 'desc')

    const plans = await MaintenancePlan.query().where('machine_id', machine.id).orderBy('next_due')
    const extras = await loadPlanExtras(plans, hidden)

    const allStats = await machineStats([machine.id], hidden)
    const stats = allStats.get(machine.id)!
    // Only parts used on completed jobs count as fitted to the machine.
    const fittedParts = jobs.flatMap((job) =>
      job.parts
        .filter((p) => p.usedAt)
        .map((p) => ({ ...presentPart(p), jobId: job.id, jobReference: jobReference(job.id) }))
    )
    fittedParts.sort((a, b) => (b.usedAt?.toMillis() ?? 0) - (a.usedAt?.toMillis() ?? 0))
    const partsUsed = fittedParts.reduce((sum, p) => sum + p.quantity, 0)
    const labels = new Map(SHEET_FIELDS.map((f) => [f.key, f.label]))

    return {
      data: {
        ...presentMachine(machine),
        customer: machine.customer,
        ...stats,
        partsUsed,
        partsUnderWarranty: fittedParts.filter((p) => p.underWarranty).length,
        fittedParts,
        history: jobs.map((job) => ({
          id: job.id,
          reference: jobReference(job.id),
          title: job.title,
          jobType: job.jobType,
          status: job.status,
          scheduledFor: job.scheduledFor?.toISODate() ?? null,
          scheduledUntil: job.scheduledUntil?.toISODate() ?? null,
          notes: job.notes,
          completedAt: job.completedAt,
          completedByName: job.completer ? nameOf(job.completer) : null,
          planId: job.planId,
          planTitle: job.plan?.title ?? null,
          description: job.description,
          people: job.people.map((u) => ({ id: u.id, name: nameOf(u) })),
          parts: job.parts.map(presentPart),
          sheet: job.sheetCompletedAt
            ? {
                completedAt: job.sheetCompletedAt,
                signedByName: job.signedByName,
                answers: Object.entries((job.sheetAnswers ?? {}) as Record<string, string>)
                  .filter(([, v]) => v !== '')
                  .map(([key, value]) => ({ key, label: labels.get(key) ?? key, value })),
              }
            : null,
        })),
        units: units.map((u) => ({
          id: u.id,
          serialNumber: u.serialNumber,
          status: u.status,
          productName: u.product?.name ?? null,
          updatedAt: u.updatedAt,
        })),
        plans: plans.map((p) => presentPlan(p, extras)),
      },
    }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createAssetValidator)
    await Customer.findOrFail(payload.customerId)
    await checkAssetTag(payload.assetTag)
    const machine = await Machine.create({ status: 'active', ...payload })
    await audit(ctx, 'machine.created', { type: 'machine', id: machine.id })
    await machine.load('customer')
    return ctx.response.created({ data: presentMachine(machine) })
  }

  async update(ctx: HttpContext) {
    const machine = await Machine.findOrFail(ctx.params.id)
    const payload = await ctx.request.validateUsing(updateAssetValidator)
    if (payload.customerId) await Customer.findOrFail(payload.customerId)
    await checkAssetTag(payload.assetTag, machine.id)
    machine.merge(payload)
    await machine.save()
    await audit(ctx, 'machine.updated', { type: 'machine', id: machine.id })
    await machine.load('customer')
    return { data: presentMachine(machine) }
  }

  /** Admin only. Jobs keep their record (the machine is just unlinked). */
  async destroy(ctx: HttpContext) {
    const machine = await Machine.findOrFail(ctx.params.id)
    await machine.delete()
    await audit(ctx, 'machine.deleted', { type: 'machine', id: machine.id }, { name: machine.name })
    return ctx.response.noContent()
  }
}
