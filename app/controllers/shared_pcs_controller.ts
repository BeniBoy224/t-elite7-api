import User from '#models/user'
import db from '@adonisjs/lucid/services/db'
import hash from '@adonisjs/core/services/hash'
import type { HttpContext } from '@adonisjs/core/http'
import limiter from '@adonisjs/limiter/services/main'
import { DateTime } from 'luxon'
import { audit } from '#services/audit_service'
import { newSecret, sameHash, sha256 } from '#services/secret_service'
import { publicUser } from '#controllers/access_tokens_controller'
import {
  registerSharedPcValidator,
  sharedPcValidator,
  sharedPinSignInValidator,
  sharedSetPinValidator,
} from '#validators/user'

/** Wrong PINs in a row (on any shared PC) before a person's PIN is turned off. */
export const MAX_WRONG_PINS = 5

interface SharedPcRow {
  id: number
  name: string
  secret_hash: string
  set_up_by: number | null
  last_used_at: Date | null
  created_at: Date
}

async function findPc(secret: string): Promise<SharedPcRow | null> {
  const row = await db.from('shared_pcs').where('secret_hash', sha256(secret)).first()
  return row && sameHash(row.secret_hash, sha256(secret)) ? row : null
}

const notShared = (ctx: HttpContext) =>
  ctx.response.forbidden({
    errors: [
      {
        message: 'This PC is no longer set up as a shared PC. Ask an admin to set it up again.',
        code: 'E_NOT_SHARED_PC',
      },
    ],
  })

/** Someone who can sign in on a shared PC (a normal, active person). */
async function personOnPc(userId: number) {
  const user = await User.find(userId)
  return user && user.isActive && user.accountType === 'person' ? user : null
}

async function signedIn(ctx: HttpContext, pc: SharedPcRow, user: User, action: string) {
  const now = DateTime.utc()
  await db.from('shared_pcs').where('id', pc.id).update({ last_used_at: now.toJSDate() })
  user.lastLoginAt = now
  user.failedPins = 0
  await user.save()
  const token = await User.accessTokens.create(user, ['*'], {
    name: `Shared PC: ${pc.name}`.slice(0, 200),
  })
  await audit(
    { auth: { user }, request: ctx.request },
    action,
    { type: 'user', id: user.id },
    {
      sharedPc: pc.name,
    }
  )
  return {
    data: {
      user: await publicUser(user),
      token: token.value!.release(),
      expiresAt: token.expiresAt,
    },
  }
}

/**
 * Shared PCs: a PC set up once with a "Shared PC" account lists everyone,
 * and each person signs in by tapping their name and typing their PIN.
 */
export default class SharedPcsController {
  /**
   * Sets up this PC as a shared PC. Only a Shared PC account can do this
   * (it signs in, calls this, and signs out). Sends back the PC's secret.
   */
  async register(ctx: HttpContext) {
    const { request, response, auth } = ctx
    const account = auth.getUserOrFail()
    if (account.accountType !== 'shared_pc') {
      return response.forbidden({
        errors: [{ message: 'Sign in with a Shared PC account to set up a shared PC' }],
      })
    }
    const { name } = await request.validateUsing(registerSharedPcValidator)
    const secret = newSecret()
    const now = new Date()
    const [row] = await db
      .table('shared_pcs')
      .insert({
        name,
        secret_hash: sha256(secret),
        set_up_by: account.id,
        created_at: now,
        updated_at: now,
      })
      .returning('id')
    await audit(
      ctx,
      'shared_pc.set_up',
      { type: 'shared_pc', id: Number(row?.id ?? row) },
      { name }
    )
    return { data: { secret, name } }
  }

  /** Stops a PC being a shared PC (from the PC itself). */
  async unregister(ctx: HttpContext) {
    const { secret } = await ctx.request.validateUsing(sharedPcValidator)
    const pc = await findPc(secret)
    if (pc) {
      await db.from('shared_pcs').where('id', pc.id).delete()
      await audit(ctx, 'shared_pc.removed', { type: 'shared_pc', id: pc.id }, { name: pc.name })
    }
    return ctx.response.noContent()
  }

