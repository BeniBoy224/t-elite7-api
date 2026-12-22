/*
|--------------------------------------------------------------------------
| Rate limiters
|--------------------------------------------------------------------------
|
| - auth: per IP on the login route, on top of the per-account lockout in
|   the login controller.
| - ip: per IP address before the token is checked.
| - api: per signed in user (or IP) for all other routes.
| - exports: CSV exports are heavier, so they get a lower limit.
| - downloads: the app files are large and public, so they are limited per IP.
|
*/

import limiter from '@adonisjs/limiter/services/main'

export const authThrottle = limiter.define('auth', (ctx) => {
  return limiter
    .allowRequests(20)
    .every('1 minute')
    .usingKey(`ip_${ctx.request.ip()}`)
    .blockFor('5 mins')
})

/**
 * Applied before authentication, so floods of requests with bad or missing
 * tokens are cut off per IP address.
 */
export const ipThrottle = limiter.define('ip', (ctx) => {
  return limiter.allowRequests(600).every('1 minute').usingKey(`ip_${ctx.request.ip()}`)
})

export const apiThrottle = limiter.define('api', (ctx) => {
  const key = ctx.auth.user ? `user_${ctx.auth.user.id}` : `ip_${ctx.request.ip()}`
  return limiter.allowRequests(300).every('1 minute').usingKey(key)
})

export const exportThrottle = limiter.define('exports', (ctx) => {
  const key = ctx.auth.user ? `user_${ctx.auth.user.id}` : `ip_${ctx.request.ip()}`
  return limiter.allowRequests(10).every('1 minute').usingKey(key)
})

export const downloadThrottle = limiter.define('downloads', (ctx) => {
  return limiter.allowRequests(30).every('10 minutes').usingKey(`ip_${ctx.request.ip()}`)
})
