import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { type AccessToken, DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import env from '#start/env'
import { column, manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Group from '#models/group'
import { parseOverrides, type Overrides } from '#services/permission_service'

/**
 * Phone app sessions last 3 weeks and every successful sign-in or PIN /
 * Face ID unlock pushes the end back to 3 weeks from then.
 */
export const MOBILE_SESSION_DAYS = 21

export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  static accessTokens = DbAccessTokensProvider.forModel(User, {
    expiresIn: env.get('TOKEN_EXPIRES_IN') || '12 hours',
    prefix: 'e7_',
    table: 'auth_access_tokens',
    type: 'auth_token',
    tokenSecretLength: 48,
  })
  declare currentAccessToken?: AccessToken

  /** Individual permission settings on this user: true = allow, false = deny. */
  @column({
    prepare: (value: Overrides | null) =>
      value && Object.keys(value).length ? JSON.stringify(value) : null,
    consume: (value: string | null) => parseOverrides(value),
  })
  declare permissionOverrides: any

  @manyToMany(() => Group, { pivotTable: 'user_groups' })
  declare groups: ManyToMany<typeof Group>

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }
}
