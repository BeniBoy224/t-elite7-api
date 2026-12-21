import Product from '#models/product'
import Unit from '#models/unit'
import ProductImage from '#models/product_image'
import StockMovement from '#models/stock_movement'
import { authorize } from '#services/permission_service'
import { distinctNames } from '#services/list_service'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import {
  createProductValidator,
  updateProductValidator,
  adjustValidator,
  orderValidator,
  receiveValidator,
  listValidator,
  bulkAddValidator,
} from '#validators/stock'
import { changeQuantity, productHasSerials, recordUnitEvent } from '#services/stock_service'
import { audit } from '#services/audit_service'
import { storeProductImage, readProductImage, deleteProductImage } from '#services/image_service'

const toMinor = (value: number) => Math.round(value * 100)

/** Blank category = no category. */
const cleanCategory = (value: string | null | undefined) =>
  value === undefined ? undefined : value?.trim() || null

/** Most pictures one product can have. */
const MAX_IMAGES = 20

/** Ids of a product's pictures, oldest first. */
async function imageIds(productId: number) {
  const rows = await ProductImage.query().where('product_id', productId).orderBy('id').select('id')
  return rows.map((r) => r.id)
}

/** Keeps products.image_path pointing at the first picture (or null). */
async function refreshCover(product: Product) {
  const first = await ProductImage.query().where('product_id', product.id).orderBy('id').first()
  product.imagePath = first?.path ?? null
  await product.save()
}

export default class ProductsController {
  /**
   * Stock levels. Supports search by name, barcode or supplier and a
   * lowStock filter.
   */
  async index({ request }: HttpContext) {
    const {
      page = 1,
      perPage = 50,
      q,
      lowStock,
      category,
    } = await request.validateUsing(listValidator, {
      data: request.qs(),
    })

    const query = Product.query().orderBy('name')
    if (q) {
      query.where((builder) => {
        builder
          .whereILike('name', `%${q}%`)
          .orWhereILike('barcode', `%${q}%`)
          .orWhereILike('supplier', `%${q}%`)
          .orWhereILike('category', `%${q}%`)
      })
    }
    if (category) query.whereRaw('LOWER(TRIM(category)) = LOWER(?)', [category])
    if (lowStock) {
      query.whereRaw('quantity + checked_out_quantity <= reorder_level')
    }
    const result = await query.paginate(page, perPage)
    return result.serialize()
  }

  /** Suppliers already used on products, for the supplier drop-down. */
  async suppliers() {
    return { data: await distinctNames('products', 'supplier') }
  }

  /** Categories already used on products, for the category drop-down and filter. */
  async categories() {
    return { data: await distinctNames('products', 'category') }
  }

