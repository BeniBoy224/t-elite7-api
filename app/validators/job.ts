import vine from '@vinejs/vine'
import { JOB_STATUSES, JOB_TYPES } from '#models/job'

const text = (max = 200) => vine.string().trim().maxLength(max)
const id = () => vine.number().withoutDecimals().positive()

const jobFields = {
  title: text().minLength(1),
  jobType: vine.enum(JOB_TYPES),
  customerId: id(),
  machineId: id().nullable().optional(),
  description: text(5000).nullable().optional(),
  scheduledFor: vine
    .date({ formats: ['YYYY-MM-DD'] })
    .nullable()
    .optional(),
  /** The people on the job (user ids). */
  userIds: vine.array(id()).maxLength(50).optional(),
}

export const createJobValidator = vine.create(jobFields)

export const updateJobValidator = vine.create({
  title: jobFields.title.optional(),
  jobType: vine.enum(JOB_TYPES).optional(),
  customerId: id().optional(),
  machineId: jobFields.machineId,
  description: jobFields.description,
  scheduledFor: jobFields.scheduledFor,
  userIds: jobFields.userIds,
  // "completed" is only reached through POST /jobs/:id/complete.
  status: vine.enum(['open', 'in_progress'] as const).optional(),
})

export const jobListValidator = vine.create({
  page: vine.number().withoutDecimals().min(1).optional(),
  perPage: vine.number().withoutDecimals().min(1).max(200).optional(),
  q: vine.string().trim().maxLength(200).optional(),
  status: vine.enum([...JOB_STATUSES, 'active'] as const).optional(),
  jobType: vine.enum(JOB_TYPES).optional(),
  customerId: id().optional(),
  machineId: id().optional(),
  /** Only jobs made by this maintenance plan. */
  planId: id().optional(),
  /** Only jobs this user is on. */
  userId: id().optional(),
})

export const jobPartValidator = vine.create({
  productId: id().optional(),
  barcode: vine
    .string()
    .trim()
    .minLength(1)
    .maxLength(128)
    .regex(/^[\x20-\x7E]+$/)
    .optional(),
  serialNumber: text().optional(),
  quantity: vine.number().withoutDecimals().min(1).max(100_000).optional(),
  /**
   * Whose checked-out stock the part comes from. Defaults to the signed-in
   * user. If they have not checked enough out, the rest is checked out to
   * them from the shelf.
   */
  personName: text().minLength(1).optional(),
  /** Warranty in months once fitted. Defaults to the product's warranty. */
  warrantyMonths: vine.number().withoutDecimals().min(0).max(600).nullable().optional(),
})

export const jobPartUpdateValidator = vine.create({
  warrantyMonths: vine.number().withoutDecimals().min(0).max(600).nullable(),
})

export const jobSheetValidator = vine.create({
  answers: vine.record(vine.any()),
  /** PNG of the drawn signature (base64 or data URL). Leave out to keep the current one. */
  signature: vine.string().maxLength(800_000).optional(),
  clearSignature: vine.boolean().optional(),
  signedByName: text().nullable().optional(),
  /** true = the sheet is finished (all required answers and a signature). */
  complete: vine.boolean().optional(),
})
