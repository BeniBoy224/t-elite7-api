import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import hash from '@adonisjs/core/services/hash'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { audit } from '#services/audit_service'
import { publicUser } from '#controllers/access_tokens_controller'
import { pinLoginValidator, rememberDeviceValidator, setPinValidator } from '#validators/user'

/** A PC forgets a person after this many days without a sign-in there. */
export const DEVICE_REMEMBER_DAYS = 21
/** Wrong PINs in a row before a PC forgets the person. */
export const MAX_WRONG_PINS = 5

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

function sameHash(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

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
 * Quick sign-in on the Windows app. A person signs in once on a PC with
 * their password; the PC then remembers them and next time they only pick
 * their name and type their 4-digit PIN.
 */
export default class DeviceLoginsController {
  /**
   * Sets the signed-in person's PIN. Changing a PIN that is already set
   * needs their password.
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
    await user.save()
    // A new PIN starts every PC's wrong-PIN count again.
    await db.from('device_logins').where('user_id', user.id).update({ failed_pins: 0 })
    await audit(ctx, changed ? 'auth.pin_changed' : 'auth.pin_set', { type: 'user', id: user.id })
    return { data: { hasPin: true } }
  }

  /**
   * Remembers the signed-in person on this PC. Sends back a secret the app
   * keeps; with it and the PIN the person can sign in here again for
   * 3 weeks after their last sign-in.
   */
  async remember(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const user = auth.getUserOrFail()
    const { deviceId, deviceName } = await request.validateUsing(rememberDeviceValidator)
    if (!user.pinHash) {
      return response.conflict({
        errors: [{ message: 'Set a PIN first', code: 'E_NO_PIN' }],
      })
    }
    const secret = randomBytes(32).toString('base64url')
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
   * Signs in with a remembered PC's secret and the person's PIN. Five wrong
   * PINs in a row and the PC forgets the person: they must use their
   * password again.
   */
  async pinLogin(ctx: HttpContext) {
    const { request, response } = ctx
    const payload = await request.validateUsing(pinLoginValidator)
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
      !user.pinHash ||
      !sameHash(row.secret_hash, sha256(payload.secret))
    ) {
      return forgotten('This PC does not remember you any more. Sign in with your password.')
    }
    if (row.expires_at <= new Date()) {
      await db.from('device_logins').where('id', row.id).delete()
      return forgotten('It has been 3 weeks since you signed in here. Sign in with your password.')
    }

    const pinOk = /^\d{4}$/.test(payload.pin) && (await hash.verify(user.pinHash, payload.pin))
    if (!pinOk) {
      const [updated] = await db
        .from('device_logins')
        .where('id', row.id)
        .increment('failed_pins', 1)
        .returning('failed_pins')
      const failed = Number(updated?.failed_pins ?? updated ?? MAX_WRONG_PINS)
      const left = MAX_WRONG_PINS - failed
      if (left <= 0) {
        await db.from('device_logins').where('id', row.id).delete()
        await audit({ auth: { user }, request }, 'auth.pin_locked', { type: 'user', id: user.id })
        return forgotten('Too many wrong PINs. Sign in with your password.')
      }
      await audit({ auth: { user }, request }, 'auth.pin_failed', { type: 'user', id: user.id })
      return response.badRequest({
        errors: [
          {
            message: `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.`,
            code: 'E_WRONG_PIN',
          },
        ],
        triesLeft: left,
      })
    }

    const now = DateTime.utc()
    const expiresAt = now.plus({ days: DEVICE_REMEMBER_DAYS })
    await db.from('device_logins').where('id', row.id).update({
      failed_pins: 0,
      last_used_at: now.toJSDate(),
      expires_at: expiresAt.toJSDate(),
      updated_at: now.toJSDate(),
    })
    user.lastLoginAt = now
    await user.save()
    const token = await User.accessTokens.create(user, ['*'], {
      name: request.header('user-agent')?.slice(0, 200),
    })
    await audit({ auth: { user }, request }, 'auth.pin_login', { type: 'user', id: user.id })
    return {
      data: {
        user: await publicUser(user),
        token: token.value!.release(),
        expiresAt: token.expiresAt,
        rememberedUntil: expiresAt.toISO(),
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
