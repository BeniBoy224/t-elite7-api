import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { requestAccess } from '#services/permission_service'

/**
 * Lets the request through only when the signed-in user has at least one of
 * the given permissions (e.g. ['stock.view']). Must run after auth.
 * Permissions come from the user's groups and individual settings; see
 * app/services/permission_service.ts.
 */
export default class CanMiddleware {
  async handle(ctx: HttpContext, next: NextFn, permissions: string[]) {
    const access = await requestAccess(ctx)
    if (!permissions.some((p) => access.permissions.includes(p))) {
      return ctx.response.forbidden({
        errors: [{ message: 'You do not have permission to do that', code: 'E_FORBIDDEN' }],
      })
    }
    return next()
  }
}
