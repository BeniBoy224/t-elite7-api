import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { createUser, tokenFor } from '../helpers.js'

async function login(client: any, email: string, password: string) {
  const response = await client.post('/api/v1/auth/login').json({ email, password })
  return response.body().data.token as string
}

test.group('Elite7 API', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('rejects requests without a token', async ({ client }) => {
    const response = await client.get('/api/v1/products')
    response.assertStatus(401)
  })

  test('rejects a wrong password with a generic message', async ({ client }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    const response = await client
      .post('/api/v1/auth/login')
      .json({ email: 'a@example.com', password: 'nope' })
    response.assertStatus(400)
    response.assertBodyContains({ errors: [{ message: 'Invalid email or password' }] })
  })

  test('staff cannot manage users', async ({ client }) => {
    await createUser({ email: 's@example.com', password: 'CorrectHorse123', role: 'staff' })
    const token = await login(client, 's@example.com', 'CorrectHorse123')
    const response = await client.get('/api/v1/users').bearerToken(token)
    response.assertStatus(403)
  })

  test('staff can read user names but not emails', async ({ client, assert }) => {
    await createUser({ email: 's@example.com', password: 'CorrectHorse123', role: 'staff' })
    await createUser({
      email: 'a@example.com',
      password: 'CorrectHorse123',
      role: 'admin',
      fullName: 'Amy Admin',
    })
    await createUser({
      email: 'gone@example.com',
      password: 'CorrectHorse123',
      role: 'staff',
      isActive: false,
    })
    const token = await login(client, 's@example.com', 'CorrectHorse123')
    const response = await client.get('/api/v1/users/names').bearerToken(token)
    response.assertStatus(200)
    const names = (response.body() as any).data
    assert.deepEqual(
      names.map((n: any) => n.name),
      ['Amy Admin', 's@example.com']
    )
    assert.notProperty(names[0], 'email')
  })

  test('stock check out, tracker timeline and low stock reminder', async ({ client, assert }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    const token = await login(client, 'a@example.com', 'CorrectHorse123')

    const created = await client.post('/api/v1/products').bearerToken(token).json({
      barcode: '123456',
      name: 'Controller PCB',
      costPrice: 10.25,
      customerPrice: 20,
      quantity: 3,
      reorderLevel: 2,
      leadTimeDays: 84,
      serialNumber: 'SN-1',
    })
    created.assertStatus(201)
    assert.equal((created.body() as any).data.costPrice, 10.25)

    const out = await client
      .post('/api/v1/stock/check-out')
      .bearerToken(token)
      .json({ barcode: '123456', quantity: 2, personName: 'Jo' })
    out.assertStatus(200)
    assert.equal(out.body().data.product.quantity, 1)

    const tooMany = await client
      .post('/api/v1/stock/check-out')
      .bearerToken(token)
      .json({ barcode: '123456', quantity: 5, personName: 'Jo' })
    tooMany.assertStatus(422)

    const units = await client.get('/api/v1/units?q=SN-1').bearerToken(token)
    const unitId = (units.body() as any).data[0].id
    const broken = await client
      .post(`/api/v1/units/${unitId}/status`)
      .bearerToken(token)
      .json({ status: 'broken', notes: 'Dead on arrival' })
    broken.assertStatus(200)

    const timeline = await client.get('/api/v1/units/serial/SN-1/timeline').bearerToken(token)
    assert.deepEqual(
      timeline.body().data.events.map((e: any) => e.eventType),
      ['created', 'status_change']
    )

    const reminders = await client.get('/api/v1/reminders/low-stock').bearerToken(token)
    assert.equal(reminders.body().data[0].product.barcode, '123456')
    // 1 on the shelf went broken, but Jo still has 2 checked out (not used),
    // so it is low rather than out of stock.
    assert.equal(reminders.body().data[0].urgency, 'low')
    assert.include(reminders.body().data[0].reason, '2 checked out')

    const csv = await client.get('/api/v1/exports/stock.csv').bearerToken(token)
    csv.assertStatus(200)
    assert.include(csv.text(), 'Controller PCB')
  })

  test('a product can have several pictures', async ({ client, assert }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    const token = await login(client, 'a@example.com', 'CorrectHorse123')
    const created = await client.post('/api/v1/products').bearerToken(token).json({
      barcode: 'IMG-1',
      name: 'Pictured PCB',
      costPrice: 1,
      customerPrice: 2,
      quantity: 1,
      reorderLevel: 0,
      leadTimeDays: 7,
    })
    const id = (created.body() as any).data.id

    // A real 2x2 PNG.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGM8wcDAwMDAxMDAwMDAAAAKUgDMUCehPAAAAABJRU5ErkJggg==',
      'base64'
    )
    const first = await client
      .post(`/api/v1/products/${id}/images`)
      .bearerToken(token)
      .file('image', png, { filename: 'a.png' })
    first.assertStatus(200)
    const second = await client
      .post(`/api/v1/products/${id}/images`)
      .bearerToken(token)
      .file('image', png, { filename: 'b.png' })
    const ids = (second.body() as any).data.imageIds as number[]
    assert.lengthOf(ids, 2)
    assert.isTrue((second.body() as any).data.hasImage)

    const picture = await client.get(`/api/v1/products/${id}/images/${ids[1]}`).bearerToken(token)
    picture.assertStatus(200)
    picture.assertHeader('content-type', 'image/png')

    const removed = await client
      .delete(`/api/v1/products/${id}/images/${ids[0]}`)
      .bearerToken(token)
    assert.deepEqual((removed.body() as any).data.imageIds, [ids[1]])

    const last = await client.delete(`/api/v1/products/${id}/images/${ids[1]}`).bearerToken(token)
    assert.deepEqual((last.body() as any).data.imageIds, [])
    assert.isFalse((last.body() as any).data.hasImage)
  })
})

test.group('Pick lists', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('suppliers and manufacturers list each name once, sorted', async ({ client, assert }) => {
    const user = await createUser({
      email: 'lists@example.com',
      password: 'CorrectHorse123',
      role: 'staff',
    })
    const token = await tokenFor(user)
    const product = (barcode: string, supplier: string | null) =>
      client.post('/api/v1/products').bearerToken(token).json({
        barcode,
        name: barcode,
        supplier,
        quantity: 0,
        costPrice: 1,
        customerPrice: 2,
        reorderLevel: 0,
        leadTimeDays: 7,
      })
    for (const [code, supplier] of [
      ['P1', 'RS Components'],
      ['P2', 'farnell'],
      ['P3', 'rs components '],
      ['P4', null],
      ['P5', '  '],
    ] as const) {
      const created = await product(code, supplier)
      created.assertStatus(201)
    }
    const suppliers = await client.get('/api/v1/products/suppliers').bearerToken(token)
    suppliers.assertStatus(200)
    assert.deepEqual((suppliers.body() as any).data, ['farnell', 'RS Components'])

    const customer = await client
      .post('/api/v1/customers')
      .bearerToken(token)
      .json({ name: 'Acme' })
    customer.assertStatus(201)
    const customerId = (customer.body() as any).data.id
    for (const [name, manufacturer] of [
      ['M1', 'Siemens'],
      ['M2', 'ABB'],
      ['M3', 'siemens'],
    ]) {
      const created = await client
        .post('/api/v1/assets')
        .bearerToken(token)
        .json({ name, manufacturer, customerId })
      created.assertStatus(201)
    }
    const makers = await client.get('/api/v1/assets/manufacturers').bearerToken(token)
    makers.assertStatus(200)
    assert.deepEqual((makers.body() as any).data, ['ABB', 'Siemens'])
  })
})
