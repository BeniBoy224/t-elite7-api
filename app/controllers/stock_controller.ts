import Product from '#models/product'
import Unit from '#models/unit'
import Customer from '#models/customer'
import Machine from '#models/machine'
import StockMovement from '#models/stock_movement'
import type Job from '#models/job'
import JobPart from '#models/job_part'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { Exception } from '@adonisjs/core/exceptions'
import {
  checkInValidator,
  checkOutValidator,
  listValidator,
  toggleValidator,
  bulkCheckValidator,
} from '#validators/stock'
import {
  changeQuantity,
  setUnitStatus,
  lowStockReport,
  resolveItem,
  outstandingFor,
  productHasSerials,
  type Actor,
} from '#services/stock_service'
import { audit } from '#services/audit_service'
import { authorize } from '#services/permission_service'
import { findVisibleJob } from '#services/job_visibility'

async function validateCustomerMachine(customerId?: number | null, machineId?: number | null) {
  if (customerId) await Customer.findOrFail(customerId)
  if (machineId) {
    const machine = await Machine.findOrFail(machineId)
    if (customerId && machine.customerId !== customerId) {
      throw new Exception('That machine belongs to a different customer', { status: 422 })
    }
    return machine.customerId
  }
  return customerId ?? null
}

type Resolved = Awaited<ReturnType<typeof resolveItem>>

/**
 * Checks one item out to a person inside the given transaction. It leaves
 * the shelf but still counts as our stock (for low stock reminders) until it
 * is used on a completed job or checked back in. Serial-numbered units are
 * marked as checked out (or "at customer", which counts as used, when a
 * customer is given). Products that have serial numbers can only go out by
 * serial number.
 */
async function checkOutItem(
  trx: TransactionClientContract,
  item: Resolved,
  quantity: number,
  actor: Actor & { personName: string },
  customerId: number | null = null,
  machineId: number | null = null
) {
  const { productId, unit } = item
  if (unit) {
    const locked = await Unit.query({ client: trx }).where('id', unit.id).forUpdate().firstOrFail()
    if (locked.status !== 'in_stock') {
      throw new Exception(
        `Unit ${locked.serialNumber} is not in stock (status: ${locked.status})`,
        { status: 422 }
      )
    }
    locked.customerId = customerId
    locked.machineId = machineId
    locked.heldBy = actor.personName
    await setUnitStatus(
      trx,
      locked,
      customerId ? 'at_customer' : 'checked_out',
      actor,
      'checked_out'
    )
    const product = await Product.findOrFail(productId, { client: trx })
    return { product, unit: locked }
  }

  if (await productHasSerials(trx, productId)) {
    throw new Exception(
      'This product has serial numbers. Scan the serial number of the one being checked out.',
      { status: 422 }
    )
  }
  const { product } = await changeQuantity(
    trx,
    productId,
    -quantity,
    'check_out',
    actor,
    null,
    quantity
  )
  return { product, unit: null }
}

/**
 * Checks one item back in from a person (things they did not use) inside
 * the given transaction. It comes off what that person has checked out; any
 * extra is simply added to the shelf. Products that have serial numbers come
 * back by serial number; only items checked out without one (before the
 * product had serials) can come back by quantity.
 */
async function checkInItem(
  trx: TransactionClientContract,
  item: Resolved,
  quantity: number,
  actor: Actor & { personName: string }
) {
  const { productId, unit } = item
  if (unit) {
    const locked = await Unit.query({ client: trx }).where('id', unit.id).forUpdate().firstOrFail()
    if (locked.status === 'in_stock') {
      throw new Exception(`Unit ${locked.serialNumber} is already in stock`, { status: 422 })
    }
    await setUnitStatus(trx, locked, 'in_stock', actor, 'checked_in')
    const product = await Product.findOrFail(productId, { client: trx })
    return { product, unit: locked }
  }

  const had = await outstandingFor(trx, productId, actor.personName)
  if (quantity > had && (await productHasSerials(trx, productId))) {
    throw new Exception(
      had > 0
        ? `This product has serial numbers. ${actor.personName} only has ${had} without a serial number. Scan the serial numbers for the rest.`
        : 'This product has serial numbers. Scan the serial number of the one being checked in.',
      { status: 422 }
    )
  }
  const { product } = await changeQuantity(
    trx,
    productId,
    quantity,
    'check_in',
    actor,
    null,
    -Math.min(quantity, had)
  )
  return { product, unit: null }
}

