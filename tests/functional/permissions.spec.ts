import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { createUser, tokenFor } from '../helpers.js'

const PW = 'CorrectHorse123'

test.group('Permissions', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('auth/me lists what the user can do', async ({ client, assert }) => {
    const user = await createUser({
      email: 'e@example.com',
      password: PW,
      permissions: ['stock.view'],
    })
    const token = await tokenFor(user)
    const me = await client.get('/api/v1/auth/me').bearerToken(token)
    me.assertStatus(200)
    assert.deepEqual((me.body() as any).data.permissions, ['stock.view'])
    assert.isFalse((me.body() as any).data.fullAccess)
  })

  test('routes are checked against permissions', async ({ client, assert }) => {
    const admin = await tokenFor(
      await createUser({ email: 'a@example.com', password: PW, role: 'admin' })
    )
    const eng = await tokenFor(
      await createUser({
        email: 'e@example.com',
        password: PW,
        permissions: ['stock.view', 'stock.edit'],
      })
    )

    const created = await client.post('/api/v1/products').bearerToken(admin).json({
      barcode: 'P1',
      name: 'Board',
      costPrice: 1,
      customerPrice: 2,
      quantity: 1,
      reorderLevel: 0,
      leadTimeDays: 1,
    })
    created.assertStatus(201)
    const id = (created.body() as any).data.id

    const status = async (method: 'get' | 'delete', url: string) => {
      const response = await client[method](url).bearerToken(eng)
      return response.status()
    }
    assert.equal(await status('get', '/api/v1/products'), 200)
    assert.equal(await status('get', '/api/v1/jobs'), 403)
    assert.equal(await status('get', '/api/v1/users'), 403)
    assert.equal(await status('delete', `/api/v1/products/${id}`), 403)
    assert.equal(await status('get', '/api/v1/exports/stock.csv'), 403)

    // Can edit, but not change prices.
    const rename = await client
      .put(`/api/v1/products/${id}`)
      .bearerToken(eng)
      .json({ name: 'Board v2', costPrice: 1, customerPrice: 2 })
    rename.assertStatus(200)
    const reprice = await client
      .put(`/api/v1/products/${id}`)
      .bearerToken(eng)
      .json({ customerPrice: 5 })
    reprice.assertStatus(403)
  })

  test('groups add up and individual settings allow or deny', async ({ client, assert }) => {
    const owner = await createUser({ email: 'o@example.com', password: PW, role: 'admin' })
    const user = await createUser({ email: 'u@example.com', password: PW, permissions: [] })
    const token = await tokenFor(owner)

    const g1 = await client
      .post('/api/v1/groups')
      .bearerToken(token)
      .json({ name: 'Viewers', permissions: ['stock.view', 'jobs.view'] })
    g1.assertStatus(201)
    const g2 = await client
      .post('/api/v1/groups')
      .bearerToken(token)
      .json({ name: 'Customers', permissions: ['customers.view', 'customers.edit'] })
    g2.assertStatus(201)

    const bad = await client
      .post('/api/v1/groups')
      .bearerToken(token)
      .json({ name: 'Bad', permissions: ['stock.fly'] })
    bad.assertStatus(422)

    const set = await client
      .put(`/api/v1/users/${user.id}/permissions`)
      .bearerToken(token)
      .json({
        groupIds: [(g1.body() as any).data.id, (g2.body() as any).data.id],
        overrides: { 'jobs.view': false, 'stock.delete': true },
      })
    set.assertStatus(200)
    assert.deepEqual((set.body() as any).data.permissions, [
      'stock.view',
      'stock.delete',
      'customers.view',
      'customers.edit',
    ])

    const groups = await client.get('/api/v1/groups').bearerToken(token)
    const viewers = (groups.body() as any).data.find((g: any) => g.name === 'Viewers')
    assert.deepEqual(
      viewers.users.map((u: any) => u.id),
      [user.id]
    )

    const catalogue = await client.get('/api/v1/permissions/catalogue').bearerToken(token)
    assert.equal((catalogue.body() as any).data[0].key, 'stock')
    assert.isAbove(owner.id, 0)
  })

  test('nobody can be locked out', async ({ client, assert }) => {
    const owner = await createUser({ email: 'o@example.com', password: PW, role: 'admin' })
    const token = await tokenFor(owner)
    const groups = await client.get('/api/v1/groups').bearerToken(token)
    const admin = (groups.body() as any).data.find((g: any) => g.name === 'Admin')

    const off = await client
      .put(`/api/v1/groups/${admin.id}`)
      .bearerToken(token)
      .json({ name: 'Admin', allAccess: false, permissions: [] })
    off.assertStatus(409)

    const remove = await client
      .put(`/api/v1/users/${owner.id}/permissions`)
      .bearerToken(token)
      .json({ groupIds: [] })
    remove.assertStatus(409)

    const del = await client.delete(`/api/v1/groups/${admin.id}`).bearerToken(token)
    del.assertStatus(409)

    // With a second full access user, the first one can be moved.
    const other = await client
      .post('/api/v1/users')
      .bearerToken(token)
      .json({
        email: 'o2@example.com',
        password: PW,
        fullName: null,
        groupIds: [admin.id],
      })
    other.assertStatus(201)
    assert.isTrue((other.body() as any).data.fullAccess)
    const moved = await client
      .put(`/api/v1/users/${owner.id}/permissions`)
      .bearerToken(token)
      .json({ groupIds: [] })
    moved.assertStatus(200)
    assert.deepEqual((moved.body() as any).data.permissions, [])
  })

  test('users without permission rights cannot pick groups', async ({ client }) => {
    await createUser({ email: 'o@example.com', password: PW, role: 'admin' })
    const token = await tokenFor(
      await createUser({ email: 'm@example.com', password: PW, permissions: ['users.create'] })
    )
    const response = await client
      .post('/api/v1/users')
      .bearerToken(token)
      .json({ email: 'x@example.com', password: PW, fullName: null, groupIds: [1] })
    response.assertStatus(403)
  })
})
