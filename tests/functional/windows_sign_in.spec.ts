import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import limiter from '@adonisjs/limiter/services/main'
import { DateTime } from 'luxon'
import User from '#models/user'
import { createUser, tokenFor } from '../helpers.js'

const LAPTOP = 'pc-0123456789abcdef'
const OTHER_LAPTOP = 'pc-fedcba9876543210'
const PASSWORD = 'CorrectHorse123'

/** A Shared PC account signs in and sets up a shared PC; returns the PC's secret. */
async function setUpSharedPc(client: any, name = 'Workshop PC') {
  await createUser({ email: 'workshop@example.com', password: PASSWORD })
  await User.query().where('email', 'workshop@example.com').update({ account_type: 'shared_pc' })
  const login = await client
    .post('/api/v1/auth/login')
    .json({ email: 'workshop@example.com', password: PASSWORD })
  login.assertStatus(200)
  const res = await client
    .post('/api/v1/auth/shared-pc')
    .bearerToken((login.body() as any).data.token)
    .json({ name })
  res.assertStatus(200)
  return (res.body() as any).data.secret as string
}

async function withPin(email: string, pin = '4821') {
  const user = await createUser({ email, password: PASSWORD, fullName: email.split('@')[0] })
  if (pin) {
    const hash = (await import('@adonisjs/core/services/hash')).default
    user.pinHash = await hash.make(pin)
    await user.save()
  }
  return user
}

test.group('Shared PCs', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  // The sign-in routes allow 20 tries a minute per address; start each test afresh.
  group.each.setup(() => limiter.clear())
  group.teardown(() => limiter.clear())

  test('a shared PC lists everyone and signs them in with name + PIN', async ({
    client,
    assert,
  }) => {
    const secret = await setUpSharedPc(client)
    const ben = await withPin('ben@example.com')
    const paul = await withPin('paul@example.com', '')

    const people = await client.post('/api/v1/auth/shared-pc/people').json({ secret })
    people.assertStatus(200)
    const list = (people.body() as any).data.people
    assert.deepEqual(
      list.map((p: any) => [p.name, p.hasPin]),
      [
        ['ben', true],
        ['paul', false],
      ]
    )

    const signIn = await client
      .post('/api/v1/auth/shared-pc/sign-in')
      .json({ secret, userId: ben.id, pin: '4821' })
    signIn.assertStatus(200)
    const me = await client.get('/api/v1/auth/me').bearerToken((signIn.body() as any).data.token)
    assert.equal((me.body() as any).data.email, 'ben@example.com')

    // Paul has no PIN: his password once, then he is in with a new PIN
    const noPin = await client
      .post('/api/v1/auth/shared-pc/sign-in')
      .json({ secret, userId: paul.id, pin: '1111' })
    noPin.assertStatus(409)
    const wrongPw = await client
      .post('/api/v1/auth/shared-pc/set-pin')
      .json({ secret, userId: paul.id, password: 'nope', pin: '2580' })
    wrongPw.assertStatus(400)
    const setPin = await client
      .post('/api/v1/auth/shared-pc/set-pin')
      .json({ secret, userId: paul.id, password: PASSWORD, pin: '2580' })
    setPin.assertStatus(200)
    ;(
      await client
        .post('/api/v1/auth/shared-pc/sign-in')
        .json({ secret, userId: paul.id, pin: '2580' })
    ).assertStatus(200)
  })

  test('without the PC secret nothing works', async ({ client }) => {
    const ben = await withPin('ben@example.com')
    const bad = 'x'.repeat(43)
    ;(await client.post('/api/v1/auth/shared-pc/people').json({ secret: bad })).assertStatus(403)
    ;(
      await client
        .post('/api/v1/auth/shared-pc/sign-in')
        .json({ secret: bad, userId: ben.id, pin: '4821' })
    ).assertStatus(403)
  })

  test('5 wrong PINs turn the PIN off', async ({ client, assert }) => {
    const secret = await setUpSharedPc(client)
    const ben = await withPin('ben@example.com')
    const attempt = (pin: string) =>
      client.post('/api/v1/auth/shared-pc/sign-in').json({ secret, userId: ben.id, pin })
    for (let i = 1; i <= 4; i++) {
      const res = await attempt('0000')
      res.assertStatus(400)
      assert.equal((res.body() as any).triesLeft, 5 - i)
    }
    ;(await attempt('0000')).assertStatus(409)
    ;(await attempt('4821')).assertStatus(409)
    await ben.refresh()
    assert.isNull(ben.pinHash)
  })

  test('a right PIN resets the count', async ({ client }) => {
    const secret = await setUpSharedPc(client)
    const ben = await withPin('ben@example.com')
    const attempt = (pin: string) =>
      client.post('/api/v1/auth/shared-pc/sign-in').json({ secret, userId: ben.id, pin })
    for (let i = 0; i < 4; i++) await attempt('1111')
    ;(await attempt('4821')).assertStatus(200)
    for (let i = 0; i < 4; i++) (await attempt('1111')).assertStatus(400)
    ;(await attempt('4821')).assertStatus(200)
  })

  test('a Shared PC account can do nothing else', async ({ client, assert }) => {
    await createUser({ email: 'workshop@example.com', password: PASSWORD })
    await User.query().where('email', 'workshop@example.com').update({ account_type: 'shared_pc' })
    const login = await client
      .post('/api/v1/auth/login')
      .json({ email: 'workshop@example.com', password: PASSWORD })
    const token = (login.body() as any).data.token
    assert.equal((login.body() as any).data.user.accountType, 'shared_pc')
    ;(await client.get('/api/v1/products').bearerToken(token)).assertStatus(403)
    ;(await client.get('/api/v1/users/names').bearerToken(token)).assertStatus(403)
    ;(await client.get('/api/v1/auth/me').bearerToken(token)).assertStatus(200)

    // It can set up a shared PC, and isn't one of the names to pick there
    const pc = await client
      .post('/api/v1/auth/shared-pc')
      .bearerToken(token)
      .json({ name: 'Office PC' })
    const people = await client
      .post('/api/v1/auth/shared-pc/people')
      .json({ secret: (pc.body() as any).data.secret })
    assert.lengthOf((people.body() as any).data.people, 0)
  })

  test('only a Shared PC account can set up a shared PC; admins can remove one', async ({
    client,
    assert,
  }) => {
    const admin = await createUser({
      email: 'admin@example.com',
      password: PASSWORD,
      role: 'admin',
    })
    const adminToken = await tokenFor(admin)
    ;(
      await client.post('/api/v1/auth/shared-pc').bearerToken(adminToken).json({ name: 'X' })
    ).assertStatus(403)

    const secret = await setUpSharedPc(client)
    const list = await client.get('/api/v1/shared-pcs').bearerToken(adminToken)
    assert.equal((list.body() as any).data[0].name, 'Workshop PC')
    ;(
      await client
        .delete(`/api/v1/shared-pcs/${(list.body() as any).data[0].id}`)
        .bearerToken(adminToken)
    ).assertStatus(204)
    ;(await client.post('/api/v1/auth/shared-pc/people').json({ secret })).assertStatus(403)
  })

  test('admins create Shared PC accounts without groups', async ({ client, assert }) => {
    const admin = await createUser({
      email: 'admin@example.com',
      password: PASSWORD,
      role: 'admin',
    })
    const res = await client
      .post('/api/v1/users')
      .bearerToken(await tokenFor(admin))
      .json({
        fullName: 'Workshop PC',
        email: 'workshop@example.com',
        password: PASSWORD,
        accountType: 'shared_pc',
      })
    res.assertStatus(201)
    assert.equal((res.body() as any).data.accountType, 'shared_pc')
    assert.isFalse((res.body() as any).data.fullAccess)
  })
})

