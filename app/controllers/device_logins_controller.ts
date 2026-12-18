import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import hash from '@adonisjs/core/services/hash'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import { audit } from '#services/audit_service'
import { publicUser } from '#controllers/access_tokens_controller'
import { rememberDeviceValidator, resumeValidator, setPinValidator } from '#validators/user'
import { newSecret, sameHash, sha256 } from '#services/secret_service'

/** A laptop keeps someone signed in until they don't open the app for this many days. */
export const DEVICE_REMEMBER_DAYS = 90

interface DeviceRow {
  id: number
  user_id: number
  device_id: string
  device_name: string | null
  secret_hash: string
  failed_pins: number
  last_used_at: Date | null
  expires_at: Date
  created_at: Date
}

const toJson = (row: DeviceRow) => ({
  id: row.id,
  deviceId: row.device_id,
  deviceName: row.device_name,
  lastUsedAt: row.last_used_at,
  expiresAt: row.expires_at,
  createdAt: row.created_at,
})

/** PCs that remember this person and have not run out yet. */
function devicesOf(userId: number) {
  return db
    .from('device_logins')
    .where('user_id', userId)
    .where('expires_at', '>', new Date())
    .orderBy('last_used_at', 'desc') as Promise<DeviceRow[]>
}

/**
 * Forgets every PC that remembers this person, except `keepDeviceId`.
 * Used when a password is changed or reset and when an account is
 * deactivated.
 */
export async function forgetDevices(userId: number, keepDeviceId?: string | null) {
  const query = db.from('device_logins').where('user_id', userId)
  if (keepDeviceId) query.whereNot('device_id', keepDeviceId)
  await query.delete()
}

/**
 * The Windows app on a personal laptop: after one password sign-in with
 * "Keep me signed in", the app opens straight in (no PIN). Also the PIN
 * people use on shared PCs (see shared_pcs_controller).
 */
export default class DeviceLoginsController {
  /**
   * Sets the signed-in person's PIN for shared PCs. Changing a PIN that is
   * already set needs their password.
   */
  async setPin(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(setPinValidator)
    if (user.pinHash) {
      if (!payload.password || !(await hash.verify(user.password, payload.password))) {
        return response.badRequest({
          errors: [{ message: 'Your password is not right', code: 'E_WRONG_PASSWORD' }],
        })
      }
    }
    const changed = !!user.pinHash
    user.pinHash = await hash.make(payload.pin)
    user.failedPins = 0
    await user.save()
    await audit(ctx, changed ? 'auth.pin_changed' : 'auth.pin_set', { type: 'user', id: user.id })
    return { data: { hasPin: true } }
  }

  /**
   * Keeps the signed-in person signed in on this laptop. Sends back a secret
   * the app keeps; with it the app opens signed in for 90 days after it was
   * last used.
   */
  async remember(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const user = auth.getUserOrFail()
    const { deviceId, deviceName } = await request.validateUsing(rememberDeviceValidator)
    if (user.accountType !== 'person') {
      return response.forbidden({ errors: [{ message: 'Only people can stay signed in' }] })
    }
    const secret = newSecret()
    const now = DateTime.utc()
    const expiresAt = now.plus({ days: DEVICE_REMEMBER_DAYS })
    const values = {
      device_name: deviceName ?? null,
      secret_hash: sha256(secret),
      failed_pins: 0,
      last_used_at: now.toJSDate(),
      expires_at: expiresAt.toJSDate(),
      updated_at: now.toJSDate(),
    }
    await db
      .table('device_logins')
      .insert({ user_id: user.id, device_id: deviceId, created_at: now.toJSDate(), ...values })
      .onConflict(['user_id', 'device_id'])
      .merge(values)
    await audit(ctx, 'auth.device_remembered', { type: 'user', id: user.id }, { deviceName })
    return { data: { secret, expiresAt: expiresAt.toISO() } }
  }

  /**
   * Opens the app on a personal laptop that keeps the person signed in: the
   * laptop's secret gives a fresh session, and keeps it remembered for
   * another 90 days.
   */
  async resume(ctx: HttpContext) {
    const { request, response } = ctx
    const payload = await request.validateUsing(resumeValidator)
    const forgotten = (message: string) =>
      response.forbidden({ errors: [{ message, code: 'E_DEVICE_FORGOTTEN' }] })

    const row: DeviceRow | null = await db
      .from('device_logins')
      .where('user_id', payload.userId)
      .where('device_id', payload.deviceId)
      .first()
    const user = row ? await User.find(row.user_id) : null
    if (
      !row ||
      !user ||
      !user.isActive ||
      user.accountType !== 'person' ||
      !sameHash(row.secret_hash, sha256(payload.secret))
    ) {
      return forgotten('Please sign in again.')
    }
    if (row.expires_at <= new Date()) {
      await db.from('device_logins').where('id', row.id).delete()
      return forgotten('It has been a while since you used T-Elite7 here. Please sign in again.')
    }

    const now = DateTime.utc()
    const expiresAt = now.plus({ days: DEVICE_REMEMBER_DAYS })
    await db.from('device_logins').where('id', row.id).update({
      last_used_at: now.toJSDate(),
      expires_at: expiresAt.toJSDate(),
      updated_at: now.toJSDate(),
    })
    user.lastLoginAt = now
    await user.save()
    const token = await User.accessTokens.create(user, ['*'], {
      name: request.header('user-agent')?.slice(0, 200),
    })
    await audit({ auth: { user }, request }, 'auth.resume', { type: 'user', id: user.id })
    return {
      data: {
        user: await publicUser(user),
        token: token.value!.release(),
        expiresAt: token.expiresAt,
      },
    }
  }

  /** PCs that remember the signed-in person. */
  async mine({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    const devices = await devicesOf(user.id)
    return { data: { hasPin: !!user.pinHash, devices: devices.map(toJson) } }
  }

  /** Makes one PC forget the signed-in person. */
  async forgetMine(ctx: HttpContext) {
    const user = ctx.auth.getUserOrFail()
    await db.from('device_logins').where('user_id', user.id).where('id', ctx.params.id).delete()
    await audit(ctx, 'auth.device_forgotten', { type: 'user', id: user.id })
    return ctx.response.noContent()
  }

  /** PCs that remember a user (Users screen). */
  async ofUser({ params }: HttpContext) {
    const user = await User.findOrFail(params.id)
    const devices = await devicesOf(user.id)
    return { data: { hasPin: !!user.pinHash, devices: devices.map(toJson) } }
  }

  /** Makes a PC forget a user, or every PC when no device is given (Users screen). */
  async forgetForUser(ctx: HttpContext) {
    const user = await User.findOrFail(ctx.params.id)
    const query = db.from('device_logins').where('user_id', user.id)
    if (ctx.params.deviceLoginId) query.where('id', ctx.params.deviceLoginId)
    await query.delete()
    await audit(
      ctx,
      'user.devices_forgotten',
      { type: 'user', id: user.id },
      {
        deviceLoginId: ctx.params.deviceLoginId ?? 'all',
      }
    )
    return ctx.response.noContent()
  }
}