  /** Everyone who can sign in on this shared PC, for the name tiles. */
  async people(ctx: HttpContext) {
    const { secret } = await ctx.request.validateUsing(sharedPcValidator)
    const pc = await findPc(secret)
    if (!pc) return notShared(ctx)
    const users = await User.query().where('is_active', true).where('account_type', 'person')
    const list = users
      .map((u) => ({ id: u.id, name: u.fullName?.trim() || u.email, hasPin: !!u.pinHash }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return { data: { pcName: pc.name, people: list } }
  }

  /**
   * Name + PIN sign-in. Five wrong PINs in a row turn the person's PIN off;
   * they set a new one with their password.
   */
  async signIn(ctx: HttpContext) {
    const { request, response } = ctx
    const payload = await request.validateUsing(sharedPinSignInValidator)
    const pc = await findPc(payload.secret)
    if (!pc) return notShared(ctx)
    const user = await personOnPc(payload.userId)
    if (!user) {
      return response.badRequest({ errors: [{ message: 'That person cannot sign in here' }] })
    }
    if (!user.pinHash) {
      return response.conflict({
        errors: [{ message: 'Set a PIN first (you need your password once)', code: 'E_NO_PIN' }],
      })
    }

    const ok = /^\d{4}$/.test(payload.pin) && (await hash.verify(user.pinHash, payload.pin))
    if (!ok) {
      user.failedPins = (user.failedPins ?? 0) + 1
      const left = MAX_WRONG_PINS - user.failedPins
      if (left <= 0) {
        user.pinHash = null
        user.failedPins = 0
        await user.save()
        await audit(
          { auth: { user }, request },
          'auth.pin_locked',
          { type: 'user', id: user.id },
          {
            sharedPc: pc.name,
          }
        )
        return response.conflict({
          errors: [
            {
              message:
                'Too many wrong PINs, so your PIN has been turned off. Set a new one with your password.',
              code: 'E_NO_PIN',
            },
          ],
        })
      }
      await user.save()
      await audit(
        { auth: { user }, request },
        'auth.pin_failed',
        { type: 'user', id: user.id },
        {
          sharedPc: pc.name,
        }
      )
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
    return signedIn(ctx, pc, user, 'auth.shared_pc_login')
  }

  /**
   * For someone with no PIN yet (or whose PIN was turned off): their
   * password once, then the new PIN. Signs them in.
   */
  async setPin(ctx: HttpContext) {
    const { request, response } = ctx
    const payload = await request.validateUsing(sharedSetPinValidator)
    const pc = await findPc(payload.secret)
    if (!pc) return notShared(ctx)
    const user = await personOnPc(payload.userId)
    if (!user) {
      return response.badRequest({ errors: [{ message: 'That person cannot sign in here' }] })
    }

    // Same lock-out as the password sign-in: 5 wrong passwords in 15 minutes.
    const throttle = limiter.use({ requests: 5, duration: '15 mins', blockDuration: '15 mins' })
    const [error, passwordOk] = await throttle
      .penalize(`login_${user.email}_${request.ip()}`, async () => {
        if (!(await hash.verify(user.password, payload.password))) throw new Error('wrong')
        return true
      })
      .catch(() => [null, false] as const)
    if (error) {
      return response.tooManyRequests({
        errors: [
          {
            message: `Too many wrong passwords. Try again in ${error.response.availableIn} seconds`,
          },
        ],
      })
    }
    if (!passwordOk) {
      await audit({ auth: { user }, request }, 'auth.login_failed', undefined, {
        email: user.email,
      })
      return response.badRequest({ errors: [{ message: 'That password is not right' }] })
    }

    user.pinHash = await hash.make(payload.pin)
    await audit({ auth: { user }, request }, 'auth.pin_set', { type: 'user', id: user.id })
    return signedIn(ctx, pc, user, 'auth.shared_pc_login')
  }

  /** Shared PCs, for admins (Users screen). */
  async index() {
    const rows = await db
      .from('shared_pcs')
      .leftJoin('users', 'users.id', 'shared_pcs.set_up_by')
      .orderBy('shared_pcs.name')
      .select(
        'shared_pcs.id',
        'shared_pcs.name',
        'shared_pcs.last_used_at',
        'shared_pcs.created_at',
        'users.full_name',
        'users.email'
      )
    return {
      data: rows.map((r) => ({
        id: r.id,
        name: r.name,
        lastUsedAt: r.last_used_at,
        createdAt: r.created_at,
        setUpBy: r.full_name || r.email || null,
      })),
    }
  }

  /** Stops a PC being a shared PC (from the Users screen). */
  async destroy(ctx: HttpContext) {
    const pc = await db.from('shared_pcs').where('id', ctx.params.id).first()
    if (!pc) return ctx.response.notFound({ errors: [{ message: 'Shared PC not found' }] })
    await db.from('shared_pcs').where('id', pc.id).delete()
    await audit(ctx, 'shared_pc.removed', { type: 'shared_pc', id: pc.id }, { name: pc.name })
    return ctx.response.noContent()
  }
}
