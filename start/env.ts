/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| Validates environment variables at boot, so the API refuses to start
| with a missing or malformed setting.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),

  // Session (only used internally by packages, the API itself is token based)
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database
  DB_HOST: Env.schema.string({ format: 'host' }),
  DB_PORT: Env.schema.number(),
  DB_USER: Env.schema.string(),
  DB_PASSWORD: Env.schema.secret.optional(),
  DB_DATABASE: Env.schema.string(),
  DB_SSL: Env.schema.boolean.optional(),
  DB_SSL_CA: Env.schema.string.optional(),

  // Rate limiting
  LIMITER_STORE: Env.schema.enum(['database', 'memory'] as const),

  // Security
  CORS_ORIGIN: Env.schema.string.optional(),
  TOKEN_EXPIRES_IN: Env.schema.string.optional(),
  TRUSTED_PROXIES: Env.schema.string.optional(),

  // Push notifications: only needed if "enhanced security" is turned on in Expo
  EXPO_ACCESS_TOKEN: Env.schema.string.optional(),

  // File storage for product images
  UPLOADS_PATH: Env.schema.string.optional(),
})
