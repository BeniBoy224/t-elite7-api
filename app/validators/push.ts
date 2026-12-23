import vine from '@vinejs/vine'

export const registerPushValidator = vine.create({
  /** From expo-notifications, e.g. "ExponentPushToken[xxxxxxxx]". */
  token: vine
    .string()
    .trim()
    .maxLength(200)
    .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/),
  platform: vine.enum(['ios', 'android'] as const),
})

export const pushSettingsValidator = vine.create({
  settings: vine.record(vine.boolean()),
})
