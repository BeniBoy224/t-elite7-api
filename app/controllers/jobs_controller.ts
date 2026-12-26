import Job, { SHEET_FIELDS, JOB_TYPES } from '#models/job'
import JobPart from '#models/job_part'
import Customer from '#models/customer'
import Machine from '#models/machine'
import Product from '#models/product'
import Unit from '#models/unit'
import User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import {
  createJobValidator,
  updateJobValidator,
  jobListValidator,
  jobPartValidator,
  jobSheetValidator,
} from '#validators/job'
import {
  changeQuantity,
  resolveItem,
  setUnitStatus,
  outstandingFor,
  allocatedFor,
} from '#services/stock_service'
import { today } from '#services/maintenance_service'
import { featureOn } from '#services/feature_service'
import { storeSignature, readProductImage, deleteProductImage } from '#services/image_service'
import { audit } from '#services/audit_service'
import { ensureCanSetVisibleFrom, findVisibleJob, hiddenJobIds } from '#services/job_visibility'

const nameOf = (user: { fullName: string | null; email: string }) =>
  user.fullName?.trim() || user.email

/** A part as the apps see it, with whether it has been used and its warranty. */
export function presentPart(p: JobPart) {
  return {
    id: p.id,
    productId: p.productId,
    unitId: p.unitId,
    productName: p.productName,
    barcode: p.barcode,
    serialNumber: p.serialNumber,
    quantity: p.quantity,
    personName: p.personName,
    used: !!p.usedAt,
    usedAt: p.usedAt,
    warrantyMonths: p.warrantyMonths,
    warrantyExpires: p.warrantyExpires?.toISODate() ?? null,
    underWarranty: p.warrantyExpires ? p.warrantyExpires >= today() : null,
    addedByName: p.adder ? nameOf(p.adder) : null,
    createdAt: p.createdAt,
  }
}

/** Every machine on the job, first one first (falls back to the old single machine). */
function jobMachines(job: Job) {
  const list = (job.machines ?? []).map((m) => ({ id: m.id, name: m.name }))
  if (!list.length && job.machine) list.push({ id: job.machine.id, name: job.machine.name })
  return list
}

/** Preloads the machines on a job, in the order they were chosen. */
export const preloadMachines = (q: any) => q.orderBy('job_machines.position')

/** The job as the apps see it: people as {id, name}, never emails. */
function present(job: Job, full = false) {
  const people = (job.people ?? []).map((u) => ({ id: u.id, name: nameOf(u) }))
  const machines = jobMachines(job)
  const base = {
    id: job.id,
    reference: `JOB-${String(job.id).padStart(4, '0')}`,
    title: job.title,
    jobType: job.jobType,
    status: job.status,
    customerId: job.customerId,
    customerName: job.customer?.name ?? job.customerName,
    machineId: job.machineId,
    machineName: machines.length ? machines.map((m) => m.name).join(', ') : null,
    machines,
    planId: job.planId,
    description: job.description,
    notes: job.notes,
    scheduledFor: job.scheduledFor?.toISODate() ?? null,
    scheduledUntil: job.scheduledUntil?.toISODate() ?? null,
    visibleFrom: job.visibleFrom?.toISODate() ?? null,
    people,
    partsCount: job.$extras.parts_count !== undefined ? Number(job.$extras.parts_count) : undefined,
    sheetCompletedAt: job.sheetCompletedAt,
    completedAt: job.completedAt,
    completedByName: job.completer ? nameOf(job.completer) : null,
    createdById: job.createdBy,
    createdByName: job.creator ? nameOf(job.creator) : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }
  if (!full) return base
  return {
    ...base,
    parts: (job.parts ?? []).map(presentPart),
    sheet: {
      fields: SHEET_FIELDS,
      answers: job.sheetAnswers ?? {},
      hasSignature: !!job.signaturePath,
      signedByName: job.signedByName,
      signedAt: job.signedAt,
      completedAt: job.sheetCompletedAt,
    },
  }
}

async function loadJob(id: number | string) {
  return Job.query()
    .where('id', id)
    .preload('people')
    .preload('customer', (c) => c.select('id', 'name'))
    .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
    .preload('machines', preloadMachines)
    .preload('parts', (p) => p.preload('adder').orderBy('created_at'))
    .preload('completer')
    .preload('creator')
    .firstOrFail()
}

