import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import limiter from '@adonisjs/limiter/services/main'
import { createUser, tokenFor } from '../helpers.js'

const PC = 'pc-0123456789abcdef'
const OTHER_PC = 'pc-fedcba9876543210'

/** Signs a user in with their password on a PC, sets a PIN and remembers them. */
async function rememberOn(client: any, token: string, deviceId = PC, pin = '4821') {
  await client.put('/api/v1/auth/pin').bearerToken(token).json({ pin })
  const res = await client
    .post('/api/v1/auth/devices')
    .bearerToken(token)
    .json({ deviceId, deviceName: 'Workshop PC' })
  res.assertStatus(200)
  return res.body().data.secret as string
}

test.group('Quick PIN sign-in', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  // The sign-in routes allow 20 tries a minute per address; start each test afresh.
  group.each.setup(() => limiter.clear())
  group.teardown(() => limiter.clear())

  test('a remembered PC signs in with the PIN', async ({ client, assert }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const token = await tokenFor(user)

    const me = await client.get('/api/v1/auth/me').bearerToken(token)
    assert.isFalse(me.body().data.hasPin)

    const secret = await rememberOn(client, token)
    const res = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret, pin: '4821' })
    res.assertStatus(200)
    assert.equal(res.body().data.user.id, user.id)
    assert.isTrue(res.body().data.user.hasPin)

    // The new token works
    const check = await client.get('/api/v1/auth/me').bearerToken(res.body().data.token)
    check.assertStatus(200)

    const mine = await client.get('/api/v1/auth/devices').bearerToken(token)
    assert.lengthOf(mine.body().data.devices, 1)
    assert.equal(mine.body().data.devices[0].deviceName, 'Workshop PC')
  })

  test('remembering a PC needs a PIN first', async ({ client }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const res = await client
      .post('/api/v1/auth/devices')
      .bearerToken(await tokenFor(user))
      .json({ deviceId: PC })
    res.assertStatus(409)
  })

  test('the PIN is no use without the PC secret', async ({ client, assert }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    await rememberOn(client, await tokenFor(user))
    const wrongSecret = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret: 'guess', pin: '4821' })
    wrongSecret.assertStatus(403)
    assert.equal(wrongSecret.body().errors[0].code, 'E_DEVICE_FORGOTTEN')

    const otherPc = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: OTHER_PC, secret: 'guess', pin: '4821' })
    otherPc.assertStatus(403)
  })

  test('5 wrong PINs make the PC forget the person', async ({ client, assert }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const secret = await rememberOn(client, await tokenFor(user))
    for (let i = 1; i <= 4; i++) {
      const res = await client
        .post('/api/v1/auth/pin-login')
        .json({ userId: user.id, deviceId: PC, secret, pin: '0000' })
      res.assertStatus(400)
      assert.equal(res.body().triesLeft, 5 - i)
    }
    const fifth = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret, pin: '0000' })
    fifth.assertStatus(403)
    // Even the right PIN no longer works on this PC
    const right = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret, pin: '4821' })
    right.assertStatus(403)
    assert.lengthOf(await db.from('device_logins'), 0)
  })

  test('a right PIN resets the wrong-PIN count', async ({ client }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const secret = await rememberOn(client, await tokenFor(user))
    const attempt = (pin: string) =>
      client.post('/api/v1/auth/pin-login').json({ userId: user.id, deviceId: PC, secret, pin })
    for (let i = 0; i < 4; i++) await attempt('1111')
    ;(await attempt('4821')).assertStatus(200)
    for (let i = 0; i < 4; i++) (await attempt('1111')).assertStatus(400)
    ;(await attempt('4821')).assertStatus(200)
  })

  test('the PC forgets after 3 weeks without a sign-in; signing in pushes it back', async ({
    client,
    assert,
  }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const secret = await rememberOn(client, await tokenFor(user))
    await db
      .from('device_logins')
      .update({ expires_at: DateTime.utc().plus({ days: 1 }).toJSDate() })
    const ok = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret, pin: '4821' })
    ok.assertStatus(200)
    const row = await db.from('device_logins').first()
    assert.closeTo(DateTime.fromJSDate(row.expires_at).diffNow('days').days, 21, 0.1)

    await db
      .from('device_logins')
      .update({ expires_at: DateTime.utc().minus({ minutes: 1 }).toJSDate() })
    const late = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret, pin: '4821' })
    late.assertStatus(403)
  })

  test('changing a PIN needs the password', async ({ client }) => {
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const token = await tokenFor(user)
    const secret = await rememberOn(client, token)
    ;(await client.put('/api/v1/auth/pin').bearerToken(token).json({ pin: '1111' })).assertStatus(
      400
    )
    ;(
      await client
        .put('/api/v1/auth/pin')
        .bearerToken(token)
        .json({ pin: '1111', password: 'CorrectHorse123' })
    ).assertStatus(200)
    ;(
      await client
        .post('/api/v1/auth/pin-login')
        .json({ userId: user.id, deviceId: PC, secret, pin: '1111' })
    ).assertStatus(200)
    ;(await client.put('/api/v1/auth/pin').bearerToken(token).json({ pin: '12a4' })).assertStatus(
      422
    )
  })

  test('deactivating a user or changing their password makes PCs forget them', async ({
    client,
    assert,
  }) => {
    const admin = await createUser({
      email: 'admin@example.com',
      password: 'CorrectHorse123',
      role: 'admin',
    })
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    const token = await tokenFor(user)
    const secret = await rememberOn(client, token, PC)
    await rememberOn(client, token, OTHER_PC)

    // Own password change: this PC keeps remembering, the other forgets
    const change = await client.put('/api/v1/auth/password').bearerToken(token).json({
      currentPassword: 'CorrectHorse123',
      newPassword: 'NewPassword4567',
      // @ts-expect-error the confirmation field is not in the generated type
      newPasswordConfirmation: 'NewPassword4567',
      deviceId: PC,
    })
    change.assertStatus(200)
    const left = await db.from('device_logins').select('device_id')
    assert.deepEqual(
      left.map((r) => r.device_id),
      [PC]
    )

    const deactivate = await client
      .put(`/api/v1/users/${user.id}`)
      .bearerToken(await tokenFor(admin))
      .json({ isActive: false })
    deactivate.assertStatus(200)
    const res = await client
      .post('/api/v1/auth/pin-login')
      .json({ userId: user.id, deviceId: PC, secret, pin: '4821' })
    res.assertStatus(403)
    assert.lengthOf(await db.from('device_logins'), 0)
  })

  test('admins see and remove the PCs that remember a user', async ({ client, assert }) => {
    const admin = await createUser({
      email: 'admin@example.com',
      password: 'CorrectHorse123',
      role: 'admin',
    })
    const staff = await createUser({ email: 's@example.com', password: 'CorrectHorse123' })
    const user = await createUser({ email: 'a@example.com', password: 'CorrectHorse123' })
    await rememberOn(client, await tokenFor(user), PC)
    await rememberOn(client, await tokenFor(user), OTHER_PC)
    const adminToken = await tokenFor(admin)

    const list = await client.get(`/api/v1/users/${user.id}/devices`).bearerToken(adminToken)
    list.assertStatus(200)
    assert.lengthOf(list.body().data.devices, 2)
    assert.notProperty(list.body().data.devices[0], 'secretHash')

    // Staff can't
    ;(
      await client.delete(`/api/v1/users/${user.id}/devices`).bearerToken(await tokenFor(staff))
    ).assertStatus(403)

    const one = list.body().data.devices[0].id
    ;(
      await client.delete(`/api/v1/users/${user.id}/devices/${one}`).bearerToken(adminToken)
    ).assertStatus(204)
    assert.lengthOf(await db.from('device_logins'), 1)
    ;(await client.delete(`/api/v1/users/${user.id}/devices`).bearerToken(adminToken)).assertStatus(
      204
    )
    assert.lengthOf(await db.from('device_logins'), 0)
  })
})
