import { MaintenancePlanSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import type { DateTime } from 'luxon'
import Machine from '#models/machine'
import Job from '#models/job'

export const INTERVAL_UNITS = ['day', 'week', 'month', 'year'] as const
export type IntervalUnit = (typeof INTERVAL_UNITS)[number]

/**
 * A planned preventive maintenance plan: a recurring visit to one machine.
 * The scheduler (app/services/maintenance_service.ts) makes the job for the
 * next visit `leadDays` before `nextDue`, then moves `nextDue` on by the
 * interval.
 */
export default class MaintenancePlan extends MaintenancePlanSchema {
  @column.date({ serialize: (value: DateTime | null) => value?.toISODate() ?? null })
  declare nextDue: DateTime

  @column({
    prepare: (value: number[] | null) => (value && value.length ? JSON.stringify(value) : null),
    consume: (value: string | null) => (value ? JSON.parse(value) : []),
  })
  declare defaultUserIds: any

  @belongsTo(() => Machine)
  declare machine: BelongsTo<typeof Machine>

  @hasMany(() => Job, { foreignKey: 'planId' })
  declare jobs: HasMany<typeof Job>

  /** The date after `from` by one interval of this plan. */
  step(from: DateTime): DateTime {
    const n = this.intervalValue
    switch (this.intervalUnit as IntervalUnit) {
      case 'day':
        return from.plus({ days: n })
      case 'week':
        return from.plus({ weeks: n })
      case 'year':
        return from.plus({ years: n })
      default:
        return from.plus({ months: n })
    }
  }
}
