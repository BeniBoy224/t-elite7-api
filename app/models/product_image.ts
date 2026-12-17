import { ProductImageSchema } from '#database/schema'
import { column } from '@adonisjs/lucid/orm'

export default class ProductImage extends ProductImageSchema {
  /** Internal file path; clients fetch pictures through the authenticated route. */
  @column({ serializeAs: null })
  declare path: string
}
