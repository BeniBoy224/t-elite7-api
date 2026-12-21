import User from '#models/user'
import {
  createUserValidator,
  setUserPermissionsValidator,
  updateUserValidator,
} from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { Exception } from '@adonisjs/core/exceptions'
import { audit } from '#services/audit_service'
import { forgetDevices } from '#controllers/device_logins_controller'
import {
  accessFor,
  authorize,
  ensureSomeoneHasFullAccess,
  isPermission,
  type Overrides,
} from '#services/permission_service'

async function publicUser(user: User) {
  const access = await accessFor(user.id)
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    /** 'person', or 'shared_pc' for an account that only sets up shared PCs. */
    accountType: user.accountType,
    hasPin: !!user.pinHash,
    groups: access.groups,
    groupIds: access.groups.map((g) => g.id),
    fullAccess: access.fullAccess,
    /** Individual settings: permission -> true (allowed) / false (denied). */
    overrides: (user.permissionOverrides ?? {}) as Overrides,
    /** What the user can actually do (groups + individual settings). */
    permissions: access.permissions,
  }
}

async function setGroups(trx: TransactionClientContract, userId: number, groupIds: number[]) {
  const ids = [...new Set(groupIds)]
  if (ids.length) {
    const found = await trx.from('groups').whereIn('id', ids).select('id')
    if (found.length !== ids.length) {
      throw new Exception('One of those groups does not exist', { status: 422 })
    }
  }
  await trx.from('user_groups').where('user_id', userId).delete()
  for (const groupId of ids) {
    await trx.table('user_groups').insert({ user_id: userId, group_id: groupId })
  }
}

function checkOverrides(overrides: Record<string, boolean>) {
  const unknown = Object.keys(overrides).filter((p) => !isPermission(p))
  if (unknown.length) {
    throw new Exception(`Unknown permission: ${unknown.join(', ')}`, {
      status: 422,
      code: 'E_UNKNOWN_PERMISSION',
    })
  }
  return overrides
}

/**
 * User management. There is no public sign-up: accounts are created here
 * (or with the user:create command for the first owner). What each user can
 * do comes from their groups and individual settings (setPermissions).
 */
export default class UsersController {
  /**
   * Names of active users, for the "person" drop-downs. Any signed-in user
   * may read this; it holds no emails or permissions. `name` is the full
   * name, or the email when no full name is set (the name the apps record).
   */
  async names() {
    const users = await User.query().where('is_active', true).where('account_type', 'person')
    const list = users
      .map((u) => ({ id: u.id, name: u.fullName?.trim() || u.email }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return { data: list }
  }

  async index() {
    const users = await User.query().orderBy('email')
    return { data: await Promise.all(users.map(publicUser)) }
  }

  async store(ctx: HttpContext) {
    const { groupIds, accountType, ...payload } =
      await ctx.request.validateUsing(createUserValidator)
    if (accountType === 'shared_pc' && groupIds?.length) {
      return ctx.response.unprocessableEntity({
        errors: [{ message: 'A Shared PC account cannot be in groups' }],
      })
    }
    if (groupIds?.length) {
      await authorize(ctx, 'users.permissions', 'You cannot choose groups for users')
    }
    const user = await db.transaction(async (trx) => {
      const created = await User.create(
        { ...payload, accountType: accountType ?? 'person', isActive: true },
        { client: trx }
      )
      if (groupIds?.length) await setGroups(trx, created.id, groupIds)
      return created
    })
    await audit(
      ctx,
      'user.created',
      { type: 'user', id: user.id },
      { email: user.email, groupIds, accountType }
    )
    return ctx.response.created({ data: await publicUser(user) })
  }

  async update(ctx: HttpContext) {
    const { params, request, auth, response } = ctx
    const payload = await request.validateUsing(updateUserValidator)
    const me = auth.getUserOrFail()

    if (Number(params.id) === me.id && payload.isActive === false) {
      return response.badRequest({
        errors: [{ message: 'You cannot deactivate your own account' }],
      })
    }

    const user = await db.transaction(async (trx) => {
      const found = await User.findOrFail(params.id, { client: trx })
      found.merge(payload)
      await found.useTransaction(trx).save()
      if (payload.isActive === false) await ensureSomeoneHasFullAccess(trx)
      return found
    })

    // Revoke sessions when an account is deactivated or its password reset.
    if (payload.isActive === false || payload.password) {
      for (const token of await User.accessTokens.all(user)) {
        await User.accessTokens.delete(user, token.identifier)
      }
      await forgetDevices(user.id)
    }

    await audit(
      ctx,
      'user.updated',
      { type: 'user', id: user.id },
      { fullName: payload.fullName, isActive: payload.isActive, passwordReset: !!payload.password }
    )
    return { data: await publicUser(user) }
  }

  /**
   * Sets a user's groups and individual permission settings in one go.
   * overrides: { "stock.delete": true } allows something their groups don't
   * give; { "stock.prices": false } takes away something they do. Leave a
   * permission out to go by the groups.
   */
  async setPermissions(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(setUserPermissionsValidator)
    const overrides = checkOverrides(payload.overrides ?? {})
    const user = await db.transaction(async (trx) => {
      const found = await User.findOrFail(ctx.params.id, { client: trx })
      if (
        found.accountType === 'shared_pc' &&
        (payload.groupIds.length || Object.keys(overrides).length)
      ) {
        throw new Exception('A Shared PC account cannot be given permissions', { status: 422 })
      }
      await setGroups(trx, found.id, payload.groupIds)
      found.permissionOverrides = overrides
      await found.useTransaction(trx).save()
      await ensureSomeoneHasFullAccess(trx)
      return found
    })
    await audit(
      ctx,
      'user.permissions_changed',
      { type: 'user', id: user.id },
      {
        groupIds: payload.groupIds,
        overrides,
      }
    )
    return { data: await publicUser(user) }
  }

  async destroy(ctx: HttpContext) {
    const { params, auth, response } = ctx
    if (Number(params.id) === auth.getUserOrFail().id) {
      return response.badRequest({ errors: [{ message: 'You cannot delete your own account' }] })
    }
    const user = await db.transaction(async (trx) => {
      const found = await User.findOrFail(params.id, { client: trx })
      await found.useTransaction(trx).delete()
      await ensureSomeoneHasFullAccess(trx)
      return found
    })
    await audit(ctx, 'user.deleted', { type: 'user', id: user.id }, { email: user.email })
    return response.noContent()
  }
}
