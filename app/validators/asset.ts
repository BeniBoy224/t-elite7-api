import vine from '@vinejs/vine'
import { JOB_TYPES } from '#models/job'
import { MACHINE_STATUSES } from '#models/machine'
import { INTERVAL_UNITS } from '#models/maintenance_plan'
import { machineFields } from '#validators/stock'

const id = () => vine.number().withoutDecimals().positive()
const text = (max = 200) => vine.string().trim().maxLength(max)
const date = () => vine.date({ formats: ['YYYY-MM-DD'] })

/** An asset (machine) created from the Assets screen: it needs its customer. */
export const createAssetValidator = vine.create({ ...machineFields, customerId: id() })

/** Editing an asset. Moving it to another customer is allowed. */
export const updateAssetValidator = vine.create({
  ...machineFields,
  name: machineFields.name.optional(),
  customerId: id().optional(),
})

export const assetListValidator = vine.create({
  page: vine.number().withoutDecimals().min(1).optional(),
  perPage: vine.number().withoutDecimals().min(1).max(500).optional(),
  q: text().optional(),
  customerId: id().optional(),
  status: vine.enum(MACHINE_STATUSES).optional(),
})

const planFields = {
  machineId: id(),
  title: text().minLength(1),
  jobType: vine.enum(JOB_TYPES).optional(),
  description: text(5000).nullable().optional(),
  intervalValue: vine.number().withoutDecimals().min(1).max(365),
  intervalUnit: vine.enum(INTERVAL_UNITS),
  /** Date of the first (or next) visit. */
  nextDue: date(),
  /** Make the job this many days before the visit (0-90). */
  leadDays: vine.number().withoutDecimals().min(0).max(90).optional(),
  /** People put on every job the plan makes. */
  userIds: vine.array(id()).maxLength(50).optional(),
  isActive: vine.boolean().optional(),
}

export const createPlanValidator = vine.create(planFields)

export const updatePlanValidator = vine.create({
  machineId: planFields.machineId.optional(),
  title: planFields.title.optional(),
  jobType: planFields.jobType,
  description: planFields.description,
  intervalValue: planFields.intervalValue.optional(),
  intervalUnit: vine.enum(INTERVAL_UNITS).optional(),
  nextDue: date().optional(),
  leadDays: planFields.leadDays,
  userIds: planFields.userIds,
  isActive: planFields.isActive,
})

export const planListValidator = vine.create({
  q: text().optional(),
  customerId: id().optional(),
  machineId: id().optional(),
  /** active (default), paused or all */
  show: vine.enum(['active', 'paused', 'all'] as const).optional(),
})

export const upcomingValidator = vine.create({
  days: vine.number().withoutDecimals().min(1).max(730).optional(),
})

export const reportRangeValidator = vine.create({
  from: date().optional(),
  to: date().optional(),
})
