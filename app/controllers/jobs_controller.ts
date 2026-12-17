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
  jobPartUpdateValidator,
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
import { storeSignature, readProductImage, deleteProductImage } from '#services/image_service'
import { audit } from '#services/audit_service'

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

/** The job as the apps see it: people as {id, name}, never emails. */
function present(job: Job, full = false) {
  const people = (job.people ?? []).map((u) => ({ id: u.id, name: nameOf(u) }))
  const base = {
    id: job.id,
    reference: `JOB-${String(job.id).padStart(4, '0')}`,
    title: job.title,
    jobType: job.jobType,
    status: job.status,
    customerId: job.customerId,
    customerName: job.customer?.name ?? job.customerName,
    machineId: job.machineId,
    machineName: job.machine?.name ?? null,
    planId: job.planId,
    description: job.description,
    scheduledFor: job.scheduledFor?.toISODate() ?? null,
    people,
    partsCount: job.$extras.parts_count !== undefined ? Number(job.$extras.parts_count) : undefined,
    sheetCompletedAt: job.sheetCompletedAt,
    completedAt: job.completedAt,
    completedByName: job.completer ? nameOf(job.completer) : null,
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

async function checkCustomerMachine(customerId: number, machineId?: number | null) {
  const customer = await Customer.findOrFail(customerId)
  if (machineId) {
    const machine = await Machine.findOrFail(machineId)
    if (machine.customerId !== customer.id) {
      throw new Exception('That machine belongs to a different customer', { status: 422 })
    }
  }
  return customer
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

  async index({ request }: HttpContext) {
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
    } = await request.validateUsing(jobListValidator, { data: request.qs() })

    const query = Job.query()
      .preload('people')
      .preload('customer', (c) => c.select('id', 'name'))
      .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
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
    if (machineId) query.where('machine_id', machineId)
    if (planId) query.where('plan_id', planId)
    if (userId) query.whereHas('people', (p) => p.where('users.id', userId))
    if (q) {
      const asNumber = Number(q.replace(/^job-?/i, ''))
      query.where((b) => {
        b.whereILike('title', `%${q}%`)
          .orWhereILike('customer_name', `%${q}%`)
          .orWhereILike('description', `%${q}%`)
        if (Number.isInteger(asNumber) && asNumber > 0) b.orWhere('id', asNumber)
      })
    }

    const result = await query.paginate(page, perPage)
    return {
      meta: result.getMeta(),
      data: result.all().map((job) => present(job)),
    }
  }

  async show({ params }: HttpContext) {
    return { data: present(await loadJob(params.id), true) }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createJobValidator)
    const customer = await checkCustomerMachine(payload.customerId, payload.machineId)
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
          machineId: payload.machineId ?? null,
          description: payload.description ?? null,
          scheduledFor: payload.scheduledFor ? payload.scheduledFor : null,
          createdBy: me.id,
        },
        { client: trx }
      )
      if (userIds?.length) await created.related('people').attach(userIds, trx)
      return created
    })

    await audit(ctx, 'job.created', { type: 'job', id: job.id }, { title: job.title })
    return ctx.response.created({ data: present(await loadJob(job.id), true) })
  }

  async update(ctx: HttpContext) {
    const job = await Job.findOrFail(ctx.params.id)
    ensureOpen(job)
    const payload = await ctx.request.validateUsing(updateJobValidator)
    const userIds = await checkUsers(payload.userIds)

    if (payload.customerId !== undefined || payload.machineId !== undefined) {
      const customerId = payload.customerId ?? job.customerId
      if (!customerId) throw new Exception('Choose a company for this job', { status: 422 })
      const machineId =
        payload.machineId !== undefined
          ? payload.machineId
          : payload.customerId && payload.customerId !== job.customerId
            ? null
            : job.machineId
      const customer = await checkCustomerMachine(customerId, machineId)
      job.customerId = customer.id
      job.customerName = customer.name
      job.machineId = machineId ?? null
    }
    if (payload.title !== undefined) job.title = payload.title
    if (payload.jobType !== undefined) job.jobType = payload.jobType
    if (payload.description !== undefined) job.description = payload.description
    if (payload.scheduledFor !== undefined) {
      job.scheduledFor = payload.scheduledFor ? payload.scheduledFor : null
    }
    if (payload.status !== undefined) job.status = payload.status

    await db.transaction(async (trx) => {
      await job.useTransaction(trx).save()
      if (userIds) await job.related('people').sync(userIds, true, trx)
    })

    await audit(ctx, 'job.updated', { type: 'job', id: job.id })
    return { data: present(await loadJob(job.id), true) }
  }

  /** Admin only. Parts must be taken off first. */
  async destroy(ctx: HttpContext) {
    const job = await Job.query().where('id', ctx.params.id).withCount('parts').firstOrFail()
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
    const job = await Job.findOrFail(ctx.params.id)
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
          warrantyMonths:
            payload.warrantyMonths !== undefined ? payload.warrantyMonths : product.warrantyMonths,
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
    const job = await Job.findOrFail(ctx.params.id)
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

  /** Changes a part's warranty (allowed on completed jobs too). */
  async updatePart(ctx: HttpContext) {
    const job = await Job.findOrFail(ctx.params.id)
    const part = await JobPart.query()
      .where('job_id', job.id)
      .where('id', ctx.params.partId)
      .firstOrFail()
    const { warrantyMonths } = await ctx.request.validateUsing(jobPartUpdateValidator)
    part.warrantyMonths = warrantyMonths
    part.warrantyExpires =
      part.usedAt && warrantyMonths ? warrantyEnd(part.usedAt, warrantyMonths) : null
    await part.save()
    await audit(
      ctx,
      'job.part_warranty',
      { type: 'job', id: job.id },
      { partId: part.id, warrantyMonths }
    )
    return { data: present(await loadJob(job.id), true) }
  }

  /**
   * Saves the service sheet. With `complete: true` every required answer and
   * a signature must be there; the sheet is then marked finished. Saving
   * without `complete` keeps it as a draft.
   */
  async saveSheet(ctx: HttpContext) {
    const job = await Job.findOrFail(ctx.params.id)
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

  async signature({ params, response }: HttpContext) {
    const job = await Job.findOrFail(params.id)
    if (!job.signaturePath) return response.notFound({ errors: [{ message: 'Not signed yet' }] })
    const { bytes, mime } = await readProductImage(job.signaturePath)
    response.header('Content-Type', mime)
    response.header('Content-Disposition', 'inline')
    response.header('X-Content-Type-Options', 'nosniff')
    return response.send(bytes)
  }

  /**
   * Marks the job completed. The service sheet must be finished and signed.
   * This is when the parts on the job count as used: they come off the
   * person's checked-out stock (or the shelf, if they no longer have them),
   * serial units are fitted to the machine, and each part's warranty starts.
   * After this the job, its parts and its sheet are locked as a record.
   */
  async complete(ctx: HttpContext) {
    const job = await Job.findOrFail(ctx.params.id)
    ensureOpen(job)
    if (!job.sheetCompletedAt || !job.signaturePath) {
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
    const job = await Job.findOrFail(ctx.params.id)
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