/** Warranty end date: fitted date plus the warranty months. */
function warrantyEnd(fitted: DateTime, months: number) {
  return fitted.setZone('utc').startOf('day').plus({ months })
}

function ensureOpen(job: Job) {
  if (job.isCompleted) {
    throw new Exception('This job is completed and locked', { status: 422, code: 'E_JOB_LOCKED' })
  }
}

async function checkCustomerMachines(customerId: number, machineIds: number[]) {
  const customer = await Customer.findOrFail(customerId)
  const ids = [...new Set(machineIds)]
  if (ids.length) {
    const machines = await Machine.query().whereIn('id', ids)
    if (machines.length !== ids.length) {
      throw new Exception('One of the machines chosen no longer exists', { status: 422 })
    }
    if (machines.some((m) => m.customerId !== customer.id)) {
      throw new Exception('That machine belongs to a different customer', { status: 422 })
    }
  }
  return { customer, machineIds: ids }
}

/** The machines asked for: machineIds if sent, else the old single machineId. */
function wantedMachines(payload: { machineIds?: number[]; machineId?: number | null }) {
  if (payload.machineIds !== undefined) return payload.machineIds
  if (payload.machineId !== undefined) return payload.machineId ? [payload.machineId] : []
  return undefined
}

/** Saves the machines on a job, in order; the first is kept in jobs.machine_id. */
async function syncMachines(job: Job, machineIds: number[], trx: any) {
  const pivot: Record<number, { position: number }> = {}
  machineIds.forEach((id, position) => (pivot[id] = { position }))
  await job.related('machines').sync(pivot, true, trx)
}

/** A one-day job keeps no separate end date. */
function sameDay(from: DateTime | null, until: DateTime | null) {
  return !!from && !!until && from.valueOf() === until.valueOf()
}

/** A job's dates: "to" must not be before "from", and needs a "from". */
function checkDates(from: DateTime | null, until: DateTime | null) {
  if (until && !from) {
    throw new Exception('Choose the date the job starts', { status: 422 })
  }
  if (from && until && until < from) {
    throw new Exception('The end date cannot be before the start date', { status: 422 })
  }
}

async function checkUsers(userIds: number[] | undefined) {
  if (!userIds) return undefined
  const ids = [...new Set(userIds)]
  if (ids.length) {
    const found = await User.query().whereIn('id', ids).where('is_active', true)
    if (found.length !== ids.length) {
      throw new Exception('One of the people chosen is not an active user', { status: 422 })
    }
  }
  return ids
}

/** Which required service sheet questions have no answer yet. */
function missingAnswers(answers: Record<string, unknown>) {
  return SHEET_FIELDS.filter((field) => {
    if (!field.required) return false
    const value = answers[field.key]
    return value === undefined || value === null || String(value).trim() === ''
  }).map((field) => field.label)
}

/** Keeps only known fields, as trimmed text (yes/no as "Yes"/"No"). */
function cleanAnswers(input: Record<string, unknown>) {
  const out: Record<string, string> = {}
  for (const field of SHEET_FIELDS) {
    const raw = input[field.key]
    if (raw === undefined || raw === null) continue
    let value = typeof raw === 'boolean' ? (raw ? 'Yes' : 'No') : String(raw).trim()
    if (value.length > 5000) value = value.slice(0, 5000)
    if (field.kind === 'number' && value !== '' && Number.isNaN(Number(value))) {
      throw new Exception(`"${field.label}" must be a number`, { status: 422 })
    }
    if (field.kind === 'choice' && value !== '' && !field.options?.includes(value)) {
      throw new Exception(`"${field.label}" must be one of: ${field.options?.join(', ')}`, {
        status: 422,
      })
    }
    if (field.kind === 'yes_no' && value !== '' && !['Yes', 'No'].includes(value)) {
      throw new Exception(`"${field.label}" must be Yes or No`, { status: 422 })
    }
    out[field.key] = value
  }
  return out
}

export default class JobsController {
  /** The service sheet questions and the job types, for the apps' forms. */
  async meta() {
    return { data: { sheetFields: SHEET_FIELDS, jobTypes: JOB_TYPES } }
  }

