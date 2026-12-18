import vine from '@vinejs/vine'
import { USER_ROLES } from '#models/user'

const email = () => vine.string().trim().toLowerCase().email().maxLength(254)

/**
 * Password policy: 12 to 128 characters, with at least one letter and one
 * number. Long passphrases are encouraged over complex short ones.
 */
export const password = () =>
  vine
    .string()
    .minLength(12)
    .maxLength(128)
    .regex(/[A-Za-z]/)
    .regex(/[0-9]/)

export const loginValidator = vine.create({
  email: email(),
  password: vine.string().maxLength(128),
  /** The phone app sends 'mobile' to get a 3-week sliding session. */
  client: vine.enum(['mobile', 'desktop'] as const).optional(),
})

export const createUserValidator = vine.create({
  fullName: vine.string().trim().maxLength(200).nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  role: vine.enum(USER_ROLES),
})

export const updateUserValidator = vine.create({
  fullName: vine.string().trim().maxLength(200).nullable().optional(),
  role: vine.enum(USER_ROLES).optional(),
  isActive: vine.boolean().optional(),
  password: password().optional(),
})

export const changePasswordValidator = vine.create({
  currentPassword: vine.string().maxLength(128),
  newPassword: password().confirmed({ confirmationField: 'newPasswordConfirmation' }),
})