export default class StockController {
  /** Checks stock out to a named person (see checkOutItem). */
  async checkOut(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(checkOutValidator)
    const item = await resolveItem(payload)
    const actor = {
      userId: ctx.auth.getUserOrFail().id,
      personName: payload.personName,
      notes: payload.notes,
    }
    const customerId = await validateCustomerMachine(payload.customerId, payload.machineId)
    const qty = payload.quantity ?? 1

    const result = await db.transaction((trx) =>
      checkOutItem(trx, item, qty, actor, customerId, payload.machineId ?? null)
    )

    await audit(
      ctx,
      'stock.check_out',
      { type: 'product', id: item.productId },
      { quantity: item.unit ? 1 : qty, serial: item.unit?.serialNumber, person: payload.personName }
    )
    return { data: result }
  }

  /** Checks stock back in from a named person (see checkInItem). */
  async checkIn(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(checkInValidator)
    const item = await resolveItem(payload)
    const actor = {
      userId: ctx.auth.getUserOrFail().id,
      personName: payload.personName,
      notes: payload.notes,
    }
    const qty = payload.quantity ?? 1

    const result = await db.transaction((trx) => checkInItem(trx, item, qty, actor))

    await audit(
      ctx,
      'stock.check_in',
      { type: 'product', id: item.productId },
      { quantity: item.unit ? 1 : qty, serial: item.unit?.serialNumber, person: payload.personName }
    )
    return { data: result }
  }

  /**
   * Scan a serial number on the check in / out screen: checks the unit out
   * to the person if it is in stock, otherwise checks it back in.
   */
  async toggle(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(toggleValidator)
    const item = await resolveItem({ serialNumber: payload.serialNumber })
    const actor = {
      userId: ctx.auth.getUserOrFail().id,
      personName: payload.personName,
      notes: payload.notes,
    }
    const out = item.unit!.status === 'in_stock'
    const result = await db.transaction((trx) =>
      out ? checkOutItem(trx, item, 1, actor) : checkInItem(trx, item, 1, actor)
    )
    await audit(
      ctx,
      out ? 'stock.check_out' : 'stock.check_in',
      { type: 'product', id: item.productId },
      { quantity: 1, serial: item.unit!.serialNumber, person: payload.personName }
    )
    return { data: { ...result, action: out ? 'check_out' : 'check_in' } }
  }

  /**
   * Checks several items in and/or out for one person in one go. Each item
   * is a serial number (out if in stock, otherwise in, unless `action` says
   * otherwise) or a product with a quantity and an action. All or nothing:
   * if any item fails, nothing is booked and the error names the item.
   */
  async bulk(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(bulkCheckValidator)
    const userId = ctx.auth.getUserOrFail().id

    // Checking out to a job: the items go on the job as parts, taken from
    // what this person now has checked out (used when the job is completed).
    let job: Job | null = null
    if (payload.jobId) {
      await authorize(ctx, 'jobs.edit', 'You do not have permission to add parts to jobs')
      job = await findVisibleJob(ctx, payload.jobId)
      if (job.isCompleted) {
        throw new Exception('That job is completed and locked', { status: 422 })
      }
    }
    const reference = job ? `JOB-${String(job.id).padStart(4, '0')}` : null
    const actor = {
      userId,
      personName: payload.personName,
      notes: payload.notes ?? (job ? `${reference}: ${job.title}` : null),
    }

    const seen = new Set<string>()
    const items: {
      item: Resolved
      quantity: number
      action?: 'check_out' | 'check_in'
      label: string
    }[] = []
    for (const [index, line] of payload.items.entries()) {
      let label = line.serialNumber ?? line.barcode ?? `Item ${index + 1}`
      let item: Resolved
      try {
        item = await resolveItem(line)
      } catch (error) {
        throw new Exception(`${label}: ${(error as Error).message}`, { status: 422 })
      }
      if (item.unit) {
        if (seen.has(item.unit.serialNumber)) {
          throw new Exception(`${item.unit.serialNumber} is in the list twice`, { status: 422 })
        }
        seen.add(item.unit.serialNumber)
        label = item.unit.serialNumber
      } else {
        const product = await Product.find(item.productId)
        if (product) label = product.name
      }
      if (!item.unit && !line.action) {
        throw new Exception(`${label}: say whether to check it in or out`, { status: 422 })
      }
      items.push({
        item,
        quantity: item.unit ? 1 : (line.quantity ?? 1),
        action: line.action,
        label,
      })
    }

    const results = await db.transaction(async (trx) => {
      const done = []
      for (const { item, quantity, action, label } of items) {
        const out = action ? action === 'check_out' : item.unit!.status === 'in_stock'
        try {
          const result = out
            ? await checkOutItem(trx, item, quantity, actor)
            : await checkInItem(trx, item, quantity, { ...actor, notes: payload.notes })
          if (out && job) {
            await JobPart.create(
              {
                jobId: job.id,
                productId: result.product.id,
                unitId: result.unit?.id ?? null,
                productName: result.product.name,
                barcode: result.product.barcode,
                serialNumber: result.unit?.serialNumber ?? null,
                quantity,
                personName: payload.personName,
                warrantyMonths: result.product.warrantyMonths,
                addedBy: userId,
              },
              { client: trx }
            )
          }
          done.push({ ...result, quantity, action: out ? 'check_out' : 'check_in' })
        } catch (error) {
          throw new Exception(`${label}: ${(error as Error).message}`, {
            status: (error as Exception).status ?? 422,
          })
        }
      }
      if (job && job.status === 'open' && done.some((d) => d.action === 'check_out')) {
        job.status = 'in_progress'
        await job.useTransaction(trx).save()
      }
      return done
    })

    for (const r of results) {
      await audit(
        ctx,
        r.action === 'check_out' ? 'stock.check_out' : 'stock.check_in',
        { type: 'product', id: r.product.id },
        {
          quantity: r.quantity,
          serial: r.unit?.serialNumber,
          person: payload.personName,
          bulk: true,
        }
      )
    }
    return {
      data: {
        checkedOut: results
          .filter((r) => r.action === 'check_out')
          .reduce((n, r) => n + r.quantity, 0),
        job: job ? { id: job.id, reference, title: job.title } : null,
        checkedIn: results
          .filter((r) => r.action === 'check_in')
          .reduce((n, r) => n + r.quantity, 0),
        items: results,
      },
    }
  }

