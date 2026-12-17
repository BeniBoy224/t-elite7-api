import { UnitSchema } from '#database/schema'
import { belongsTo, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Product from '#models/product'
import Customer from '#models/customer'
import Machine from '#models/machine'
import UnitEvent from '#models/unit_event'

/**
 * Statuses a serial-numbered unit can be in. "in_stock" units count towards
 * the product's quantity on the shelf.
 */
export const UNIT_STATUSES = [
  'in_stock',
  'checked_out',
  'at_customer',
  'broken',
  'in_repair',
  'fixed',
  'returned',
  'scrapped',
] as const
export type UnitStatus = (typeof UNIT_STATUSES)[number]

export default class Unit extends UnitSchema {
  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @belongsTo(() => Machine)
  declare machine: BelongsTo<typeof Machine>

  @hasMany(() => UnitEvent)
  declare events: HasMany<typeof UnitEvent>
}
