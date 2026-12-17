import type { HttpContext } from '@adonisjs/core/http'
import Product from '#models/product'
import Unit from '#models/unit'
import UnitEvent from '#models/unit_event'
import StockMovement from '#models/stock_movement'
import Customer from '#models/customer'
import vine from '@vinejs/vine'
import { toCsv, sendCsv, money } from '#services/csv_service'
import { lowStockReport } from '#services/stock_service'
import { audit } from '#services/audit_service'

/** Hard cap so one export cannot exhaust the server's memory. */
const MAX_ROWS = 100_000

const rangeValidator = vine.create({
  from: vine.date({ formats: ['YYYY-MM-DD'] }).optional(),
  to: vine.date({ formats: ['YYYY-MM-DD'] }).optional(),
})

export default class ExportsController {
  async stock(ctx: HttpContext) {
    const products = await Product.query().orderBy('name').limit(MAX_ROWS)
    const csv = toCsv(products, [
      { header: 'Barcode', value: (p) => p.barcode },
      { header: 'Name', value: (p) => p.name },
      { header: 'Supplier', value: (p) => p.supplier },
      { header: 'Quantity', value: (p) => p.quantity },
      { header: 'Re-order level', value: (p) => p.reorderLevel },
      { header: 'Low stock', value: (p) => (p.isLowStock ? 'Yes' : 'No') },
      { header: 'Lead time (days)', value: (p) => p.leadTimeDays },
      { header: 'On order', value: (p) => p.onOrderQuantity },
      { header: 'Expected', value: (p) => p.expectedAt?.toISODate() },
      { header: 'Cost price', value: (p) => money(p.costPrice) },
      { header: 'Customer price', value: (p) => money(p.customerPrice) },
      { header: 'Stock cost', value: (p) => money(p.costPrice * p.quantity) },
      { header: 'Stock value', value: (p) => money(p.customerPrice * p.quantity) },
      { header: 'Updated', value: (p) => p.updatedAt },
    ])
    await audit(ctx, 'export.stock')
    return sendCsv(ctx.response, 'stock', csv)
  }

  async lowStock(ctx: HttpContext) {
    const entries = await lowStockReport()
    const csv = toCsv(entries, [
      { header: 'Urgency', value: (e) => e.urgency },
      { header: 'Barcode', value: (e) => e.product.barcode },
      { header: 'Name', value: (e) => e.product.name },
      { header: 'Supplier', value: (e) => e.product.supplier },
      { header: 'Quantity', value: (e) => e.product.quantity },
      { header: 'Re-order level', value: (e) => e.product.reorderLevel },
      { header: 'On order', value: (e) => e.product.onOrderQuantity },
      { header: 'Usage per day', value: (e) => e.usagePerDay },
      { header: 'Days of stock left', value: (e) => e.daysOfStockLeft },
      { header: 'Lead time (days)', value: (e) => e.product.leadTimeDays },
      { header: 'Delivery if ordered today', value: (e) => e.estimatedDeliveryIfOrderedToday },
      { header: 'Suggested order quantity', value: (e) => e.suggestedOrderQuantity },
      { header: 'Reason', value: (e) => e.reason },
    ])
    await audit(ctx, 'export.low_stock')
    return sendCsv(ctx.response, 'low-stock', csv)
  }

