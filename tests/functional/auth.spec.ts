import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { createUser } from '../helpers.js'
import { DateTime } from 'luxon'

const days = (iso: string) => DateTime.fromISO(iso).diffNow('days').days

test.group('Auth sessions', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('phone sign-in lasts 3 weeks, desktop keeps the short session', async ({
    client,
    assert,
  }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'staff' })
    const phone = await client
      .post('/api/v1/auth/login')
      .json({ email: 'a@example.com', password: 'CorrectHorse123', client: 'mobile' })
    phone.assertStatus(200)
    assert.closeTo(days(String(phone.body().data.expiresAt)), 21, 0.1)

    const desktop = await client
      .post('/api/v1/auth/login')
      .json({ email: 'a@example.com', password: 'CorrectHorse123' })
    assert.isBelow(days(String(desktop.body().data.expiresAt)), 2)
  })

  test('unlocking pushes the session end back to 3 weeks', async ({ client, assert }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'staff' })
    const login = await client
      .post('/api/v1/auth/login')
      .json({ email: 'a@example.com', password: 'CorrectHorse123', client: 'mobile' })
    const token = login.body().data.token as string

    // Pretend the session only has 1 day left.
    await db
      .from('auth_access_tokens')
      .update({ expires_at: DateTime.utc().plus({ days: 1 }).toJSDate() })

    const refresh = await client.post('/api/v1/auth/refresh').bearerToken(token)
    refresh.assertStatus(200)
    assert.closeTo(days(refresh.body().data.expiresAt), 21, 0.1)
    const row = await db.from('auth_access_tokens').first()
    assert.closeTo(DateTime.fromJSDate(row.expires_at).diffNow('days').days, 21, 0.1)
  })

  test('an expired session cannot be renewed', async ({ client }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'staff' })
    const login = await client
      .post('/api/v1/auth/login')
      .json({ email: 'a@example.com', password: 'CorrectHorse123', client: 'mobile' })
    const token = login.body().data.token as string
    await db
      .from('auth_access_tokens')
      .update({ expires_at: DateTime.utc().minus({ minutes: 1 }).toJSDate() })
    const refresh = await client.post('/api/v1/auth/refresh').bearerToken(token)
    refresh.assertStatus(401)
  })
})
