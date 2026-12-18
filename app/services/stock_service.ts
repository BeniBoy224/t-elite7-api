import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { Exception } from '@adonisjs/core/exceptions'
import { DateTime } from 'luxon'
import Product from '#models/product'
import StockMovement from '#models/stock_movement'
import Unit from '#models/unit'
import { type UnitStatus } from '#models/unit'
import UnitEvent from '#models/unit_event'

export type Actor = { userId: number | null; personName?: string | null; notes?: string | null }

export const MOVEMENT_TYPES = [
  'received',
  'check_in',
  'check_out',
  'adjustment',
  'initial',
  'unit_status',
  'job',
  'job_return',
] as const
export type ItemRef = { productId?: number; barcode?: string; serialNumber?: string }

/**
 * Finds the item being checked in or out from a product id, a barcode or a
 * unit serial number (whichever the client sent).
 */
export async function resolveItem(ref: ItemRef) {
  if (ref.serialNumber) {
    const unit = await Unit.findBy('serial_number', ref.serialNumber)
    if (!unit) throw new Exception('No unit with that serial number', { status: 404 })
    return { productId: unit.productId, unit }
  }
  if (ref.barcode) {
    const product = await Product.findBy('barcode', ref.barcode)
    if (product) return { productId: product.id, unit: null }
    const unit = await Unit.findBy('serial_number', ref.barcode)
    if (unit) return { productId: unit.productId, unit }
    throw new Exception('No product with that barcode', { status: 404 })
  }
  if (ref.productId) {
    const product = await Product.findOrFail(ref.productId)
    return { productId: product.id, unit: null }
  }
  throw new Exception('Send a productId, barcode or serialNumber', { status: 422 })
}

export type MovementType = (typeof MOVEMENT_TYPES)[number]

/**
 * Changes a product's shelf quantity and/or its checked-out count and
 * records the movement. The product row is locked for the duration of the
 * transaction so two people scanning the same item at once cannot lose an
 * update.
 *
 * `delta` is the change to the shelf. `outDelta` is the change to items out
 * with people (checked out but not used yet). For example a check out is
 * delta -n / outDelta +n, and using checked-out items on a completed job is
 * delta 0 / outDelta -n.
 */
export async function changeQuantity(
  trx: TransactionClientContract,
  productId: number,
  delta: number,
  type: MovementType,
  actor: Actor,
  unitId: number | null = null,
  outDelta = 0
) {
  const product = await Product.query({ client: trx })
    .where('id', productId)
    .forUpdate()
    .firstOrFail()
  const next = product.quantity + delta
  if (next < 0) {
    throw new Exception(
      `Not enough stock of "${product.name}". ${product.quantity} on the shelf, ${-delta} needed.`,
      { status: 422, code: 'E_INSUFFICIENT_STOCK' }
    )
  }

  product.quantity = next
  product.checkedOutQuantity = Math.max(0, product.checkedOutQuantity + outDelta)
  await product.useTransaction(trx).save()

  const movement = await StockMovement.create(
    {
      productId,
      unitId,
      movementType: type,
      quantityChange: delta,
      outChange: outDelta,
      quantityAfter: next,
      personName: actor.personName ?? null,
      notes: actor.notes ?? null,
      userId: actor.userId,
    },
    { client: trx }
  )

  return { product, movement }
}

/**
 * How many of a product a person has checked out and not used or returned
 * (items without a serial number).
 */
/** True when at least one serial-numbered unit exists for the product. */
export async function productHasSerials(
  client: TransactionClientContract | typeof db,
  productId: number
) {
  const row = await client.from('units').where('product_id', productId).select('id').first()
  return !!row
}

export async function outstandingFor(
  trx: TransactionClientContract,
  productId: number,
  personName: string
) {
  const [row] = await trx
    .from('stock_movements')
    .where('product_id', productId)
    .where('person_name', personName)
    .whereNull('unit_id')
    .sum('out_change as out')
  return Math.max(0, Number(row?.out ?? 0))
}

/**
 * How many of a person's checked-out items are already put on jobs that are
 * not completed yet (so are spoken for).
 */
export async function allocatedFor(
  trx: TransactionClientContract,
  productId: number,
  personName: string
) {
  const [row] = await trx
    .from('job_parts')
    .where('product_id', productId)
    .where('person_name', personName)
    .whereNull('unit_id')
    .whereNull('used_at')
    .sum('quantity as qty')
  return Number(row?.qty ?? 0)
}

/**
 * Writes an entry on a unit's history timeline.
 */
export async function recordUnitEvent(
  trx: TransactionClientContract,
  unit: Unit,
  eventType: string,
  actor: Actor,
  extra: { fromStatus?: string | null; toStatus?: string | null } = {}
) {
  return UnitEvent.create(
    {
      unitId: unit.id,
      eventType,
      fromStatus: extra.fromStatus ?? null,
      toStatus: extra.toStatus ?? null,
      customerId: unit.customerId,
      machineId: unit.machineId,
      personName: actor.personName ?? null,
      notes: actor.notes ?? null,
      userId: actor.userId,
    },
    { client: trx }
  )
}

