import { JobSchema } from '#database/schema'
import { belongsTo, column, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Customer from '#models/customer'
import Machine from '#models/machine'
import User from '#models/user'
import JobPart from '#models/job_part'
import MaintenancePlan from '#models/maintenance_plan'

/** "other" is for any other work; it has a big free-text Notes box in the apps. */
export const JOB_TYPES = ['service', 'fix', 'new_install', 'other'] as const
export type JobType = (typeof JOB_TYPES)[number]

export const JOB_STATUSES = ['open', 'in_progress', 'completed'] as const
export type JobStatus = (typeof JOB_STATUSES)[number]

export type SheetField = {
  key: string
  label: string
  kind: 'text' | 'long_text' | 'number' | 'yes_no' | 'choice'
  options?: string[]
  required?: boolean
}

/**
 * The questions on the service sheet. These are placeholders until the real
 * fields are supplied; answers are saved as JSON keyed by `key`, so fields can
 * be changed here without a database change (and both apps read them from
 * GET /jobs/sheet-fields).
 */
export const SHEET_FIELDS: SheetField[] = [
  { key: 'work_carried_out', label: 'Work carried out', kind: 'long_text', required: true },
  {
    key: 'machine_condition',
    label: 'Machine condition',
    kind: 'choice',
    options: ['Good', 'Fair', 'Poor'],
    required: true,
  },
  { key: 'hours_on_site', label: 'Hours on site', kind: 'number', required: true },
  { key: 'tested_working', label: 'Tested and working', kind: 'yes_no', required: true },
  { key: 'further_work', label: 'Further work needed', kind: 'long_text' },
]

export default class Job extends JobSchema {
  @column({
    prepare: (value: Record<string, unknown> | null) => (value ? JSON.stringify(value) : null),
    consume: (value: string | null) => (value ? JSON.parse(value) : {}),
  })
  declare sheetAnswers: any

  /** Internal file path; clients fetch the signature through its route. */
  @column({ serializeAs: null })
  declare signaturePath: string | null

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>

  /** The first machine on the job (kept for planned maintenance and older clients). */
  @belongsTo(() => Machine)
  declare machine: BelongsTo<typeof Machine>

  /** Every machine on the job, in the order they were chosen. */
  @manyToMany(() => Machine, { pivotTable: 'job_machines', pivotColumns: ['position'] })
  declare machines: ManyToMany<typeof Machine>

  @manyToMany(() => User, { pivotTable: 'job_users' })
  declare people: ManyToMany<typeof User>

  @belongsTo(() => MaintenancePlan, { foreignKey: 'planId' })
  declare plan: BelongsTo<typeof MaintenancePlan>

  @hasMany(() => JobPart)
  declare parts: HasMany<typeof JobPart>

  @belongsTo(() => User, { foreignKey: 'completedBy' })
  declare completer: BelongsTo<typeof User>

  @belongsTo(() => User, { foreignKey: 'createdBy' })
  declare creator: BelongsTo<typeof User>

  get isCompleted() {
    return this.status === 'completed'
  }
}