  /** Every stock movement, newest first. q searches by person name. */
  async movements({ request }: HttpContext) {
    const {
      page = 1,
      perPage = 50,
      q,
      person,
      productId,
    } = await request.validateUsing(listValidator, {
      data: request.qs(),
    })
    const query = StockMovement.query()
      .preload('product', (p) => p.select('id', 'name', 'barcode'))
      .preload('unit', (u) => u.select('id', 'serial_number'))
      .preload('user', (u) => u.select('id', 'email', 'fullName'))
      .orderBy('id', 'desc')
    if (q) query.whereILike('person_name', `%${q}%`)
    if (person) query.where('person_name', person)
    if (productId) query.where('product_id', productId)
    const result = await query.paginate(page, perPage)
    return result.serialize()
  }

  /**
   * Who currently has stock checked out (not used yet), grouped by person
   * name. `onJobs` is how many of those are already put on open jobs.
   */
  async checkedOut() {
    const rows = await db
      .from('stock_movements as m')
      .join('products as p', 'p.id', 'm.product_id')
      .whereNull('m.unit_id')
      .whereNotNull('m.person_name')
      .groupBy('m.person_name', 'p.id', 'p.name', 'p.barcode')
      .select('m.person_name', 'p.id as product_id', 'p.name', 'p.barcode')
      .select(db.raw('SUM(m.out_change)::int as outstanding'))
      .havingRaw('SUM(m.out_change) > 0')
      .orderBy('m.person_name')

    const allocated = await db
      .from('job_parts')
      .whereNull('unit_id')
      .whereNull('used_at')
      .whereNotNull('person_name')
      .groupBy('person_name', 'product_id')
      .select('person_name', 'product_id')
      .sum('quantity as qty')
    const onJobs = new Map(
      allocated.map((r) => [`${r.person_name}|${r.product_id}`, Number(r.qty)])
    )

    const units = await Unit.query()
      .whereIn('status', ['checked_out', 'at_customer'])
      .preload('product', (p) => p.select('id', 'name', 'barcode'))
      .preload('customer', (c) => c.select('id', 'name'))
      .orderBy('held_by')

    return {
      data: {
        items: rows.map((row) => ({
          personName: row.person_name,
          productId: row.product_id,
          name: row.name,
          barcode: row.barcode,
          outstanding: Number(row.outstanding),
          onJobs: Math.min(
            Number(row.outstanding),
            onJobs.get(`${row.person_name}|${row.product_id}`) ?? 0
          ),
        })),
        units,
      },
    }
  }

  /** Low stock reminders with delivery lead time estimates. */
  async reminders() {
    const entries = await lowStockReport()
    return {
      data: entries.map((entry) => ({
        ...entry,
        product: entry.product.serialize(),
      })),
    }
  }
}