/**
 * Moves a unit to a new status. A unit counts towards shelf stock while it
 * is "in_stock" and towards checked-out stock while it is "checked_out", so
 * entering or leaving either status moves the product's counts too. Leaving
 * both (for example fitted at a customer) is when it counts as used.
 */
export async function setUnitStatus(
  trx: TransactionClientContract,
  unit: Unit,
  status: UnitStatus,
  actor: Actor,
  eventType = 'status_change'
) {
  const from = unit.status
  const shelf = Number(status === 'in_stock') - Number(from === 'in_stock')
  const out = Number(status === 'checked_out') - Number(from === 'checked_out')
  if (shelf !== 0 || out !== 0) {
    await changeQuantity(trx, unit.productId, shelf, 'unit_status', actor, unit.id, out)
  }

  unit.status = status
  if (status === 'in_stock') {
    unit.customerId = null
    unit.machineId = null
    unit.heldBy = null
  }
  await unit.useTransaction(trx).save()
  await recordUnitEvent(trx, unit, eventType, actor, { fromStatus: from, toStatus: status })
  return unit
}

export type LowStockEntry = {
  product: Product
  usagePerDay: number
  daysOfStockLeft: number | null
  estimatedStockOutDate: string | null
  estimatedDeliveryIfOrderedToday: string
  urgency: 'out_of_stock' | 'critical' | 'low'
  reason: string
  suggestedOrderQuantity: number
}

/**
 * Works out which products need re-ordering.
 *
 * Stock held = on the shelf + checked out to people but not used yet. A
 * product is flagged when stock held (plus anything already on order) is at
 * or below its re-order level, or when recent usage says it will run out
 * before a new delivery could arrive given its lead time.
 *
 * Usage only counts items actually used (on a completed job, or a serial
 * unit leaving our hands), never items that were just checked out.
 */
export async function lowStockReport(usageWindowDays = 90): Promise<LowStockEntry[]> {
  const since = DateTime.utc().minus({ days: usageWindowDays })
  const usageRows = await db
    .from('stock_movements')
    .select('product_id')
    // shelf + checked-out change: a check out is 0, use on a job is -n, and a
    // reopened job or a part taken off it gives it back.
    .select(db.raw('SUM(quantity_change + out_change) as used'))
    .whereIn('movement_type', ['check_out', 'unit_status', 'job', 'job_return'])
    .where('created_at', '>=', since.toSQL()!)
    .groupBy('product_id')

  const usage = new Map<number, number>()
  for (const row of usageRows) {
    const used = -Number(row.used)
    if (used > 0) usage.set(Number(row.product_id), used / usageWindowDays)
  }

  const products = await Product.query().orderBy('name')
  const today = DateTime.utc().startOf('day')
  const entries: LowStockEntry[] = []

  for (const product of products) {
    const usagePerDay = usage.get(product.id) ?? 0
    const held = product.quantity + product.checkedOutQuantity
    const daysLeft = usagePerDay > 0 ? held / usagePerDay : null
    const available = held + product.onOrderQuantity

    const belowLevel = available <= product.reorderLevel
    const runsOutBeforeDelivery =
      daysLeft !== null && product.onOrderQuantity === 0 && daysLeft <= product.leadTimeDays

    if (held > 0 && !belowLevel && !runsOutBeforeDelivery) continue

    let urgency: LowStockEntry['urgency'] = 'low'
    if (held === 0) urgency = 'out_of_stock'
    else if (runsOutBeforeDelivery) urgency = 'critical'

    const out = product.checkedOutQuantity
    const heldText =
      out > 0 ? `${held} (${product.quantity} on shelf, ${out} checked out)` : `${held}`
    const reason =
      held === 0
        ? 'Out of stock'
        : runsOutBeforeDelivery
          ? `Expected to run out in ${Math.floor(daysLeft!)} days, delivery takes ${product.leadTimeDays} days`
          : `Stock ${heldText} is at or below re-order level ${product.reorderLevel}`

    // Enough to cover the lead time at current usage plus the re-order level.
    const cover = Math.ceil(usagePerDay * product.leadTimeDays) + product.reorderLevel - available
    const suggested = Math.max(product.reorderQuantity, cover, 0)

    entries.push({
      product,
      usagePerDay: Math.round(usagePerDay * 100) / 100,
      daysOfStockLeft: daysLeft === null ? null : Math.floor(daysLeft),
      estimatedStockOutDate:
        daysLeft === null ? null : today.plus({ days: Math.floor(daysLeft) }).toISODate(),
      estimatedDeliveryIfOrderedToday: today.plus({ days: product.leadTimeDays }).toISODate()!,
      urgency,
      reason,
      suggestedOrderQuantity: suggested,
    })
  }

  const rank = { out_of_stock: 0, critical: 1, low: 2 }
  return entries.sort(
    (a, b) => rank[a.urgency] - rank[b.urgency] || a.product.name.localeCompare(b.product.name)
  )
}
