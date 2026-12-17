import Customer from '#models/customer'
import Machine from '#models/machine'
import type { HttpContext } from '@adonisjs/core/http'
import { customerValidator, machineValidator, listValidator } from '#validators/stock'
import { audit } from '#services/audit_service'
import { checkAssetTag } from '#services/asset_service'

export default class CustomersController {
  async index({ request }: HttpContext) {
    const {
      page = 1,
      perPage = 100,
      q,
    } = await request.validateUsing(listValidator, { data: request.qs() })
    const query = Customer.query().preload('machines').orderBy('name')
    if (q) query.where((b) => b.whereILike('name', `%${q}%`).orWhereILike('contact_name', `%${q}%`))
    const result = await query.paginate(page, perPage)
    return result.serialize()
  }

  async show({ params }: HttpContext) {
    const customer = await Customer.query()
      .where('id', params.id)
      .preload('machines')
      .preload('units', (u) =>
        u.preload('product', (p) => p.select('id', 'name', 'barcode')).preload('machine')
      )
      .firstOrFail()
    return { data: customer }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(customerValidator)
    const customer = await Customer.create(payload)
    await audit(ctx, 'customer.created', { type: 'customer', id: customer.id })
    return ctx.response.created({ data: customer })
  }

  async update(ctx: HttpContext) {
    const customer = await Customer.findOrFail(ctx.params.id)
    const payload = await ctx.request.validateUsing(customerValidator)
    customer.merge(payload)
    await customer.save()
    await audit(ctx, 'customer.updated', { type: 'customer', id: customer.id })
    return { data: customer }
  }

  async destroy(ctx: HttpContext) {
    const customer = await Customer.findOrFail(ctx.params.id)
    await customer.delete()
    await audit(
      ctx,
      'customer.deleted',
      { type: 'customer', id: customer.id },
      { name: customer.name }
    )
    return ctx.response.noContent()
  }

  async storeMachine(ctx: HttpContext) {
    const customer = await Customer.findOrFail(ctx.params.id)
    const payload = await ctx.request.validateUsing(machineValidator)
    await checkAssetTag(payload.assetTag)
    const machine = await Machine.create({ status: 'active', ...payload, customerId: customer.id })
    await audit(ctx, 'machine.created', { type: 'machine', id: machine.id })
    return ctx.response.created({ data: machine })
  }

  async updateMachine(ctx: HttpContext) {
    const machine = await Machine.query()
      .where('id', ctx.params.machineId)
      .where('customer_id', ctx.params.id)
      .firstOrFail()
    const payload = await ctx.request.validateUsing(machineValidator)
    await checkAssetTag(payload.assetTag, machine.id)
    machine.merge(payload)
    await machine.save()
    await audit(ctx, 'machine.updated', { type: 'machine', id: machine.id })
    return { data: machine }
  }

  async destroyMachine(ctx: HttpContext) {
    const machine = await Machine.query()
      .where('id', ctx.params.machineId)
      .where('customer_id', ctx.params.id)
      .firstOrFail()
    await machine.delete()
    await audit(ctx, 'machine.deleted', { type: 'machine', id: machine.id })
    return ctx.response.noContent()
  }
}
