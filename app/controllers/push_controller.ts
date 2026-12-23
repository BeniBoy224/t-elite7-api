import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import { PUSH_KINDS, pushSettings, sendToDevices } from '#services/push_service'
import { requestAccess } from '#services/permission_service'
import { pushSettingsValidator, registerPushValidator } from '#validators/push'

/** The access token this request was made with; a phone is tied to it. */
const sessionId = (ctx: HttpContext) =>
  Number(ctx.auth.getUserOrFail().currentAccessToken!.identifier)

/** The kinds this person can get, and whether each is on. */
async function present(ctx: HttpContext) {
  const { permissions } = await requestAccess(ctx)
  const on = await pushSettings(ctx.auth.getUserOrFail().id)
  return PUSH_KINDS.filter((k) => permissions.includes(k.permission)).map((k) => ({
    key: k.key,
    label: k.label,
    description: k.description,
    on: on[k.key],
  }))
}

/** Push notifications for the signed-in person's phone. */
export default class PushController {
  /** Turns notifications on for this phone, until it signs out. */
  async register(ctx: HttpContext) {
    const { token, platform } = await ctx.request.validateUsing(registerPushValidator)
    const now = new Date()
    const values = {
      user_id: ctx.auth.getUserOrFail().id,
      access_token_id: sessionId(ctx),
      platform,
      updated_at: now,
    }
    await db.transaction(async (trx) => {
      // The phone's token can change; the old one is replaced, not added to.
      await trx
        .from('push_devices')
        .where('access_token_id', values.access_token_id)
        .whereNot('token', token)
        .delete()
      await trx
        .table('push_devices')
        .insert({ ...values, token, created_at: now })
        .onConflict('token')
        .merge(values)
    })
    return { data: { registered: true } }
  }

  /** Turns notifications off for this phone. */
  async unregister(ctx: HttpContext) {
    await db.from('push_devices').where('access_token_id', sessionId(ctx)).delete()
    return ctx.response.noContent()
  }

  async settings(ctx: HttpContext) {
    return { data: await present(ctx) }
  }

  /** Turns kinds on or off, on all of the person's phones. Others stay as they are. */
  async saveSettings(ctx: HttpContext) {
    const { settings } = await ctx.request.validateUsing(pushSettingsValidator)
    const user = ctx.auth.getUserOrFail()
    const merged = await pushSettings(user.id)
    for (const kind of PUSH_KINDS) {
      if (settings[kind.key] !== undefined) merged[kind.key] = settings[kind.key]
    }
    const values = { settings: JSON.stringify(merged), updated_at: new Date() }
    await db
      .table('push_settings')
      .insert({ user_id: user.id, ...values })
      .onConflict('user_id')
      .merge(values)
    return { data: await present(ctx) }
  }

  /** Sends a test notification to this phone. */
  async test(ctx: HttpContext) {
    const devices = await db.from('push_devices').where('access_token_id', sessionId(ctx))
    if (!devices.length) {
      return ctx.response.unprocessableEntity({
        errors: [{ message: 'Turn on notifications on this phone first' }],
      })
    }
    let problem: string | undefined
    try {
      const [result] = await sendToDevices(devices, {
        title: 'T-Elite7',
        body: 'Notifications are working on this phone.',
        url: '/account',
      })
      if (result?.status !== 'ok') problem = result?.message ?? 'no answer'
    } catch (error) {
      ctx.logger.error({ err: error }, 'push: the test notification failed')
      problem = 'the notification service could not be reached'
    }
    if (problem) {
      return ctx.response.badGateway({
        errors: [{ message: `The test notification was not sent: ${problem}` }],
      })
    }
    return { data: { sent: true } }
  }
}
