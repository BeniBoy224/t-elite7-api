import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { createUser, tokenFor } from '../helpers.js'

const newFeeder = {
  barcode: 'FDR-8MM',
  name: '8mm Feeder',
  category: 'Feeders',
  costPrice: 0,
  customerPrice: 0,
  reorderLevel: 2,
  leadTimeDays: 14,
}

test.group('Bulk add and categories', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('bulk add creates a new product with a unit per serial', async ({ client, assert }) => {
    const token = await tokenFor(
      await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    )
    const res = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(token)
      .json({ product: newFeeder, serials: ['F-001', 'F-002', 'F-003'] })
    res.assertStatus(201)
    const body = res.body() as any
    assert.equal(body.data.quantity, 3)
    assert.equal(body.data.category, 'Feeders')
    assert.isTrue(body.createdProduct)

    const units = await client.get(`/api/v1/units?productId=${body.data.id}`).bearerToken(token)
    assert.deepEqual((units.body() as any).data.map((u: any) => u.serialNumber).sort(), [
      'F-001',
      'F-002',
      'F-003',
    ])

    // Add more to the existing product, plus items without serials.
    const more = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(token)
      .json({ productId: body.data.id, serials: ['F-004'], quantity: 2 })
    more.assertStatus(200)
    assert.equal((more.body() as any).data.quantity, 6)
    assert.equal((more.body() as any).added, 3)

    const movements = await client
      .get(`/api/v1/products/${body.data.id}/movements`)
      .bearerToken(token)
    assert.lengthOf((movements.body() as any).data, 5)
  })

  test('bulk add refuses serials that exist or repeat, and adds nothing', async ({
    client,
    assert,
  }) => {
    const token = await tokenFor(
      await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    )
    const first = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(token)
      .json({ product: newFeeder, serials: ['F-001'] })
    first.assertStatus(201)
    const id = (first.body() as any).data.id

    const taken = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(token)
      .json({ productId: id, serials: ['F-002', 'F-001'] })
    taken.assertStatus(422)
    assert.deepEqual((taken.body() as any).duplicates, ['F-001'])

    const repeated = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(token)
      .json({ productId: id, serials: ['F-005', 'f-005'] })
    repeated.assertStatus(422)

    const empty = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(token)
      .json({ productId: id, serials: [] })
    empty.assertStatus(422)

    const product = await client.get(`/api/v1/products/${id}`).bearerToken(token)
    assert.equal((product.body() as any).data.quantity, 1)
  })

  test('adding to existing stock needs stock.adjust, new products need stock.create', async ({
    client,
  }) => {
    const admin = await tokenFor(
      await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    )
    const created = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(admin)
      .json({ product: newFeeder, quantity: 1 })
    const id = (created.body() as any).data.id

    const adjuster = await tokenFor(
      await createUser({
        email: 'j@example.com',
        password: 'CorrectHorse123',
        permissions: ['stock.view', 'stock.adjust'],
      })
    )
    const ok = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(adjuster)
      .json({ productId: id, serials: ['X-1'] })
    ok.assertStatus(200)
    const denied = await client
      .post('/api/v1/products/bulk-add')
      .bearerToken(adjuster)
      .json({ product: { ...newFeeder, barcode: 'OTHER' }, serials: ['X-2'] })
    denied.assertStatus(403)
  })

  test('categories list, filter and search', async ({ client, assert }) => {
    const token = await tokenFor(
      await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    )
    const base = { costPrice: 0, customerPrice: 0, reorderLevel: 0, leadTimeDays: 0, quantity: 0 }
    await client
      .post('/api/v1/products')
      .bearerToken(token)
      .json({ ...base, barcode: '1', name: 'A', category: 'Feeders' })
    await client
      .post('/api/v1/products')
      .bearerToken(token)
      .json({ ...base, barcode: '2', name: 'B', category: ' feeders ' })
    await client
      .post('/api/v1/products')
      .bearerToken(token)
      .json({ ...base, barcode: '3', name: 'C', category: 'Nozzles' })
    await client
      .post('/api/v1/products')
      .bearerToken(token)
      .json({ ...base, barcode: '4', name: 'D' })

    const list = await client.get('/api/v1/products/categories').bearerToken(token)
    assert.lengthOf((list.body() as any).data, 2)

    const filtered = await client.get('/api/v1/products?category=Feeders').bearerToken(token)
    assert.deepEqual(
      (filtered.body() as any).data.map((p: any) => p.name),
      ['A', 'B']
    )
    const searched = await client.get('/api/v1/products?q=nozz').bearerToken(token)
    assert.deepEqual(
      (searched.body() as any).data.map((p: any) => p.name),
      ['C']
    )

    const product = (filtered.body() as any).data[1]
    const cleared = await client
      .put(`/api/v1/products/${product.id}`)
      .bearerToken(token)
      .json({ category: '' })
    cleared.assertStatus(200)
    assert.isNull((cleared.body() as any).data.category)
  })
})
