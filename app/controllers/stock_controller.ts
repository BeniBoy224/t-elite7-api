import Product from '#models/product'
import Unit from '#models/unit'
import Customer from '#models/customer'
import Machine from '#models/machine'
import StockMovement from '#models/stock_movement'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import { checkInValidator, checkOutValidator, listValidator } from '#validators/stock'
import { changeQuantity, setUnitStatus, lowStockReport, resolveItem } from '#services/stock_service'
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
   * Checks stock out to a named person. Serial-numbered units are marked as
   * checked out (or "at customer" when a customer is given).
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

      const { product } = await changeQuantity(
        trx,
        productId,
        -(payload.quantity ?? 1),
        'check_out',
        actor
      )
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

  /** Checks stock back in from a named person. */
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

      const { product } = await changeQuantity(
        trx,
        productId,
        payload.quantity ?? 1,
        'check_in',
        actor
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
   * Who currently has stock checked out, grouped by person name. Built from
   * the movement history for non-serial items plus checked out units.
   */
  async checkedOut() {
    const rows = await db
      .from('stock_movements as m')
      .join('products as p', 'p.id', 'm.product_id')
      .whereIn('m.movement_type', ['check_out', 'check_in'])
      .whereNull('m.unit_id')
      .whereNotNull('m.person_name')
      .groupBy('m.person_name', 'p.id', 'p.name', 'p.barcode')
      .select('m.person_name', 'p.id as product_id', 'p.name', 'p.barcode')
      .select(db.raw('-SUM(m.quantity_change)::int as outstanding'))
      .havingRaw('-SUM(m.quantity_change) > 0')
      .orderBy('m.person_name')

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
