import { CustomerSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Machine from '#models/machine'
import Unit from '#models/unit'

export default class Customer extends CustomerSchema {
  @hasMany(() => Machine)
  declare machines: HasMany<typeof Machine>

  @hasMany(() => Unit)
  declare units: HasMany<typeof Unit>
}