  async index(ctx: HttpContext) {
    const {
      page = 1,
      perPage = 50,
      q,
      status,
      jobType,
      customerId,
      machineId,
      planId,
      userId,
    } = await ctx.request.validateUsing(jobListValidator, { data: ctx.request.qs() })

    const query = Job.query()
      .whereNotIn('id', await hiddenJobIds(ctx))
      .preload('people')
      .preload('customer', (c) => c.select('id', 'name'))
      .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
      .preload('machines', preloadMachines)
      .preload('completer')
      .withCount('parts')
      // Open jobs first (soonest scheduled first), then the most recently completed.
      .orderByRaw(
        "CASE WHEN status = 'completed' THEN 1 ELSE 0 END, scheduled_for ASC NULLS LAST, id DESC"
      )
    if (status === 'active') query.whereNot('status', 'completed')
    else if (status) query.where('status', status)
    if (jobType) query.where('job_type', jobType)
    if (customerId) query.where('customer_id', customerId)
    if (machineId) {
      query.where((b) =>
        b
          .where('machine_id', machineId)
          .orWhereHas('machines', (m) => m.where('machines.id', machineId))
      )
    }
    if (planId) query.where('plan_id', planId)
    if (userId) query.whereHas('people', (p) => p.where('users.id', userId))
    if (q) {
      const asNumber = Number(q.replace(/^job-?/i, ''))
      query.where((b) => {
        b.whereILike('title', `%${q}%`)
          .orWhereILike('customer_name', `%${q}%`)
          .orWhereILike('description', `%${q}%`)
          .orWhereILike('notes', `%${q}%`)
        if (Number.isInteger(asNumber) && asNumber > 0) b.orWhere('id', asNumber)
      })
    }

    const result = await query.paginate(page, perPage)
    return {
      meta: result.getMeta(),
      data: result.all().map((job) => present(job)),
    }
  }

  async show(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    return { data: present(await loadJob(job.id), true) }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createJobValidator)
    const { customer, machineIds } = await checkCustomerMachines(
      payload.customerId,
      wantedMachines(payload) ?? []
    )
    const scheduledFor = payload.scheduledFor ?? null
    const scheduledUntil = payload.scheduledUntil ?? null
    checkDates(scheduledFor, scheduledUntil)
    const userIds = await checkUsers(payload.userIds)
    const me = ctx.auth.getUserOrFail()

    const job = await db.transaction(async (trx) => {
      const created = await Job.create(
        {
          title: payload.title,
          jobType: payload.jobType,
          status: 'open',
          customerId: customer.id,
          customerName: customer.name,
          machineId: machineIds[0] ?? null,
          description: payload.description ?? null,
          notes: payload.notes ?? null,
          scheduledFor,
          // A one-day job has no separate end date.
          scheduledUntil: sameDay(scheduledFor, scheduledUntil) ? null : scheduledUntil,
          visibleFrom: payload.visibleFrom ?? null,
          createdBy: me.id,
        },
        { client: trx }
      )
      if (userIds?.length) await created.related('people').attach(userIds, trx)
      if (machineIds.length) await syncMachines(created, machineIds, trx)
      return created
    })

