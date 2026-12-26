import vine from '@vinejs/vine'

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
  /** 'shared_pc' makes an account that can only set up shared PCs. */
  accountType: vine.enum(['person', 'shared_pc'] as const).optional(),
  /** Groups to put the new user in (needs the users.permissions permission). */
  groupIds: vine.array(vine.number().withoutDecimals().positive()).maxLength(50).optional(),
})

export const updateUserValidator = vine.create({
  fullName: vine.string().trim().maxLength(200).nullable().optional(),
  isActive: vine.boolean().optional(),
  password: password().optional(),
})

export const changePasswordValidator = vine.create({
  currentPassword: vine.string().maxLength(128),
  newPassword: password().confirmed({ confirmationField: 'newPasswordConfirmation' }),
  /** This PC, so it keeps remembering the person (every other PC forgets them). */
  deviceId: vine.string().maxLength(64).optional(),
})

/** Deleting your own account asks for your password again. */
export const deleteAccountValidator = vine.create({
  password: vine.string().maxLength(128),
})

/** A permission name such as "stock.edit" (checked against the list in the controller). */
const permissionName = () =>
  vine
    .string()
    .trim()
    .maxLength(64)
    .regex(/^[a-z]+\.[a-z]+$/)

export const setUserPermissionsValidator = vine.create({
  groupIds: vine.array(vine.number().withoutDecimals().positive()).maxLength(50),
  /** Individual settings: permission -> true (allow) / false (deny). Leave out to inherit. */
  overrides: vine.record(vine.boolean()).optional(),
})

export const groupValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(100),
  description: vine.string().trim().maxLength(500).nullable().optional(),
  allAccess: vine.boolean().optional(),
  permissions: vine.array(permissionName()).maxLength(200),
  /** Optional: replace the group's members with these users. */
  userIds: vine.array(vine.number().withoutDecimals().positive()).maxLength(1000).optional(),
})

/** A 4-digit PIN for quick sign-in on a PC. */
const pin = () => vine.string().regex(/^\d{4}$/)
/** The random id a PC's app makes for itself. */
const deviceId = () => vine.string().regex(/^[A-Za-z0-9_-]{16,64}$/)

export const setPinValidator = vine.create({
  pin: pin(),
  /** Needed to change a PIN that is already set. */
  password: vine.string().maxLength(128).optional(),
})

export const rememberDeviceValidator = vine.create({
  deviceId: deviceId(),
  deviceName: vine.string().trim().maxLength(200).nullable().optional(),
})

export const resumeValidator = vine.create({
  userId: vine.number().withoutDecimals().positive(),
  deviceId: deviceId(),
  secret: vine.string().maxLength(200),
})

/** A shared PC proves itself with the secret it got when it was set up. */
const sharedSecret = () => vine.string().minLength(20).maxLength(200)

export const registerSharedPcValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(200),
})

export const sharedPcValidator = vine.create({
  secret: sharedSecret(),
})

export const sharedPinSignInValidator = vine.create({
  secret: sharedSecret(),
  userId: vine.number().withoutDecimals().positive(),
  pin: vine.string().maxLength(20),
})

export const sharedSetPinValidator = vine.create({
  secret: sharedSecret(),
  userId: vine.number().withoutDecimals().positive(),
  password: vine.string().maxLength(128),
  pin: pin(),
})
