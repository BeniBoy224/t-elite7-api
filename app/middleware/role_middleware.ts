import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { UserRole } from '#models/user'

/**
 * Restricts a route to the given roles. Must run after the auth middleware.
 */
export default class RoleMiddleware {
  async handle(ctx: HttpContext, next: NextFn, options: { roles: UserRole[] }) {
    const user = ctx.auth.getUserOrFail()
    if (!options.roles.includes(user.role as UserRole)) {
      return ctx.response.forbidden({
        errors: [{ message: 'You do not have permission to do that' }],
      })
    }
    return next()
  }
}
