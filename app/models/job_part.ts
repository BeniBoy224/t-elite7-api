import { JobPartSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export default class JobPart extends JobPartSchema {
  @belongsTo(() => User, { foreignKey: 'addedBy' })
  declare adder: BelongsTo<typeof User>
}
