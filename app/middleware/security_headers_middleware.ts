import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Extra hardening headers on every response. Shield already sets
 * X-Frame-Options, HSTS and X-Content-Type-Options.
 */
export default class SecurityHeadersMiddleware {
  async handle({ response }: HttpContext, next: NextFn) {
    response.header('Cache-Control', 'no-store')
    response.header('Pragma', 'no-cache')
    response.header('Referrer-Policy', 'no-referrer')
    response.header('Cross-Origin-Resource-Policy', 'same-origin')
    response.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    response.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
    response.removeHeader('X-Powered-By')
    return next()
  }
}
