import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { createUser, tokenFor } from '../helpers.js'

async function login(client: any, email: string, password: string) {
  const response = await client.post('/api/v1/auth/login').json({ email, password })
  return (response.body() as any).data.token as string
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
    const names = (response.body() as any as any as any).data
    assert.deepEqual(
      names.map((n: any) => n.name),
      ['Amy Admin', 's@example.com']
    )
    assert.notProperty(names[0], 'email')
  })

  test('home summary counts only what is checked out to me', async ({ client, assert }) => {
    const user = await createUser({
      email: 'a@example.com',
      password: 'CorrectHorse123',
      role: 'admin',
      fullName: 'Amy Admin',
    })
    const token = await tokenFor(user)
    const p1 = await client.post('/api/v1/products').bearerToken(token).json({
      barcode: 'LOOSE',
      name: 'Fuse',
      costPrice: 1,
      customerPrice: 2,
      quantity: 10,
      reorderLevel: 0,
      leadTimeDays: 7,
    })
    p1.assertStatus(201)
    await client.post('/api/v1/products').bearerToken(token).json({
      barcode: 'SER',
      name: 'Board',
      costPrice: 1,
      customerPrice: 2,
      quantity: 1,
      reorderLevel: 0,
      leadTimeDays: 7,
      serialNumber: 'SN-9',
    })
    const outMe = await client
      .post('/api/v1/stock/check-out')
      .bearerToken(token)
      .json({ barcode: 'LOOSE', quantity: 3, personName: 'Amy Admin' })
    outMe.assertStatus(200)
    const outJo = await client
      .post('/api/v1/stock/check-out')
      .bearerToken(token)
      .json({ barcode: 'LOOSE', quantity: 4, personName: 'Jo' })
    outJo.assertStatus(200)
    await client
      .post('/api/v1/stock/check-in')
      .bearerToken(token)
      .json({ barcode: 'LOOSE', quantity: 1, personName: 'Amy Admin' })
    await client
      .post('/api/v1/stock/toggle')
      .bearerToken(token)
      .json({ serialNumber: 'SN-9', personName: 'Amy Admin' })

    const summary = await client.get('/api/v1/products/summary').bearerToken(token)
    summary.assertStatus(200)
    assert.equal((summary.body() as any).data.checkedOut, 7)
    assert.equal((summary.body() as any).data.myCheckedOut, 3)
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
    assert.equal((created.body() as any as any as any).data.costPrice, 10.25)

    // It has a serial number, so it cannot be checked out by quantity.
    const byQty = await client
      .post('/api/v1/stock/check-out')
      .bearerToken(token)
      .json({ barcode: '123456', quantity: 2, personName: 'Jo' })
    byQty.assertStatus(422)
    assert.include((byQty.body() as any as any as any).errors[0].message, 'Scan the serial number')

    const scanned = await client.get('/api/v1/scan/123456').bearerToken(token)
    assert.isTrue((scanned.body() as any as any as any).data.product.hasSerials)

    // Scanning the serial checks it out, scanning it again checks it back in.
    const out = await client
      .post('/api/v1/stock/toggle')
      .bearerToken(token)
      .json({ serialNumber: 'SN-1', personName: 'Jo' })
    out.assertStatus(200)
    assert.equal((out.body() as any).data.action, 'check_out')
    assert.equal((out.body() as any).data.unit.status, 'checked_out')
    assert.equal((out.body() as any).data.unit.heldBy, 'Jo')
    const back = await client
      .post('/api/v1/stock/toggle')
      .bearerToken(token)
      .json({ serialNumber: 'SN-1', personName: 'Jo' })
    back.assertStatus(200)
    assert.equal((back.body() as any).data.action, 'check_in')
    assert.equal((back.body() as any).data.unit.status, 'in_stock')

    const byQtyIn = await client
      .post('/api/v1/stock/check-in')
      .bearerToken(token)
      .json({ barcode: '123456', quantity: 1, personName: 'Jo' })
    byQtyIn.assertStatus(422)

    const unknown = await client
      .post('/api/v1/stock/toggle')
      .bearerToken(token)
      .json({ serialNumber: 'NOPE', personName: 'Jo' })
    unknown.assertStatus(404)

    const units = await client.get('/api/v1/units?q=SN-1').bearerToken(token)
    const unitId = (units.body() as any as any as any).data[0].id
    const broken = await client
      .post(`/api/v1/units/${unitId}/status`)
      .bearerToken(token)
      .json({ status: 'broken', notes: 'Dead on arrival' })
    broken.assertStatus(200)

    const timeline = await client.get('/api/v1/units/serial/SN-1/timeline').bearerToken(token)
    assert.deepEqual(
      (timeline.body() as any).data.events.map((e: any) => e.eventType),
      ['created', 'checked_out', 'checked_in', 'status_change']
    )

    const reminders = await client.get('/api/v1/reminders/low-stock').bearerToken(token)
    assert.equal((reminders.body() as any).data[0].product.barcode, '123456')
    // The serial-numbered one went broken, leaving 2: at the reorder level.
    assert.equal((reminders.body() as any).data[0].urgency, 'low')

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
    const id = (created.body() as any as any as any).data.id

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
    const ids = (second.body() as any as any as any).data.imageIds as number[]
    assert.lengthOf(ids, 2)
    assert.isTrue((second.body() as any as any as any).data.hasImage)

    const picture = await client.get(`/api/v1/products/${id}/images/${ids[1]}`).bearerToken(token)
    picture.assertStatus(200)
    picture.assertHeader('content-type', 'image/png')

    const removed = await client
      .delete(`/api/v1/products/${id}/images/${ids[0]}`)
      .bearerToken(token)
    assert.deepEqual((removed.body() as any as any as any).data.imageIds, [ids[1]])

    const last = await client.delete(`/api/v1/products/${id}/images/${ids[1]}`).bearerToken(token)
    assert.deepEqual((last.body() as any as any as any).data.imageIds, [])
    assert.isFalse((last.body() as any as any as any).data.hasImage)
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
    assert.deepEqual((suppliers.body() as any as any as any).data, ['farnell', 'RS Components'])

    const customer = await client
      .post('/api/v1/customers')
      .bearerToken(token)
      .json({ name: 'Acme' })
    customer.assertStatus(201)
    const customerId = (customer.body() as any as any as any).data.id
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
    assert.deepEqual((makers.body() as any as any as any).data, ['ABB', 'Siemens'])
  })
  test('bulk check in / out for one person, all or nothing', async ({ client, assert }) => {
    const user = await createUser({
      email: 'a@example.com',
      password: 'CorrectHorse123',
      role: 'admin',
    })
    const token = await tokenFor(user)
    const base = { costPrice: 1, customerPrice: 2, reorderLevel: 0, leadTimeDays: 7 }
    await client
      .post('/api/v1/products')
      .bearerToken(token)
      .json({ ...base, barcode: 'SCREW', name: 'Screws', quantity: 50 })
    await client
      .post('/api/v1/products')
      .bearerToken(token)
      .json({ ...base, barcode: 'FEED', name: 'Feeder', quantity: 1, serialNumber: 'F-1' })
    const feed = await client.get('/api/v1/scan/FEED').bearerToken(token)
    const f2 = await client
      .post('/api/v1/units')
      .bearerToken(token)
      .json({
        productId: (feed.body() as any).data.product.id,
        serialNumber: 'F-2',
        addToStock: true,
      })
    f2.assertStatus(201)

    const out = await client
      .post('/api/v1/stock/bulk')
      .bearerToken(token)
      .json({
        personName: 'Jo',
        items: [
          { serialNumber: 'F-1' },
          { serialNumber: 'F-2' },
          { barcode: 'SCREW', quantity: 10, action: 'check_out' },
        ],
      })
    out.assertStatus(200)
    assert.equal((out.body() as any).data.checkedOut, 12)

    // F-1 goes back in, F-2 is wrongly asked to go out again: nothing is booked.
    const bad = await client
      .post('/api/v1/stock/bulk')
      .bearerToken(token)
      .json({
        personName: 'Jo',
        items: [{ serialNumber: 'F-1' }, { serialNumber: 'F-2', action: 'check_out' }],
      })
    bad.assertStatus(422)
    assert.include((bad.body() as any).errors[0].message, 'F-2')
    const f1 = await client.get('/api/v1/scan/F-1').bearerToken(token)
    assert.equal((f1.body() as any).data.unit.status, 'checked_out')

    // A product with serials cannot go out by quantity, even in bulk.
    const byQty = await client
      .post('/api/v1/stock/bulk')
      .bearerToken(token)
      .json({ personName: 'Jo', items: [{ barcode: 'FEED', quantity: 1, action: 'check_out' }] })
    byQty.assertStatus(422)

    const back = await client
      .post('/api/v1/stock/bulk')
      .bearerToken(token)
      .json({
        personName: 'Jo',
        items: [
          { serialNumber: 'F-1' },
          { serialNumber: 'F-2' },
          { barcode: 'SCREW', quantity: 4, action: 'check_in' },
        ],
      })
    back.assertStatus(200)
    assert.equal((back.body() as any).data.checkedIn, 6)
    const screws = await client.get('/api/v1/scan/SCREW').bearerToken(token)
    assert.equal((screws.body() as any).data.product.quantity, 44)
    assert.equal((screws.body() as any).data.product.checkedOutQuantity, 6)
    assert.isFalse((screws.body() as any).data.product.hasSerials)

    // Checking out to a job puts the items on the job as Jo's parts.
    const customer = await client
      .post('/api/v1/customers')
      .bearerToken(token)
      .json({ name: 'Acme' })
    const job = await client
      .post('/api/v1/jobs')
      .bearerToken(token)
      .json({ title: 'Feeder swap', jobType: 'fix', customerId: (customer.body() as any).data.id })
    const jobId = (job.body() as any).data.id
    const toJob = await client
      .post('/api/v1/stock/bulk')
      .bearerToken(token)
      .json({
        personName: 'Jo',
        jobId,
        items: [{ serialNumber: 'F-1' }, { barcode: 'SCREW', quantity: 3, action: 'check_out' }],
      })
    toJob.assertStatus(200)
    assert.equal((toJob.body() as any).data.job.id, jobId)
    const onJob = await client.get(`/api/v1/jobs/${jobId}`).bearerToken(token)
    const parts = (onJob.body() as any).data.parts
    assert.lengthOf(parts, 2)
    assert.deepEqual(
      parts.map((p: any) => [p.serialNumber, p.quantity, p.personName]).sort(),
      [
        ['F-1', 1, 'Jo'],
        [null, 3, 'Jo'],
      ].sort()
    )
    assert.equal((onJob.body() as any).data.status, 'in_progress')
  })
})