  /** Totals for the dashboard. */
  async summary({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const me = user.fullName?.trim() || user.email
    const [row] = await db
      .from('products')
      .count('* as products')
      .sum('quantity as units')
      .sum('checked_out_quantity as checked_out')
      .select(db.raw('COALESCE(SUM(quantity * cost_price), 0) as stock_cost'))
      .select(db.raw('COALESCE(SUM(quantity * customer_price), 0) as stock_value'))
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE quantity + checked_out_quantity <= reorder_level) as low_stock'
        )
      )
      .select(db.raw('COUNT(*) FILTER (WHERE quantity + checked_out_quantity = 0) as out_of_stock'))
    return {
      data: {
        products: Number(row.products),
        unitsOnHand: Number(row.units ?? 0),
        checkedOut: Number(row.checked_out ?? 0),
        stockCost: Number(row.stock_cost) / 100,
        stockValue: Number(row.stock_value) / 100,
        lowStock: Number(row.low_stock),
        outOfStock: Number(row.out_of_stock),
        myCheckedOut: await checkedOutTo(me),
      },
    }
  }

  async show({ params }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    const units = await Unit.query().where('product_id', product.id).orderBy('serial_number')
    return {
      data: {
        ...product.serialize(),
        imageIds: await imageIds(product.id),
        hasSerials: units.length > 0,
        units: units.map((u) => u.serialize()),
      },
    }
  }

  /**
   * Looks up whatever was scanned: a product barcode or a unit serial number.
   */
  async scan({ params, response }: HttpContext) {
    const code = String(params.code ?? '')
      .trim()
      .slice(0, 200)
    const product = await Product.findBy('barcode', code)
    if (product) {
      const hasSerials = await productHasSerials(db, product.id)
      return { data: { type: 'product', product: { ...product.serialize(), hasSerials } } }
    }

    const unit = await Unit.query()
      .where('serial_number', code)
      .preload('product')
      .preload('customer')
      .preload('machine')
      .first()
    if (unit) return { data: { type: 'unit', unit, product: unit.product } }

    return response.notFound({ errors: [{ message: 'Nothing found for that barcode' }], code })
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createProductValidator)
    const userId = ctx.auth.getUserOrFail().id
    if (payload.costPrice || payload.customerPrice) {
      await authorize(ctx, 'stock.prices', 'You do not have permission to set prices')
    }

    const product = await db.transaction(async (trx) => {
      const created = await Product.create(
        {
          barcode: payload.barcode,
          name: payload.name,
          description: payload.description ?? null,
          supplier: payload.supplier ?? null,
          category: cleanCategory(payload.category) ?? null,
          costPrice: toMinor(payload.costPrice),
          customerPrice: toMinor(payload.customerPrice),
          reorderLevel: payload.reorderLevel,
          reorderQuantity: payload.reorderQuantity ?? 0,
          leadTimeDays: payload.leadTimeDays,
          warrantyMonths: payload.warrantyMonths ?? null,
          quantity: 0,
        },
        { client: trx }
      )

      let quantity = payload.quantity
      if (payload.serialNumber) {
        const exists = await Unit.query({ client: trx })
          .where('serial_number', payload.serialNumber)
          .first()
        if (exists) {
          throw new Exception('That serial number already exists', {
            status: 422,
            code: 'E_DUPLICATE_SERIAL',
          })
        }
        quantity = Math.max(quantity, 1)
      }

      if (quantity > 0) {
        await changeQuantity(trx, created.id, quantity, 'initial', {
          userId,
          notes: 'Initial stock',
        })
      }

      if (payload.serialNumber) {
        const unit = await Unit.create(
          { productId: created.id, serialNumber: payload.serialNumber, status: 'in_stock' },
          { client: trx }
        )
        await recordUnitEvent(
          trx,
          unit,
          'created',
          { userId, notes: 'Added to stock' },
          { toStatus: 'in_stock' }
        )
      }

      return created
    })

    await product.refresh()
    await audit(
      ctx,
      'product.created',
      { type: 'product', id: product.id },
      { barcode: product.barcode }
    )
    return ctx.response.created({ data: product })
  }

  /**
   * Bulk add: books in many items at once, to an existing product or to a new
   * one created here. Each serial number becomes its own tracked unit (e.g. a
   * box of feeders that each have a serial); `quantity` adds items without
   * serials. All or nothing: if any serial already exists nothing is added.
   */
  async bulkAdd(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(bulkAddValidator)
    const userId = ctx.auth.getUserOrFail().id

    if (payload.product) {
      await authorize(ctx, 'stock.create', 'You do not have permission to add new products')
      if (payload.product.costPrice || payload.product.customerPrice) {
        await authorize(ctx, 'stock.prices', 'You do not have permission to set prices')
      }
    } else {
      await authorize(ctx, 'stock.adjust', 'You do not have permission to add stock')
    }

    const serials = payload.serials ?? []
    const quantity = payload.quantity ?? 0
    if (serials.length === 0 && quantity === 0) {
      return ctx.response.unprocessableEntity({
        errors: [{ message: 'Add at least one serial number or a quantity' }],
      })
    }

    const seen = new Set<string>()
    const repeated = new Set<string>()
    for (const serial of serials) {
      const key = serial.toLowerCase()
      if (seen.has(key)) repeated.add(serial)
      seen.add(key)
    }
    if (repeated.size) {
      return ctx.response.unprocessableEntity({
        errors: [{ message: `Listed more than once: ${[...repeated].join(', ')}` }],
        code: 'E_DUPLICATE_SERIAL',
        duplicates: [...repeated],
      })
    }
    if (serials.length) {
      const existing = await Unit.query().whereIn('serial_number', serials).select('serial_number')
      if (existing.length) {
        const taken = existing.map((u) => u.serialNumber)
        return ctx.response.unprocessableEntity({
          errors: [{ message: `Already in the system: ${taken.join(', ')}` }],
          code: 'E_DUPLICATE_SERIAL',
          duplicates: taken,
        })
      }
    }

    const notes = payload.notes || 'Bulk add'
    const actor = { userId, notes }
    const { product, created } = await db.transaction(async (trx) => {
      let target: Product
      let isNew = false
      if (payload.product) {
        const p = payload.product
        target = await Product.create(
          {
            barcode: p.barcode,
            name: p.name,
            description: p.description ?? null,
            supplier: p.supplier ?? null,
            category: cleanCategory(p.category) ?? null,
            costPrice: toMinor(p.costPrice),
            customerPrice: toMinor(p.customerPrice),
            reorderLevel: p.reorderLevel,
            reorderQuantity: p.reorderQuantity ?? 0,
            leadTimeDays: p.leadTimeDays,
            warrantyMonths: p.warrantyMonths ?? null,
            quantity: 0,
          },
          { client: trx }
        )
        isNew = true
      } else {
        target = await Product.findOrFail(payload.productId, { client: trx })
      }

      const type = isNew ? 'initial' : 'received'
      for (const serial of serials) {
        const unit = await Unit.create(
          { productId: target.id, serialNumber: serial, status: 'in_stock' },
          { client: trx }
        )
        await changeQuantity(trx, target.id, 1, type, actor, unit.id)
        await recordUnitEvent(trx, unit, 'created', actor, { toStatus: 'in_stock' })
      }
      if (quantity > 0) {
        await changeQuantity(trx, target.id, quantity, type, actor)
      }
      return { product: target, created: isNew }
    })

    await product.refresh()
    if (created) {
      await audit(
        ctx,
        'product.created',
        { type: 'product', id: product.id },
        { barcode: product.barcode }
      )
    }
    await audit(
      ctx,
      'product.bulk_added',
      { type: 'product', id: product.id },
      { serials: serials.length, quantity }
    )
    const body = {
      data: product,
      added: serials.length + quantity,
      serials: serials.length,
      quantity,
      createdProduct: created,
    }
    return created ? ctx.response.created(body) : body
  }

  async update(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const payload = await ctx.request.validateUsing(updateProductValidator, {
      meta: { productId: product.id },
    })

    const { costPrice, customerPrice, ...rest } = payload
    const priceChanged =
      (costPrice !== undefined && toMinor(costPrice) !== product.costPrice) ||
      (customerPrice !== undefined && toMinor(customerPrice) !== product.customerPrice)
    if (priceChanged) {
      await authorize(ctx, 'stock.prices', 'You do not have permission to change prices')
    }
    const { category, ...others } = rest
    product.merge(others)
    if (category !== undefined) product.category = cleanCategory(category) ?? null
    if (costPrice !== undefined) product.costPrice = toMinor(costPrice)
    if (customerPrice !== undefined) product.customerPrice = toMinor(customerPrice)
    await product.save()

    await audit(ctx, 'product.updated', { type: 'product', id: product.id }, payload)
    return { data: product }
  }

  async destroy(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const units = await Unit.query().where('product_id', product.id).count('* as total')
    if (Number(units[0].$extras.total) > 0) {
      return ctx.response.conflict({
        errors: [
          { message: 'This product has serial-numbered units. Remove or scrap them first.' },
        ],
      })
    }
    const images = await ProductImage.query().where('product_id', product.id)
    await product.delete()
    for (const image of images) await deleteProductImage(image.path)
    await audit(
      ctx,
      'product.deleted',
      { type: 'product', id: product.id },
      { barcode: product.barcode, name: product.name }
    )
    return ctx.response.noContent()
  }

  /** Sets the quantity to an exact counted value (stock take). */
  async adjust(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const { quantity, notes } = await ctx.request.validateUsing(adjustValidator)
    const userId = ctx.auth.getUserOrFail().id
    const result = await db.transaction(async (trx) => {
      const current = await Product.query({ client: trx })
        .where('id', product.id)
        .forUpdate()
        .firstOrFail()
      const delta = quantity - current.quantity
      if (delta === 0) return { product: current }
      return changeQuantity(trx, product.id, delta, 'adjustment', { userId, notes })
    })
    await audit(ctx, 'product.adjusted', { type: 'product', id: product.id }, { quantity, notes })
    return { data: result.product }
  }

  /** Marks stock as ordered from the supplier so reminders stop nagging. */
  async order(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const { quantity, leadTimeDays } = await ctx.request.validateUsing(orderValidator)
    const days = leadTimeDays ?? product.leadTimeDays
    product.onOrderQuantity += quantity
    product.orderedAt = DateTime.utc()
    product.expectedAt = DateTime.utc().plus({ days })
    await product.save()
    await audit(ctx, 'product.ordered', { type: 'product', id: product.id }, { quantity, days })
    return { data: product }
  }

  /** Books in a delivery. */
  async receive(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const payload = await ctx.request.validateUsing(receiveValidator)
    const userId = ctx.auth.getUserOrFail().id
    const result = await db.transaction(async (trx) => {
      const { product: updated } = await changeQuantity(
        trx,
        product.id,
        payload.quantity,
        'received',
        {
          userId,
          personName: payload.personName,
          notes: payload.notes,
        }
      )
      updated.onOrderQuantity = Math.max(0, updated.onOrderQuantity - payload.quantity)
      if (updated.onOrderQuantity === 0) {
        updated.orderedAt = null
        updated.expectedAt = null
      }
      await updated.useTransaction(trx).save()
      return updated
    })
    await audit(
      ctx,
      'product.received',
      { type: 'product', id: product.id },
      { quantity: payload.quantity }
    )
    return { data: result }
  }

  async movements({ params, request }: HttpContext) {
    const { page = 1, perPage = 50 } = await request.validateUsing(listValidator, {
      data: request.qs(),
    })
    const result = await StockMovement.query()
      .where('product_id', params.id)
      .preload('user', (u) => u.select('id', 'email', 'fullName'))
      .preload('unit', (u) => u.select('id', 'serial_number'))
      .orderBy('id', 'desc')
      .paginate(page, perPage)
    return result.serialize()
  }

  /** Adds a picture (field "image"). Products can have up to MAX_IMAGES pictures. */
  async uploadImage(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const file = ctx.request.file('image', {
      size: '5mb',
      extnames: ['jpg', 'jpeg', 'png', 'webp'],
    })
    if (!file) {
      return ctx.response.unprocessableEntity({
        errors: [{ message: 'Attach an image in the "image" field' }],
      })
    }
    const existing = await imageIds(product.id)
    if (existing.length >= MAX_IMAGES) {
      return ctx.response.unprocessableEntity({
        errors: [{ message: `A product can have at most ${MAX_IMAGES} pictures` }],
      })
    }
    const path = await storeProductImage(file)
    const image = await ProductImage.create({ productId: product.id, path })
    await refreshCover(product)
    await audit(
      ctx,
      'product.image_uploaded',
      { type: 'product', id: product.id },
      { imageId: image.id }
    )
    return {
      data: { ...product.serialize(), imageIds: await imageIds(product.id), imageId: image.id },
    }
  }

  /** The first picture (kept for older app versions). */
  async image({ params, response }: HttpContext) {
    const product = await Product.findOrFail(params.id)
    if (!product.imagePath) {
      return response.notFound({ errors: [{ message: 'This product has no image' }] })
    }
    return this.sendImage(response, product.imagePath)
  }

  /** One picture by id. */
  async showImage({ params, response }: HttpContext) {
    const image = await ProductImage.query()
      .where('product_id', params.id)
      .where('id', params.imageId)
      .firstOrFail()
    return this.sendImage(response, image.path)
  }

  private async sendImage(response: HttpContext['response'], path: string) {
    const { bytes, mime } = await readProductImage(path)
    response.header('Content-Type', mime)
    response.header('Content-Disposition', 'inline')
    response.header('X-Content-Type-Options', 'nosniff')
    // Pictures never change (a new picture gets a new id), so phones may cache them.
    response.header('Cache-Control', 'private, max-age=86400')
    return response.send(bytes)
  }

  /** Removes one picture by id. */
  async deleteImageById(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const image = await ProductImage.query()
      .where('product_id', product.id)
      .where('id', ctx.params.imageId)
      .firstOrFail()
    await image.delete()
    await deleteProductImage(image.path)
    await refreshCover(product)
    await audit(
      ctx,
      'product.image_deleted',
      { type: 'product', id: product.id },
      { imageId: image.id }
    )
    return { data: { ...product.serialize(), imageIds: await imageIds(product.id) } }
  }

  /** Removes the first picture (kept for older app versions). */
  async deleteImage(ctx: HttpContext) {
    const product = await Product.findOrFail(ctx.params.id)
    const first = await ProductImage.query().where('product_id', product.id).orderBy('id').first()
    if (first) {
      await first.delete()
      await deleteProductImage(first.path)
    }
    await refreshCover(product)
    await audit(ctx, 'product.image_deleted', { type: 'product', id: product.id })
    return { data: { ...product.serialize(), imageIds: await imageIds(product.id) } }
  }
}

/** How many items are checked out to one person: loose items plus serial units they hold. */
async function checkedOutTo(person: string) {
  const perProduct = await db
    .from('stock_movements')
    .whereNull('unit_id')
    .where('person_name', person)
    .groupBy('product_id')
    .select(db.raw('SUM(out_change)::int as qty'))
  const loose = perProduct.reduce((n, r) => n + Math.max(0, Number(r.qty)), 0)
  const [units] = await db
    .from('units')
    .where('status', 'checked_out')
    .where('held_by', person)
    .count('* as n')
  return loose + Number(units.n)
}