test.group('Personal laptop: keep me signed in', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  group.each.setup(() => limiter.clear())
  group.teardown(() => limiter.clear())

  async function keep(client: any, token: string, deviceId = LAPTOP) {
    const res = await client
      .post('/api/v1/auth/devices')
      .bearerToken(token)
      .json({ deviceId, deviceName: 'Ben laptop' })
    res.assertStatus(200)
    return (res.body() as any).data.secret as string
  }

  test('the laptop opens signed in without a PIN', async ({ client, assert }) => {
    const user = await createUser({ email: 'a@example.com', password: PASSWORD })
    const secret = await keep(client, await tokenFor(user))
    const res = await client
      .post('/api/v1/auth/resume')
      .json({ userId: user.id, deviceId: LAPTOP, secret })
    res.assertStatus(200)
    ;(await client.get('/api/v1/auth/me').bearerToken((res.body() as any).data.token)).assertStatus(
      200
    )
    const row = await db.from('device_logins').first()
    assert.closeTo(DateTime.fromJSDate(row.expires_at).diffNow('days').days, 90, 0.1)

    const bad = await client
      .post('/api/v1/auth/resume')
      .json({ userId: user.id, deviceId: LAPTOP, secret: 'guess' })
    bad.assertStatus(403)
  })

  test('it stops after 90 days unused', async ({ client }) => {
    const user = await createUser({ email: 'a@example.com', password: PASSWORD })
    const secret = await keep(client, await tokenFor(user))
    await db
      .from('device_logins')
      .update({ expires_at: DateTime.utc().minus({ minutes: 1 }).toJSDate() })
    ;(
      await client.post('/api/v1/auth/resume').json({ userId: user.id, deviceId: LAPTOP, secret })
    ).assertStatus(403)
  })

  test('password change, reset or deactivation stops other laptops', async ({ client, assert }) => {
    const admin = await createUser({
      email: 'admin@example.com',
      password: PASSWORD,
      role: 'admin',
    })
    const user = await createUser({ email: 'a@example.com', password: PASSWORD })
    const token = await tokenFor(user)
    const secret = await keep(client, token, LAPTOP)
    await keep(client, token, OTHER_LAPTOP)

    const change = await client.put('/api/v1/auth/password').bearerToken(token).json({
      currentPassword: PASSWORD,
      newPassword: 'NewPassword4567',
      // @ts-expect-error the confirmation field is not in the generated type
      newPasswordConfirmation: 'NewPassword4567',
      deviceId: LAPTOP,
    })
    change.assertStatus(200)
    const left = await db.from('device_logins').select('device_id')
    assert.deepEqual(
      left.map((r) => r.device_id),
      [LAPTOP]
    )

    await client
      .put(`/api/v1/users/${user.id}`)
      .bearerToken(await tokenFor(admin))
      .json({ isActive: false })
    ;(
      await client.post('/api/v1/auth/resume').json({ userId: user.id, deviceId: LAPTOP, secret })
    ).assertStatus(403)
    assert.lengthOf(await db.from('device_logins'), 0)
  })

  test('changing my shared PC PIN needs my password', async ({ client }) => {
    const user = await createUser({ email: 'a@example.com', password: PASSWORD })
    const token = await tokenFor(user)
    ;(await client.put('/api/v1/auth/pin').bearerToken(token).json({ pin: '1357' })).assertStatus(
      200
    )
    ;(await client.put('/api/v1/auth/pin').bearerToken(token).json({ pin: '1111' })).assertStatus(
      400
    )
    ;(
      await client
        .put('/api/v1/auth/pin')
        .bearerToken(token)
        .json({ pin: '2468', password: PASSWORD })
    ).assertStatus(200)
  })
})
