import User from '#models/user'
import { createUserValidator, updateUserValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import { audit } from '#services/audit_service'

function publicUser(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  }
}

/**
 * User management. Admin only. There is no public sign-up: accounts are
 * created by an admin (or the user:create command for the first admin).
 */
export default class UsersController {
  /**
   * Names of active users, for the "person" drop-downs. Any signed-in user
   * may read this; it holds no emails or roles. `name` is the full name, or
   * the email when no full name is set (the same name the apps record).
   */
  async names() {
    const users = await User.query().where('is_active', true)
    const list = users
      .map((u) => ({ id: u.id, name: u.fullName?.trim() || u.email }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return { data: list }
  }

  async index() {
    const users = await User.query().orderBy('email')
    return { data: users.map(publicUser) }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(createUserValidator)
    const user = await User.create(payload)
    await audit(
      ctx,
      'user.created',
      { type: 'user', id: user.id },
      { email: user.email, role: user.role }
    )
    return ctx.response.created({ data: publicUser(user) })
  }

  async update(ctx: HttpContext) {
    const { params, request, auth, response } = ctx
    const user = await User.findOrFail(params.id)
    const payload = await request.validateUsing(updateUserValidator)
    const me = auth.getUserOrFail()

    if (
      user.id === me.id &&
      (payload.isActive === false || (payload.role && payload.role !== 'admin'))
    ) {
      return response.badRequest({
        errors: [{ message: 'You cannot demote or deactivate your own account' }],
      })
    }

    user.merge(payload)
    await user.save()

    // Revoke sessions when an account is deactivated or its password reset.
    if (payload.isActive === false || payload.password) {
      for (const token of await User.accessTokens.all(user)) {
        await User.accessTokens.delete(user, token.identifier)
      }
    }

    await audit(
      ctx,
      'user.updated',
      { type: 'user', id: user.id },
      {
        role: payload.role,
        isActive: payload.isActive,
        passwordReset: !!payload.password,
      }
    )
    return { data: publicUser(user) }
  }

  async destroy(ctx: HttpContext) {
    const { params, auth, response } = ctx
    const user = await User.findOrFail(params.id)
    if (user.id === auth.getUserOrFail().id) {
      return response.badRequest({ errors: [{ message: 'You cannot delete your own account' }] })
    }
    await user.delete()
    await audit(ctx, 'user.deleted', { type: 'user', id: user.id }, { email: user.email })
    return response.noContent()
  }
}
