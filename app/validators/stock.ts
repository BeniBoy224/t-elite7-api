import vine from '@vinejs/vine'
import { UNIT_STATUSES } from '#models/unit'
import { MACHINE_STATUSES } from '#models/machine'

const money = () => vine.number().min(0).max(100_000_000).decimal([0, 2])
const text = (max = 200) => vine.string().trim().maxLength(max)
const barcode = () =>
  vine
    .string()
    .trim()
    .minLength(1)
    .maxLength(128)
    .regex(/^[\x20-\x7E]+$/)

const productFields = {
  name: text().minLength(1),
  description: text(2000).nullable().optional(),
  supplier: text().nullable().optional(),
  category: text(100).nullable().optional(),
  costPrice: money(),
  customerPrice: money(),
  reorderLevel: vine.number().withoutDecimals().min(0).max(1_000_000),
  reorderQuantity: vine.number().withoutDecimals().min(0).max(1_000_000).optional(),
  leadTimeDays: vine.number().withoutDecimals().min(0).max(730),
  /** Default warranty (months) when this part is fitted to a machine. */
  warrantyMonths: vine.number().withoutDecimals().min(0).max(600).nullable().optional(),
}

export const createProductValidator = vine.create({
  barcode: barcode().unique({ table: 'products', column: 'barcode' }),
  ...productFields,
  quantity: vine.number().withoutDecimals().min(0).max(1_000_000),
  serialNumber: text().minLength(1).nullable().optional(),
})

export const updateProductValidator = vine.withMetaData<{ productId: number }>().create({
  barcode: barcode()
    .unique(async (db, value, field) => {
      const row = await db
        .from('products')
        .where('barcode', value)
        .whereNot('id', field.meta.productId)
        .first()
      return !row
    })
    .optional(),
  name: productFields.name.optional(),
  description: productFields.description,
  supplier: productFields.supplier,
  category: productFields.category,
  costPrice: money().optional(),
  customerPrice: money().optional(),
  reorderLevel: vine.number().withoutDecimals().min(0).max(1_000_000).optional(),
  reorderQuantity: vine.number().withoutDecimals().min(0).max(1_000_000).optional(),
  leadTimeDays: vine.number().withoutDecimals().min(0).max(730).optional(),
  warrantyMonths: productFields.warrantyMonths,
})

/** Most items one bulk add can book in. */
export const BULK_MAX = 500

/**
 * Bulk add: book in many items at once, either to a product that already
 * exists (productId) or to a new one (product). Serial-numbered items list
 * every serial; items without serials just give a quantity.
 */
export const bulkAddValidator = vine.create({
  productId: vine.number().withoutDecimals().positive().optional().requiredIfMissing('product'),
  product: vine
    .object({
      barcode: barcode().unique({ table: 'products', column: 'barcode' }),
      ...productFields,
    })
    .optional(),
  serials: vine.array(text(200).minLength(1)).maxLength(BULK_MAX).optional(),
  quantity: vine.number().withoutDecimals().min(0).max(1_000_000).optional(),
  notes: text(1000).nullable().optional(),
})

const itemRef = {
  productId: vine.number().withoutDecimals().positive().optional(),
  barcode: barcode().optional(),
  serialNumber: text().optional(),
}

export const checkOutValidator = vine.create({
  ...itemRef,
  quantity: vine.number().withoutDecimals().min(1).max(100_000).optional(),
  personName: text().minLength(1),
  customerId: vine.number().withoutDecimals().positive().nullable().optional(),
  machineId: vine.number().withoutDecimals().positive().nullable().optional(),
  notes: text(1000).nullable().optional(),
})

export const checkInValidator = vine.create({
  ...itemRef,
  quantity: vine.number().withoutDecimals().min(1).max(100_000).optional(),
  personName: text().minLength(1),
  notes: text(1000).nullable().optional(),
})

export const toggleValidator = vine.create({
  serialNumber: text().minLength(1),
  personName: text().minLength(1),
  notes: text(1000).nullable().optional(),
})

