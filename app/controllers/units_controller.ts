import Unit, { type UnitStatus } from '#models/unit'
import UnitEvent from '#models/unit_event'
import Product from '#models/product'
import Customer from '#models/customer'
import Machine from '#models/machine'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import {
  createUnitValidator,
  unitStatusValidator,
  unitAssignValidator,
  unitNoteValidator,
  listValidator,
} from '#validators/stock'
import { changeQuantity, recordUnitEvent, setUnitStatus } from '#services/stock_service'
import { audit } from '#services/audit_service'

async function checkCustomerMachine(customerId?: number | null, machineId?: number | null) {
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

/**
 * The tracker. Units are individual serial-numbered items; each has a status,
 * an optional customer and machine, and a history timeline.
 */
export default class UnitsController {
  async index({ request }: HttpContext) {
    const {
      page = 1,
      perPage = 50,
      q,
      status,
      customerId,
      productId,
      person,
    } = await request.validateUsing(listValidator, { data: request.qs() })
    const query = Unit.query()
      .preload('product', (p) => p.select('id', 'name', 'barcode'))
      .preload('customer', (c) => c.select('id', 'name'))
      .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
      .orderBy('updated_at', 'desc')
    if (q) {
      query.where((b) => {
        b.whereILike('serial_number', `%${q}%`)
          .orWhereILike('held_by', `%${q}%`)
          .orWhereHas('product', (p) => p.whereILike('name', `%${q}%`))
      })
    }
    if (status) query.where('status', status)
    if (person) query.where('held_by', person)
    if (customerId) query.where('customer_id', customerId)
    if (productId) query.where('product_id', productId)
    const result = await query.paginate(page, perPage)
    return result.serialize()
  }

  async show({ params }: HttpContext) {
    const unit = await Unit.query()
      .where('id', params.id)
      .preload('product')
      .preload('customer')
      .preload('machine')
      .firstOrFail()
    return { data: unit }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createUnitValidator)
    await Product.findOrFail(payload.productId)
    const customerId = await checkCustomerMachine(payload.customerId, payload.machineId)
    const status: UnitStatus = payload.status ?? 'in_stock'
    const actor = { userId: ctx.auth.getUserOrFail().id, notes: payload.notes }

    const unit = await db.transaction(async (trx) => {
      const created = await Unit.create(
        {
          productId: payload.productId,
          serialNumber: payload.serialNumber,
          status,
          customerId,
          machineId: payload.machineId ?? null,
          notes: payload.notes ?? null,
        },
        { client: trx }
      )
      if (status === 'in_stock' && payload.addToStock) {
        await changeQuantity(trx, created.productId, 1, 'received', actor, created.id)
      }
      await recordUnitEvent(trx, created, 'created', actor, { toStatus: status })
      return created
    })

    await audit(ctx, 'unit.created', { type: 'unit', id: unit.id }, { serial: unit.serialNumber })
    return ctx.response.created({ data: unit })
  }

  /** Changes a unit's status, e.g. broken, in repair, fixed. */
  async updateStatus(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(unitStatusValidator)
    const actor = {
      userId: ctx.auth.getUserOrFail().id,
      personName: payload.personName,
      notes: payload.notes,
    }
    const unit = await db.transaction(async (trx) => {
      const locked = await Unit.query({ client: trx })
        .where('id', ctx.params.id)
        .forUpdate()
        .firstOrFail()
      if (locked.status === payload.status) {
        throw new Exception(`Unit is already ${payload.status}`, { status: 422 })
      }
      return setUnitStatus(trx, locked, payload.status, actor)
    })
    await audit(ctx, 'unit.status', { type: 'unit', id: unit.id }, { status: payload.status })
    return { data: unit }
  }

  /** Records which customer (and optionally machine) a unit is at. */
  async assign(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(unitAssignValidator)
    const customerId = await checkCustomerMachine(payload.customerId, payload.machineId)
    const actor = {
      userId: ctx.auth.getUserOrFail().id,
      personName: payload.personName,
      notes: payload.notes,
    }

    const unit = await db.transaction(async (trx) => {
      const locked = await Unit.query({ client: trx })
        .where('id', ctx.params.id)
        .forUpdate()
        .firstOrFail()
      const fromStatus = locked.status as UnitStatus
      locked.customerId = customerId
      locked.machineId = payload.machineId ?? null

      const nextStatus: UnitStatus =
        payload.status ??
        (customerId ? 'at_customer' : fromStatus === 'at_customer' ? 'returned' : fromStatus)
      const eventType = customerId ? 'assigned' : 'unassigned'

      if (nextStatus !== fromStatus) {
        // Saves the unit, moves stock if needed and writes the timeline entry.
        await setUnitStatus(trx, locked, nextStatus, actor, eventType)
      } else {
        await locked.useTransaction(trx).save()
        await recordUnitEvent(trx, locked, eventType, actor)
      }
      return locked
    })

    await audit(
      ctx,
      'unit.assigned',
      { type: 'unit', id: unit.id },
      {
        customerId,
        machineId: payload.machineId,
      }
    )
    await unit.load('customer')
    await unit.load('machine')
    return { data: unit }
  }

  async addNote(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(unitNoteValidator)
    const unit = await Unit.findOrFail(ctx.params.id)
    const event = await db.transaction((trx) =>
      recordUnitEvent(trx, unit, 'note', {
        userId: ctx.auth.getUserOrFail().id,
        personName: payload.personName,
        notes: payload.notes,
      })
    )
    return ctx.response.created({ data: event })
  }

  async destroy(ctx: HttpContext) {
    const unit = await Unit.findOrFail(ctx.params.id)
    await db.transaction(async (trx) => {
      if (unit.status === 'in_stock') {
        await changeQuantity(trx, unit.productId, -1, 'adjustment', {
          userId: ctx.auth.getUserOrFail().id,
          notes: `Unit ${unit.serialNumber} deleted`,
        })
      }
      await unit.useTransaction(trx).delete()
    })
    await audit(ctx, 'unit.deleted', { type: 'unit', id: unit.id }, { serial: unit.serialNumber })
    return ctx.response.noContent()
  }

  /**
   * Full history of a unit by serial number, oldest first.
   */
  async timeline({ params }: HttpContext) {
    const unit = await Unit.query()
      .where('serial_number', params.serial)
      .preload('product')
      .preload('customer')
      .preload('machine')
      .firstOrFail()
    const events = await UnitEvent.query()
      .where('unit_id', unit.id)
      .preload('customer', (c) => c.select('id', 'name'))
      .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
      .preload('user', (u) => u.select('id', 'email', 'fullName'))
      .orderBy('created_at', 'asc')
      .orderBy('id', 'asc')
    return { data: { unit, events } }
  }
}
