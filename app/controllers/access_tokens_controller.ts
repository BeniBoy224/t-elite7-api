import User, { MOBILE_SESSION_DAYS } from '#models/user'
import db from '@adonisjs/lucid/services/db'
import { changePasswordValidator, deleteAccountValidator, loginValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import limiter from '@adonisjs/limiter/services/main'
import { DateTime } from 'luxon'
import { audit } from '#services/audit_service'
import hash from '@adonisjs/core/services/hash'
import { allFeatures } from '#services/feature_service'
import { accessFor, ensureSomeoneHasFullAccess } from '#services/permission_service'
import { forgetDevices } from '#controllers/device_logins_controller'

/**
 * Failed logins are counted per email + IP. After 5 failures in 15 minutes
 * that pair is locked out for 15 minutes.
 */
const loginLimiter = () =>
  limiter.use({ requests: 5, duration: '15 mins', blockDuration: '15 mins' })

/**
 * The signed-in user, with what they can do. The apps use `permissions` to
 * hide screens and buttons the user can't use (the API checks them anyway).
 */
export async function publicUser(user: User) {
  const access = await accessFor(user.id)
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    isActive: user.isActive,
    initials: user.initials,
    lastLoginAt: user.lastLoginAt,
    /** 'person', or 'shared_pc' for an account that only sets up shared PCs. */
    accountType: user.accountType,
    /** Has a 4-digit PIN for signing in on shared PCs. */
    hasPin: !!user.pinHash,
    groups: access.groups,
    fullAccess: access.fullAccess,
    permissions: access.permissions,
    /** Parts of the apps that are switched on or off for everyone. */
    features: allFeatures(),
  }
}

export default class AccessTokensController {
  async store(ctx: HttpContext) {
    const { request, response } = ctx
    const { email, password, client } = await request.validateUsing(loginValidator)
    const key = `login_${email}_${request.ip()}`
    const throttle = loginLimiter()

    let user: User
    try {
      const [error, found] = await throttle.penalize(key, async () => {
        const candidate = await User.verifyCredentials(email, password)
        if (!candidate.isActive) {
          // Same message as a wrong password, so we don't reveal which accounts exist.
          throw new Error('inactive')
        }
        return candidate
      })

      if (error) {
        await audit(ctx, 'auth.login_locked', undefined, { email })
        return response.tooManyRequests({
          errors: [
            {
              message: `Too many failed logins. Try again in ${error.response.availableIn} seconds`,
            },
          ],
        })
      }
      user = found
    } catch {
      await audit(ctx, 'auth.login_failed', undefined, { email })
      return response.badRequest({ errors: [{ message: 'Invalid email or password' }] })
    }

    user.lastLoginAt = DateTime.utc()
    await user.save()
    // A Shared PC account only gets a short session for setting up a PC.
    const sharedPc = user.accountType === 'shared_pc'
    const token = await User.accessTokens.create(user, sharedPc ? ['shared_pc'] : ['*'], {
      name: request.header('user-agent')?.slice(0, 200),
      // Phone sessions slide: 3 weeks now, renewed on every unlock (see refresh).
      ...(sharedPc
        ? { expiresIn: '15 minutes' }
        : client === 'mobile'
          ? { expiresIn: `${MOBILE_SESSION_DAYS} days` }
          : {}),
    })
    await audit({ auth: { user }, request }, 'auth.login', { type: 'user', id: user.id })

    return {
      data: {
        user: await publicUser(user),
        token: token.value!.release(),
        expiresAt: token.expiresAt,
      },
    }
  }

  /**
   * Called by the phone app after a successful PIN or Face ID unlock: pushes
   * the current token's expiry back to 3 weeks from now. An expired token
   * never gets here (the auth middleware rejects it), so the person has to
   * sign in with their password again.
   */
  async refresh(ctx: HttpContext) {
    const user = ctx.auth.getUserOrFail()
    const tokenId = user.currentAccessToken?.identifier
    const now = DateTime.utc()
    const expiresAt = now.plus({ days: MOBILE_SESSION_DAYS })
    if (tokenId !== undefined) {
      await db
        .from('auth_access_tokens')
        .where('id', Number(tokenId))
        .update({ expires_at: expiresAt.toJSDate(), updated_at: now.toJSDate() })
    }
    user.lastLoginAt = now
    await user.save()
    await audit(ctx, 'auth.unlock', { type: 'user', id: user.id })
    return { data: { user: await publicUser(user), expiresAt: expiresAt.toISO() } }
  }

  async show({ auth }: HttpContext) {
    return { data: await publicUser(auth.getUserOrFail()) }
  }

  async destroy(ctx: HttpContext) {
    const user = ctx.auth.getUserOrFail()
    if (user.currentAccessToken) {
      await User.accessTokens.delete(user, user.currentAccessToken.identifier)
    }
    await audit(ctx, 'auth.logout', { type: 'user', id: user.id })
    return { message: 'Logged out successfully' }
  }

  /**
   * Changes the signed in user's password and signs out every other session.
   */
  async changePassword(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(changePasswordValidator)

    if (!(await hash.verify(user.password, payload.currentPassword))) {
      return response.badRequest({ errors: [{ message: 'Current password is incorrect' }] })
    }

    user.password = payload.newPassword
    await user.save()

    const tokens = await User.accessTokens.all(user)
    for (const token of tokens) {
      if (String(token.identifier) !== String(user.currentAccessToken?.identifier)) {
        await User.accessTokens.delete(user, token.identifier)
      }
    }
    // Other laptops stop keeping them signed in (this one carries on).
    await forgetDevices(user.id, payload.deviceId)
    await audit(ctx, 'auth.password_changed', { type: 'user', id: user.id })
    return { message: 'Password changed' }
  }

  /**
   * Deletes the signed in user's own account, after checking their password.
   * Their sessions, PIN, groups and remembered laptops go with it. Past work
   * records keep the person's name, as when an administrator deletes a user.
   * The last person with full access is refused.
   */
  async deleteAccount(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const { password } = await request.validateUsing(deleteAccountValidator)
    const user = auth.getUserOrFail()

    // Wrong passwords are limited, so an unlocked phone can't be used to guess.
    const [error, correct] = await loginLimiter()
      .penalize(`delete_account_${user.id}`, async () => {
        if (!(await hash.verify(user.password, password))) throw new Error('wrong password')
        return true
      })
      .catch((e): [null, false] => {
        if (e instanceof Error && e.message === 'wrong password') return [null, false]
        throw e
      })
    if (error) {
      return response.tooManyRequests({
        errors: [
          {
            message: `Too many wrong passwords. Try again in ${error.response.availableIn} seconds`,
          },
        ],
      })
    }
    if (!correct) {
      return response.badRequest({ errors: [{ message: 'Password is incorrect' }] })
    }

    await db.transaction(async (trx) => {
      await trx.from('users').where('id', user.id).delete()
      await ensureSomeoneHasFullAccess(trx)
    })
    // Recorded without a user, because the account no longer exists.
    await audit(
      { auth: { user: null }, request },
      'user.deleted_own_account',
      { type: 'user', id: user.id },
      { email: user.email }
    )
    return response.noContent()
  }
}
