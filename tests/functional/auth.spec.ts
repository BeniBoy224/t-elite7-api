import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { createUser, tokenFor } from '../helpers.js'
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

  const PW = 'CorrectHorse123'

  test('people can delete their own account with their password', async ({ client, assert }) => {
    await createUser({ email: 'owner@example.com', password: PW, role: 'admin' })
    const me = await createUser({ email: 'a@example.com', password: PW, role: 'staff' })
    const token = await tokenFor(me)

    const wrong = await client
      .post('/api/v1/auth/delete-account')
      .bearerToken(token)
      .json({ password: 'nope' })
    wrong.assertStatus(400)
    assert.exists(await db.from('users').where('id', me.id).first())

    const done = await client
      .post('/api/v1/auth/delete-account')
      .bearerToken(token)
      .json({ password: PW })
    done.assertStatus(204)
    assert.isNull(await db.from('users').where('id', me.id).first())
    assert.isNull(await db.from('auth_access_tokens').where('tokenable_id', me.id).first())
    const log = await db.from('audit_logs').where('action', 'user.deleted_own_account').first()
    assert.equal(log.entity_id, me.id)

    const after = await client.get('/api/v1/auth/me').bearerToken(token)
    after.assertStatus(401)
  })

  test('the last person with full access cannot delete themselves', async ({ client, assert }) => {
    const owner = await createUser({ email: 'owner@example.com', password: PW, role: 'admin' })
    const token = await tokenFor(owner)
    const refused = await client
      .post('/api/v1/auth/delete-account')
      .bearerToken(token)
      .json({ password: PW })
    refused.assertStatus(409)
    assert.exists(await db.from('users').where('id', owner.id).first())
  })

  test('deleting an account needs a sign-in, and wrong passwords are limited', async ({
    client,
  }) => {
    const nobody = await client.post('/api/v1/auth/delete-account').json({ password: PW })
    nobody.assertStatus(401)
    const token = await tokenFor(
      await createUser({ email: 'a@example.com', password: PW, role: 'staff' })
    )
    for (const password of ['1', '2', '3', '4', '5', PW]) {
      const r = await client
        .post('/api/v1/auth/delete-account')
        .bearerToken(token)
        .json({ password })
      r.assertStatus(password === PW ? 429 : 400)
    }
  })
})