    await audit(ctx, 'job.created', { type: 'job', id: job.id }, { title: job.title })
    return ctx.response.created({ data: present(await loadJob(job.id), true) })
  }

  async update(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    ensureOpen(job)
    const payload = await ctx.request.validateUsing(updateJobValidator)
    const userIds = await checkUsers(payload.userIds)

    const wanted = wantedMachines(payload)
    let newMachines: number[] | undefined
    if (payload.customerId !== undefined || wanted !== undefined) {
      const customerId = payload.customerId ?? job.customerId
      if (!customerId) throw new Exception('Choose a company for this job', { status: 422 })
      const companyChanged = !!payload.customerId && payload.customerId !== job.customerId
      let machineIds = wanted
      if (machineIds === undefined) {
        // Same company: keep the machines. New company: its machines differ.
        const current = companyChanged
          ? []
          : await job.related('machines').query().orderBy('job_machines.position')
        machineIds = current.map((m) => m.id)
      }
      const checked = await checkCustomerMachines(customerId, machineIds)
      job.customerId = checked.customer.id
      job.customerName = checked.customer.name
      job.machineId = checked.machineIds[0] ?? null
      newMachines = checked.machineIds
    }
    if (payload.title !== undefined) job.title = payload.title
    if (payload.jobType !== undefined) job.jobType = payload.jobType
    if (payload.description !== undefined) job.description = payload.description
    if (payload.notes !== undefined) job.notes = payload.notes
    if (payload.scheduledFor !== undefined) job.scheduledFor = payload.scheduledFor ?? null
    if (payload.scheduledUntil !== undefined) job.scheduledUntil = payload.scheduledUntil ?? null
    // Clearing the start date clears the end date too, unless an end date was sent.
    if (payload.scheduledFor === null && payload.scheduledUntil === undefined) {
      job.scheduledUntil = null
    }
    checkDates(job.scheduledFor, job.scheduledUntil)
    if (sameDay(job.scheduledFor, job.scheduledUntil)) job.scheduledUntil = null
    if (
      payload.visibleFrom !== undefined &&
      (payload.visibleFrom?.toISODate() ?? null) !== (job.visibleFrom?.toISODate() ?? null)
    ) {
      await ensureCanSetVisibleFrom(ctx, job)
      job.visibleFrom = payload.visibleFrom
    }
    if (payload.status !== undefined) job.status = payload.status

    await db.transaction(async (trx) => {
      await job.useTransaction(trx).save()
      if (userIds) await job.related('people').sync(userIds, true, trx)
      if (newMachines) await syncMachines(job, newMachines, trx)
    })

    await audit(ctx, 'job.updated', { type: 'job', id: job.id })
    return { data: present(await loadJob(job.id), true) }
  }

  /** Admin only. Parts must be taken off first. */
  async destroy(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    await job.loadCount('parts')
    ensureOpen(job)
    if (Number(job.$extras.parts_count) > 0) {
      throw new Exception(
        'Take the parts off this job first (they stay checked out to the person)',
        {
          status: 422,
        }
      )
    }
    await job.delete()
    await deleteProductImage(job.signaturePath)
    await audit(ctx, 'job.deleted', { type: 'job', id: job.id }, { title: job.title })
    return ctx.response.noContent()
  }

  /**
   * Puts a part on the job (by barcode, serial number or product id). It is
   * not taken out of stock yet: it comes from the person's checked-out
   * items (anything they have not checked out is checked out to them from
   * the shelf now) and only counts as used when the job is completed.
   */
  async addPart(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    ensureOpen(job)
    const payload = await ctx.request.validateUsing(jobPartValidator)
    const { productId, unit } = await resolveItem(payload)
    const me = ctx.auth.getUserOrFail()
    const personName = payload.personName ?? nameOf(me)
    const reference = `JOB-${String(job.id).padStart(4, '0')}`
    const actor = { userId: me.id, personName, notes: `${reference}: ${job.title}` }

    const part = await db.transaction(async (trx) => {
      const product = await Product.findOrFail(productId, { client: trx })
      let fromPerson = personName
      if (unit) {
        const locked = await Unit.query({ client: trx })
          .where('id', unit.id)
          .forUpdate()
          .firstOrFail()
        const onJob = await JobPart.query({ client: trx })
          .where('unit_id', locked.id)
          .whereNull('used_at')
          .first()
        if (onJob) {
          throw new Exception(`Unit ${locked.serialNumber} is already on an open job`, {
            status: 422,
          })
        }
        if (locked.status === 'in_stock') {
          locked.heldBy = personName
          await setUnitStatus(trx, locked, 'checked_out', actor, 'checked_out')
        } else if (locked.status === 'checked_out') {
          fromPerson = locked.heldBy ?? personName
        } else {
          throw new Exception(
            `Unit ${locked.serialNumber} is not in stock or checked out (status: ${locked.status})`,
            { status: 422 }
          )
        }
      } else {
        const qty = payload.quantity ?? 1
        const free =
          (await outstandingFor(trx, productId, personName)) -
          (await allocatedFor(trx, productId, personName))
        const shortfall = qty - Math.max(0, free)
        if (shortfall > 0) {
          await changeQuantity(trx, productId, -shortfall, 'check_out', actor, null, shortfall)
        }
      }

      if (job.status === 'open') {
        job.status = 'in_progress'
        await job.useTransaction(trx).save()
      }

      return JobPart.create(
        {
          jobId: job.id,
          productId: product.id,
          unitId: unit?.id ?? null,
          productName: product.name,
          barcode: product.barcode,
          serialNumber: unit?.serialNumber ?? null,
          quantity: unit ? 1 : (payload.quantity ?? 1),
          personName: fromPerson,
          // Shown on the job; taken again from the product when the part is used.
          warrantyMonths: product.warrantyMonths,
          addedBy: me.id,
        },
        { client: trx }
      )
    })

    await audit(
      ctx,
      'job.part_added',
      { type: 'job', id: job.id },
      { productId, quantity: part.quantity, serial: part.serialNumber, person: part.personName }
    )
    return ctx.response.created({ data: present(await loadJob(job.id), true) })
  }

  /**
   * Takes a part off an open job. Nothing was used, so it stays checked out
   * to the person it came from; they check it back in when it is returned.
   */
  async removePart(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    ensureOpen(job)
    const part = await JobPart.query()
      .where('job_id', job.id)
      .where('id', ctx.params.partId)
      .firstOrFail()
    const me = ctx.auth.getUserOrFail()
    const reference = `JOB-${String(job.id).padStart(4, '0')}`
    const actor = {
      userId: me.id,
      personName: part.personName ?? nameOf(me),
      notes: `Taken off ${reference}: ${job.title}`,
    }

    await db.transaction(async (trx) => {
      if (part.unitId) {
        const unit = await Unit.query({ client: trx }).where('id', part.unitId).forUpdate().first()
        // Parts added before usage tracking were fitted straight away.
        if (unit && unit.status === 'at_customer') {
          unit.heldBy = part.personName
          await setUnitStatus(trx, unit, 'checked_out', actor, 'returned_from_job')
        }
      }
      await part.useTransaction(trx).delete()
    })

    await audit(
      ctx,
      'job.part_removed',
      { type: 'job', id: job.id },
      { productId: part.productId, quantity: part.quantity, serial: part.serialNumber }
    )
    return { data: present(await loadJob(job.id), true) }
  }

  /**
   * Saves the service sheet. With `complete: true` every required answer and
   * a signature must be there; the sheet is then marked finished. Saving
   * without `complete` keeps it as a draft.
   */
  async saveSheet(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    ensureOpen(job)
    const payload = await ctx.request.validateUsing(jobSheetValidator)
    const answers = cleanAnswers(payload.answers)

    const oldSignature = job.signaturePath
    let newSignature: string | null = null
    if (payload.signature) {
      newSignature = await storeSignature(payload.signature)
      job.signaturePath = newSignature
      job.signedAt = DateTime.utc()
    } else if (payload.clearSignature) {
      job.signaturePath = null
      job.signedAt = null
    }
    if (payload.signedByName !== undefined) job.signedByName = payload.signedByName

    if (payload.complete) {
      const missing = missingAnswers(answers)
      const problems = [...missing.map((label) => `"${label}" needs an answer`)]
      if (!job.signaturePath) problems.push('The customer needs to sign')
      if (!job.signedByName?.trim()) problems.push('Enter the name of the person signing')
      if (problems.length) {
        if (newSignature) await deleteProductImage(newSignature)
        job.signaturePath = oldSignature
        throw new Exception(problems.join('. '), { status: 422, code: 'E_SHEET_INCOMPLETE' })
      }
      job.sheetCompletedAt = DateTime.utc()
    } else {
      job.sheetCompletedAt = null
    }

    job.sheetAnswers = answers
    if (job.status === 'open') job.status = 'in_progress'
    await job.save()
    if (oldSignature && oldSignature !== job.signaturePath) await deleteProductImage(oldSignature)

    await audit(ctx, payload.complete ? 'job.sheet_completed' : 'job.sheet_saved', {
      type: 'job',
      id: job.id,
    })
    return { data: present(await loadJob(job.id), true) }
  }

  async signature(ctx: HttpContext) {
    const { response } = ctx
    const job = await findVisibleJob(ctx, ctx.params.id)
    if (!job.signaturePath) return response.notFound({ errors: [{ message: 'Not signed yet' }] })
    const { bytes, mime } = await readProductImage(job.signaturePath)
    response.header('Content-Type', mime)
    response.header('Content-Disposition', 'inline')
    response.header('X-Content-Type-Options', 'nosniff')
    return response.send(bytes)
  }

  /**
   * Marks the job completed. The service sheet must be finished and signed
   * first, unless that feature is switched off (config/features.ts).
   * This is when the parts on the job count as used: they come off the
   * person's checked-out stock (or the shelf, if they no longer have them),
   * serial units are fitted to the machine, and each part's warranty starts.
   * After this the job, its parts and its sheet are locked as a record.
   */
  async complete(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    ensureOpen(job)
    if (featureOn('serviceSheet') && (!job.sheetCompletedAt || !job.signaturePath)) {
      throw new Exception('Finish and sign the service sheet before completing the job', {
        status: 422,
        code: 'E_SHEET_INCOMPLETE',
      })
    }
    const me = ctx.auth.getUserOrFail()
    const reference = `JOB-${String(job.id).padStart(4, '0')}`
    const now = DateTime.utc()

    await db.transaction(async (trx) => {
      const parts = await JobPart.query({ client: trx })
        .where('job_id', job.id)
        .whereNull('used_at')
        .orderBy('id')
      for (const part of parts) {
        const person = part.personName ?? nameOf(me)
        const actor = { userId: me.id, personName: person, notes: `${reference}: used on job` }
        if (part.unitId) {
          const unit = await Unit.query({ client: trx })
            .where('id', part.unitId)
            .forUpdate()
            .first()
          if (unit && unit.status !== 'at_customer') {
            unit.customerId = job.customerId
            unit.machineId = job.machineId
            await setUnitStatus(trx, unit, 'at_customer', actor, 'used_on_job')
          }
        } else if (part.productId) {
          const had = await outstandingFor(trx, part.productId, person)
          const fromPerson = Math.min(part.quantity, had)
          await changeQuantity(
            trx,
            part.productId,
            -(part.quantity - fromPerson),
            'job',
            actor,
            null,
            -fromPerson
          )
        }
        // The warranty is set on the product; its countdown starts now, when
        // the part is installed.
        if (part.productId) {
          const product = await Product.find(part.productId, { client: trx })
          if (product) part.warrantyMonths = product.warrantyMonths
        }
        part.usedAt = now
        part.warrantyExpires = part.warrantyMonths ? warrantyEnd(now, part.warrantyMonths) : null
        await part.useTransaction(trx).save()
      }

      job.status = 'completed'
      job.completedAt = now
      job.completedBy = me.id
      await job.useTransaction(trx).save()
    })
    await audit(ctx, 'job.completed', { type: 'job', id: job.id })
    return { data: present(await loadJob(job.id), true) }
  }

  /**
   * Admin only: unlocks a completed job so it can be changed again. Its
   * parts go back to "not used yet", checked out to the person they came
   * from, until the job is completed again.
   */
  async reopen(ctx: HttpContext) {
    const job = await findVisibleJob(ctx, ctx.params.id)
    if (!job.isCompleted) throw new Exception('This job is not completed', { status: 422 })
    const me = ctx.auth.getUserOrFail()
    const reference = `JOB-${String(job.id).padStart(4, '0')}`

    await db.transaction(async (trx) => {
      const parts = await JobPart.query({ client: trx })
        .where('job_id', job.id)
        .whereNotNull('used_at')
      for (const part of parts) {
        const person = part.personName ?? nameOf(me)
        const actor = { userId: me.id, personName: person, notes: `${reference} reopened` }
        if (part.unitId) {
          const unit = await Unit.query({ client: trx })
            .where('id', part.unitId)
            .forUpdate()
            .first()
          if (unit && unit.status === 'at_customer') {
            unit.heldBy = person
            await setUnitStatus(trx, unit, 'checked_out', actor, 'job_reopened')
          }
        } else if (part.productId) {
          await changeQuantity(trx, part.productId, 0, 'job_return', actor, null, part.quantity)
        }
        part.personName = person
        part.usedAt = null
        part.warrantyExpires = null
        await part.useTransaction(trx).save()
      }
      job.status = 'in_progress'
      job.completedAt = null
      job.completedBy = null
      await job.useTransaction(trx).save()
    })
    await audit(ctx, 'job.reopened', { type: 'job', id: job.id })
    return { data: present(await loadJob(job.id), true) }
  }
}
