import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type { Authenticators } from '@adonisjs/auth/types'
import { errors } from '@adonisjs/auth'

/**
 * Routes a Shared PC account may use. It exists only to set up shared PCs,
 * so everything else (stock, jobs, users...) is refused.
 */
const SHARED_PC_ROUTES = new Set(['auth.me', 'auth.logout', 'auth.sharedPc.register'])

/**
 * Authenticates the request with a bearer token and rejects tokens that
 * belong to a deactivated account.
 */
export default class AuthMiddleware {
  async handle(
    ctx: HttpContext,
    next: NextFn,
    options: {
      guards?: (keyof Authenticators)[]
    } = {}
  ) {
    await ctx.auth.authenticateUsing(options.guards ?? ['api'])
    const user = ctx.auth.user as { isActive?: boolean; accountType?: string } | undefined
    if (!user || user.isActive === false) {
      throw new errors.E_UNAUTHORIZED_ACCESS('Unauthorized access', {
        guardDriverName: 'access_tokens',
      })
    }
    if (user.accountType === 'shared_pc' && !SHARED_PC_ROUTES.has(ctx.route?.name ?? '')) {
      return ctx.response.forbidden({
        errors: [
          {
            message: 'A Shared PC account can only set up shared PCs',
            code: 'E_SHARED_PC_ACCOUNT',
          },
        ],
      })
    }
    return next()
  }
}