  async movements(ctx: HttpContext) {
    const { from, to } = await ctx.request.validateUsing(rangeValidator, { data: ctx.request.qs() })
    const query = StockMovement.query()
      .preload('product', (p) => p.select('id', 'name', 'barcode'))
      .preload('unit', (u) => u.select('id', 'serial_number'))
      .preload('user', (u) => u.select('id', 'email'))
      .orderBy('id', 'asc')
      .limit(MAX_ROWS)
    if (from) query.where('created_at', '>=', from.startOf('day').toSQL()!)
    if (to) query.where('created_at', '<', to.plus({ days: 1 }).startOf('day').toSQL()!)
    const rows = await query
    const csv = toCsv(rows, [
      { header: 'Date', value: (m) => m.createdAt },
      { header: 'Type', value: (m) => m.movementType },
      { header: 'Barcode', value: (m) => m.product?.barcode },
      { header: 'Product', value: (m) => m.product?.name },
      { header: 'Serial', value: (m) => m.unit?.serialNumber },
      { header: 'Change', value: (m) => m.quantityChange },
      { header: 'Quantity after', value: (m) => m.quantityAfter },
      { header: 'Person', value: (m) => m.personName },
      { header: 'Notes', value: (m) => m.notes },
      { header: 'Recorded by', value: (m) => m.user?.email },
    ])
    await audit(ctx, 'export.movements')
    return sendCsv(ctx.response, 'stock-movements', csv)
  }

  async units(ctx: HttpContext) {
    const units = await Unit.query()
      .preload('product', (p) => p.select('id', 'name', 'barcode'))
      .preload('customer', (c) => c.select('id', 'name'))
      .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
      .orderBy('serial_number')
      .limit(MAX_ROWS)
    const csv = toCsv(units, [
      { header: 'Serial', value: (u) => u.serialNumber },
      { header: 'Barcode', value: (u) => u.product?.barcode },
      { header: 'Product', value: (u) => u.product?.name },
      { header: 'Status', value: (u) => u.status },
      { header: 'Customer', value: (u) => u.customer?.name },
      { header: 'Machine', value: (u) => u.machine?.name },
      { header: 'Held by', value: (u) => u.heldBy },
      { header: 'Notes', value: (u) => u.notes },
      { header: 'Updated', value: (u) => u.updatedAt },
    ])
    await audit(ctx, 'export.units')
    return sendCsv(ctx.response, 'tracker-units', csv)
  }

  async unitHistory(ctx: HttpContext) {
    const unit = await Unit.query()
      .where('serial_number', ctx.params.serial)
      .preload('product')
      .firstOrFail()
    const events = await UnitEvent.query()
      .where('unit_id', unit.id)
      .preload('customer', (c) => c.select('id', 'name'))
      .preload('machine', (m) => m.select('id', 'name', 'customer_id'))
      .preload('user', (u) => u.select('id', 'email'))
      .orderBy('created_at', 'asc')
      .orderBy('id', 'asc')
    const csv = toCsv(events, [
      { header: 'Date', value: (e) => e.createdAt },
      { header: 'Serial', value: () => unit.serialNumber },
      { header: 'Product', value: () => unit.product.name },
      { header: 'Event', value: (e) => e.eventType },
      { header: 'From status', value: (e) => e.fromStatus },
      { header: 'To status', value: (e) => e.toStatus },
      { header: 'Customer', value: (e) => e.customer?.name },
      { header: 'Machine', value: (e) => e.machine?.name },
      { header: 'Person', value: (e) => e.personName },
      { header: 'Notes', value: (e) => e.notes },
      { header: 'Recorded by', value: (e) => e.user?.email },
    ])
    await audit(ctx, 'export.unit_history', { type: 'unit', id: unit.id })
    return sendCsv(ctx.response, `history-${unit.serialNumber}`, csv)
  }

  async customers(ctx: HttpContext) {
    const customers = await Customer.query().preload('machines').orderBy('name').limit(MAX_ROWS)
    const csv = toCsv(customers, [
      { header: 'Name', value: (c) => c.name },
      { header: 'Contact', value: (c) => c.contactName },
      { header: 'Email', value: (c) => c.email },
      { header: 'Phone', value: (c) => c.phone },
      { header: 'Address', value: (c) => c.address },
      { header: 'Machines', value: (c) => c.machines.map((m) => m.name).join('; ') },
      { header: 'Notes', value: (c) => c.notes },
    ])
    await audit(ctx, 'export.customers')
    return sendCsv(ctx.response, 'customers', csv)
  }
}
