import Product from '#models/product'
import Unit from '#models/unit'
import Customer from '#models/customer'
import Machine from '#models/machine'
import StockMovement from '#models/stock_movement'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import { checkInValidator, checkOutValidator, listValidator } from '#validators/stock'
import {
  changeQuantity,
  setUnitStatus,
  lowStockReport,
  resolveItem,
  outstandingFor,
} from '#services/stock_service'
import { audit } from '#services/audit_service'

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

export default class StockController {
  /**
   * Checks stock out to a named person. It leaves the shelf but still counts
   * as our stock (for low stock reminders) until it is used on a completed
   * job or checked back in. Serial-numbered units are marked as checked out
   * (or "at customer", which counts as used, when a customer is given).
   */
  async checkOut(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(checkOutValidator)
    const { productId, unit } = await resolveItem(payload)
    const userId = ctx.auth.getUserOrFail().id
    const actor = { userId, personName: payload.personName, notes: payload.notes }
    const customerId = await validateCustomerMachine(payload.customerId, payload.machineId)

    const result = await db.transaction(async (trx) => {
      if (unit) {
        const locked = await Unit.query({ client: trx })
          .where('id', unit.id)
          .forUpdate()
          .firstOrFail()
        if (locked.status !== 'in_stock') {
          throw new Exception(
            `Unit ${locked.serialNumber} is not in stock (status: ${locked.status})`,
            {
              status: 422,
            }
          )
        }
        locked.customerId = customerId
        locked.machineId = payload.machineId ?? null
        locked.heldBy = payload.personName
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

      const qty = payload.quantity ?? 1
      const { product } = await changeQuantity(trx, productId, -qty, 'check_out', actor, null, qty)
      return { product, unit: null }
    })

    await audit(
      ctx,
      'stock.check_out',
      { type: 'product', id: productId },
      {
        quantity: unit ? 1 : (payload.quantity ?? 1),
        serial: unit?.serialNumber,
        person: payload.personName,
      }
    )
    return { data: result }
  }

  /**
   * Checks stock back in from a named person (items they did not use). It
   * comes off what that person has checked out; any extra is simply added
   * to the shelf.
   */
  async checkIn(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(checkInValidator)
    const { productId, unit } = await resolveItem(payload)
    const userId = ctx.auth.getUserOrFail().id
    const actor = { userId, personName: payload.personName, notes: payload.notes }

    const result = await db.transaction(async (trx) => {
      if (unit) {
        const locked = await Unit.query({ client: trx })
          .where('id', unit.id)
          .forUpdate()
          .firstOrFail()
        if (locked.status === 'in_stock') {
          throw new Exception(`Unit ${locked.serialNumber} is already in stock`, { status: 422 })
        }
        await setUnitStatus(trx, locked, 'in_stock', actor, 'checked_in')
        const product = await Product.findOrFail(productId, { client: trx })
        return { product, unit: locked }
      }

      const qty = payload.quantity ?? 1
      const had = await outstandingFor(trx, productId, payload.personName)
      const { product } = await changeQuantity(
        trx,
        productId,
        qty,
        'check_in',
        actor,
        null,
        -Math.min(qty, had)
      )
      return { product, unit: null }
    })

    await audit(
      ctx,
      'stock.check_in',
      { type: 'product', id: productId },
      {
        quantity: unit ? 1 : (payload.quantity ?? 1),
        serial: unit?.serialNumber,
        person: payload.personName,
      }
    )
    return { data: result }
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
