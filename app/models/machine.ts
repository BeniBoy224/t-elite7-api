import { MachineSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import type { DateTime } from 'luxon'
import Customer from '#models/customer'
import Job from '#models/job'
import Unit from '#models/unit'
import MaintenancePlan from '#models/maintenance_plan'

/** A machine is a customer's asset: what we service, with its full history. */
export const MACHINE_STATUSES = ['active', 'out_of_service', 'retired'] as const
export type MachineStatus = (typeof MACHINE_STATUSES)[number]

const isoDate = { serialize: (value: DateTime | null) => value?.toISODate() ?? null }

export default class Machine extends MachineSchema {
  @column.date(isoDate)
  declare installDate: DateTime | null

  @column.date(isoDate)
  declare warrantyExpires: DateTime | null

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  @hasMany(() => Job)
  declare jobs: HasMany<typeof Job>

  @hasMany(() => Unit)
  declare units: HasMany<typeof Unit>

  @hasMany(() => MaintenancePlan)
  declare plans: HasMany<typeof MaintenancePlan>
}
