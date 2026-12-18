import { ProductSchema } from '#database/schema'
import { column, computed, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Unit from '#models/unit'
import StockMovement from '#models/stock_movement'
import ProductImage from '#models/product_image'

export default class Product extends ProductSchema {
  /**
   * Path of the first ("cover") picture. The on-disk path is an internal
   * detail; clients fetch pictures through the authenticated routes instead.
   * All pictures are in `product_images`.
   */
  @column({ serializeAs: null })
  declare imagePath: string | null

  /** Prices are stored in minor units (pence) and sent to clients as decimals. */
  @column({ serialize: (value: number) => value / 100 })
  declare costPrice: number

  @column({ serialize: (value: number) => value / 100 })
  declare customerPrice: number

  @hasMany(() => Unit)
  declare units: HasMany<typeof Unit>

  @hasMany(() => StockMovement)
  declare movements: HasMany<typeof StockMovement>

  @hasMany(() => ProductImage)
  declare images: HasMany<typeof ProductImage>

  @computed()
  get hasImage() {
    return !!this.imagePath
  }

  @computed()
  get isLowStock() {
    return this.totalQuantity <= this.reorderLevel
  }

  /**
   * Everything we still own: on the shelf plus items checked out to people
   * that have not been used on a completed job yet. Low stock goes by this.
   */
  @computed()
  get totalQuantity() {
    return this.quantity + this.checkedOutQuantity
  }
}