export const bulkCheckValidator = vine.create({
  personName: text().minLength(1),
  /** Optional open job: everything checked out goes on it as parts. */
  jobId: vine.number().withoutDecimals().positive().nullable().optional(),
  notes: text(1000).nullable().optional(),
  items: vine
    .array(
      vine.object({
        ...itemRef,
        quantity: vine.number().withoutDecimals().min(1).max(100_000).optional(),
        action: vine.enum(['check_out', 'check_in'] as const).optional(),
      })
    )
    .minLength(1)
    .maxLength(500),
})

export const adjustValidator = vine.create({
  quantity: vine.number().withoutDecimals().min(0).max(1_000_000),
  notes: text(1000).minLength(1),
})

export const orderValidator = vine.create({
  quantity: vine.number().withoutDecimals().min(1).max(1_000_000),
  leadTimeDays: vine.number().withoutDecimals().min(0).max(730).optional(),
})

export const receiveValidator = vine.create({
  quantity: vine.number().withoutDecimals().min(1).max(1_000_000),
  personName: text().nullable().optional(),
  notes: text(1000).nullable().optional(),
})

export const createUnitValidator = vine.create({
  productId: vine.number().withoutDecimals().positive(),
  serialNumber: text().minLength(1).unique({ table: 'units', column: 'serial_number' }),
  status: vine.enum(UNIT_STATUSES).optional(),
  // When true and status is in_stock, the product quantity goes up by one.
  addToStock: vine.boolean().optional(),
  customerId: vine.number().withoutDecimals().positive().nullable().optional(),
  machineId: vine.number().withoutDecimals().positive().nullable().optional(),
  notes: text(1000).nullable().optional(),
})

export const unitStatusValidator = vine.create({
  status: vine.enum(UNIT_STATUSES),
  personName: text().nullable().optional(),
  notes: text(1000).nullable().optional(),
})

export const unitAssignValidator = vine.create({
  customerId: vine.number().withoutDecimals().positive().nullable(),
  machineId: vine.number().withoutDecimals().positive().nullable().optional(),
  status: vine.enum(UNIT_STATUSES).optional(),
  personName: text().nullable().optional(),
  notes: text(1000).nullable().optional(),
})

export const unitNoteValidator = vine.create({
  notes: text(2000).minLength(1),
  personName: text().nullable().optional(),
})

export const customerValidator = vine.create({
  name: text().minLength(1),
  contactName: text().nullable().optional(),
  email: vine.string().trim().email().maxLength(254).nullable().optional(),
  phone: text(50).nullable().optional(),
  address: text(1000).nullable().optional(),
  notes: text(2000).nullable().optional(),
})

export const machineFields = {
  name: text().minLength(1),
  model: text().nullable().optional(),
  serialNumber: text().nullable().optional(),
  location: text().nullable().optional(),
  notes: text(2000).nullable().optional(),
  // Asset register details
  manufacturer: text().nullable().optional(),
  assetTag: text(100).nullable().optional(),
  installDate: vine
    .date({ formats: ['YYYY-MM-DD'] })
    .nullable()
    .optional(),
  warrantyExpires: vine
    .date({ formats: ['YYYY-MM-DD'] })
    .nullable()
    .optional(),
  status: vine.enum(MACHINE_STATUSES).optional(),
}

export const machineValidator = vine.create(machineFields)

export const listValidator = vine.create({
  page: vine.number().withoutDecimals().min(1).optional(),
  perPage: vine.number().withoutDecimals().min(1).max(200).optional(),
  q: vine.string().trim().maxLength(200).optional(),
  /** Exact person name (from the user drop-down). */
  person: vine.string().trim().maxLength(200).optional(),
  status: vine.enum(UNIT_STATUSES).optional(),
  customerId: vine.number().withoutDecimals().positive().optional(),
  productId: vine.number().withoutDecimals().positive().optional(),
  lowStock: vine.boolean().optional(),
  /** Exact category name (from the category drop-down). */
  category: vine.string().trim().maxLength(100).optional(),
})
