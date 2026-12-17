import User from '#models/user'
import { loginValidator, changePasswordValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import limiter from '@adonisjs/limiter/services/main'
import { DateTime } from 'luxon'
import { audit } from '#services/audit_service'
import hash from '@adonisjs/core/services/hash'

/**
 * Failed logins are counted per email + IP. After 5 failures in 15 minutes
 * that pair is locked out for 15 minutes.
 */
const loginLimiter = () =>
  limiter.use({ requests: 5, duration: '15 mins', blockDuration: '15 mins' })

function publicUser(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    initials: user.initials,
    lastLoginAt: user.lastLoginAt,
  }
}

export default class AccessTokensController {
  async store(ctx: HttpContext) {
    const { request, response } = ctx
    const { email, password } = await request.validateUsing(loginValidator)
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
    const token = await User.accessTokens.create(user, ['*'], {
      name: request.header('user-agent')?.slice(0, 200),
    })
    await audit({ auth: { user }, request }, 'auth.login', { type: 'user', id: user.id })

    return {
      data: {
        user: publicUser(user),
        token: token.value!.release(),
        expiresAt: token.expiresAt,
      },
    }
  }

  async show({ auth }: HttpContext) {
    return { data: publicUser(auth.getUserOrFail()) }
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
    await audit(ctx, 'auth.password_changed', { type: 'user', id: user.id })
    return { message: 'Password changed' }
  }
}
