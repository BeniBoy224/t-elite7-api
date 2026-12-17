import { MachineSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'

export default class Machine extends MachineSchema {
  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>
}
