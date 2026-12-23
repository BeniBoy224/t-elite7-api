import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { createUser, login, tokenFor } from '../helpers.js'
import Customer from '#models/customer'
import Job from '#models/job'
import Product from '#models/product'
import { generateDueJobs } from '#services/maintenance_service'
import { sendJobReminders, sendLowStockAlerts } from '#services/notification_service'
import { backgroundDone, checkReceipts, expo, type ExpoResult } from '#services/push_service'

const PASSWORD = 'CorrectHorse123'
const API = '/api/v1'
const phone = (name: string) => `ExponentPushToken[${name}]`

let sent: { to: string; title: string; body: string; data: { url: string; userId: number } }[] = []
let answer: (to: string, n: number) => ExpoResult

/** Titles sent to a phone since the last call to `sent = []`. */
const to = (name: string) => sent.filter((m) => m.to === phone(name)).map((m) => m.title)

async function person(client: any, name: string, extra: Record<string, unknown> = {}) {
  const user = await createUser({
    email: `${name}@example.com`,
    password: PASSWORD,
    fullName: name,
    role: 'staff',
    ...extra,
  })
  const token = await tokenFor(user)
  const response = await client
    .put(`${API}/push/device`)
    .bearerToken(token)
    .json({ token: phone(name), platform: 'ios' })
  response.assertStatus(200)
  return { user, token }
}

test.group('Push notifications', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  group.each.setup(() => {
    const original = { ...expo }
    sent = []
    answer = (_to, n) => ({ status: 'ok', id: `ticket-${n}` })
    let count = 0
    expo.send = async (messages) => {
      sent.push(...messages)
      return messages.map((m) => answer(m.to, ++count))
    }
    expo.receipts = async () => ({})
    return async () => {
      await backgroundDone()
      Object.assign(expo, original)
    }
  })

  test('job news goes to the people on the job, not to whoever did it', async ({
    client,
    assert,
  }) => {
    const boss = await person(client, 'boss', { role: 'admin' })
    const eve = await person(client, 'eve')
    const sam = await person(client, 'sam')
    const customer = await Customer.create({ name: 'Acme Boards' })

    const created = await client
      .post(`${API}/jobs`)
      .bearerToken(boss.token)
      .json({
        title: 'Fit feeder',
        jobType: 'fix',
        customerId: customer.id,
        scheduledFor: '2027-01-05',
        userIds: [boss.user.id, eve.user.id],
      })
    created.assertStatus(201)
    const id = (created.body() as any).data.id
    await backgroundDone()
    assert.lengthOf(sent, 1)
    assert.equal(sent[0].to, phone('eve'))
    assert.equal(sent[0].body, 'Fit feeder for Acme Boards, Tue 5 Jan')
    assert.deepEqual(sent[0].data, { url: `/jobs/${id}`, userId: eve.user.id })

    // Saving with nothing changed is not news.
    const edit = async (body: Record<string, unknown>) => {
      sent = []
      const response = await client.put(`${API}/jobs/${id}`).bearerToken(boss.token).json(body)
      response.assertStatus(200)
      await backgroundDone()
    }
    await edit({ title: 'Fit feeder', scheduledFor: '2027-01-05' })
    assert.lengthOf(sent, 0)

    await edit({ scheduledFor: '2027-01-06' })
    assert.deepEqual(to('eve'), [`JOB-${String(id).padStart(4, '0')} has new dates`])

    await edit({ userIds: [sam.user.id] })
    assert.match(to('eve')[0], /no longer yours/)
    assert.match(to('sam')[0], /^New job/)
    assert.lengthOf(sent, 2)

    sent = []
    const removed = await client.delete(`${API}/jobs/${id}`).bearerToken(boss.token)
    removed.assertStatus(204)
    await backgroundDone()
    assert.lengthOf(sent, 1)
    assert.match(to('sam')[0], /was deleted/)
  })

  test('completing and reopening tells the others and the creator', async ({ client, assert }) => {
    const boss = await person(client, 'boss', { role: 'admin' })
    const eve = await person(client, 'eve')
    const customer = await Customer.create({ name: 'Acme Boards' })
    const job = await Job.create({
      title: 'Service',
      jobType: 'service',
      status: 'in_progress',
      customerId: customer.id,
      customerName: customer.name,
      createdBy: boss.user.id,
      sheetCompletedAt: DateTime.utc(),
      signaturePath: 'signed.png',
    })
    await job.related('people').attach([eve.user.id])

    const done = await client.post(`${API}/jobs/${job.id}/complete`).bearerToken(eve.token)
    done.assertStatus(200)
    await backgroundDone()
    assert.lengthOf(sent, 1)
    assert.match(to('boss')[0], /completed/)

    sent = []
    const reopened = await client.post(`${API}/jobs/${job.id}/reopen`).bearerToken(boss.token)
    reopened.assertStatus(200)
    await backgroundDone()
    assert.lengthOf(sent, 1)
    assert.match(to('eve')[0], /reopened/)
  })

  test('planned maintenance tells the people put on the visit', async ({ client, assert }) => {
    const boss = await person(client, 'boss', { role: 'admin' })
    const eve = await person(client, 'eve')
    const customer = await Customer.create({ name: 'Acme Boards' })
    const machine = await client
      .post(`${API}/customers/${customer.id}/machines`)
      .bearerToken(boss.token)
      .json({ name: 'Oven' })
    const plan = await client
      .post(`${API}/maintenance`)
      .bearerToken(boss.token)
      .json({
        machineId: (machine.body() as any).data.id,
        title: 'Yearly service',
        intervalValue: 1,
        intervalUnit: 'year',
        nextDue: DateTime.utc().plus({ days: 30 }).toISODate(),
        leadDays: 14,
        userIds: [eve.user.id],
      })
    plan.assertStatus(201)
    await backgroundDone()
    assert.lengthOf(sent, 0)

    await db.from('maintenance_plans').update({ next_due: DateTime.utc().toISODate() })
    await generateDueJobs()
    await backgroundDone()
    assert.lengthOf(sent, 1)
    assert.match(to('eve')[0], /^New job/)
  })

  test('reminders go by UK time and only once', async ({ client, assert }) => {
    const eve = await person(client, 'eve')
    const make = async (title: string, from: string, until?: string, status = 'open') => {
      const job = await Job.create({
        title,
        jobType: 'fix',
        status,
        customerName: 'Acme Boards',
        scheduledFor: DateTime.fromISO(from, { zone: 'utc' }),
        scheduledUntil: until ? DateTime.fromISO(until, { zone: 'utc' }) : null,
      })
      await job.related('people').attach([eve.user.id])
    }
    await make('Next day', '2027-07-06')
    await make('Ended', '2027-07-01', '2027-07-04')
    await make('Still on', '2027-07-04', '2027-07-08')
    await make('Finished', '2027-07-04', undefined, 'completed')
    const at = (time: string) =>
      sendJobReminders(DateTime.fromISO(`2027-07-05T${time}Z`) as DateTime<true>)

    // July is an hour ahead of UTC: 06:59 UTC is 07:59 in the UK.
    await at('06:59:00')
    assert.lengthOf(sent, 0)
    await at('07:00:00')
    await at('07:05:00')
    assert.deepEqual(to('eve'), ['Overdue: Ended'])

    sent = []
    await at('15:59:00')
    assert.lengthOf(sent, 0)
    await at('16:00:00')
    await at('16:05:00')
    assert.deepEqual(to('eve'), ['Tomorrow: Next day'])

    sent = []
    await db.from('push_sent').delete()
    await at('20:00:00')
    assert.lengthOf(sent, 0)
  })

  test('low stock is reported once until it recovers', async ({ client, assert }) => {
    await person(client, 'eve')
    await person(client, 'nostock', { role: undefined, permissions: ['jobs.view'] })
    const product = await Product.create({
      barcode: '1',
      name: 'Belt',
      quantity: 10,
      reorderLevel: 5,
    })
    const alertAt = async (quantity: number) => {
      sent = []
      await product.merge({ quantity }).save()
      await sendLowStockAlerts()
      await sendLowStockAlerts()
      return sent.map((m) => `${m.to} ${m.title}`)
    }
    assert.deepEqual(await alertAt(10), [])
    assert.deepEqual(await alertAt(5), [`${phone('eve')} Low stock: Belt`])
    assert.deepEqual(await alertAt(4), [])
    assert.deepEqual(await alertAt(0), [`${phone('eve')} Out of stock: Belt`])
    assert.deepEqual(await alertAt(3), [])
    assert.deepEqual(await alertAt(20), [])
    assert.deepEqual(await alertAt(5), [`${phone('eve')} Low stock: Belt`])
  })

  test('kinds can be turned off, and only allowed kinds are listed', async ({ client, assert }) => {
    const eve = await person(client, 'eve', { role: undefined, permissions: ['reminders.view'] })
    const list = await client.get(`${API}/push/settings`).bearerToken(eve.token)
    assert.deepEqual(
      (list.body() as any).data.map((k: any) => [k.key, k.on]),
      [['low_stock', true]]
    )
    const saved = await client
      .put(`${API}/push/settings`)
      .bearerToken(eve.token)
      .json({ settings: { low_stock: false, made_up: true } })
    saved.assertStatus(200)
    assert.isFalse((saved.body() as any).data[0].on)

    await Product.create({ barcode: '1', name: 'Belt', quantity: 0 })
    await sendLowStockAlerts()
    assert.lengthOf(sent, 0)
  })

  test('a phone stops getting them when its sign-in ends', async ({ client, assert }) => {
    const count = async () => {
      const rows = await db.from('push_devices').select('id')
      return rows.length
    }
    const eve = await person(client, 'eve')

    // Someone else signs in on the same phone: it is theirs now.
    const sam = await createUser({ email: 's@example.com', password: PASSWORD })
    const token = await login(client, 's@example.com', PASSWORD)
    const body = { token: phone('eve'), platform: 'android' }
    await client.put(`${API}/push/device`).bearerToken(token).json(body)
    assert.equal(await count(), 1)
    const owner = await db.from('push_devices').first()
    assert.equal(owner.user_id, sam.id)

    // An expired sign-in gets nothing, even though the row is still there.
    await Product.create({ barcode: '1', name: 'Belt', quantity: 0 })
    await db.from('auth_access_tokens').update({ expires_at: new Date(Date.now() - 1000) })
    await sendLowStockAlerts()
    assert.lengthOf(sent, 0)
    await db.from('auth_access_tokens').update({ expires_at: new Date(Date.now() + 60_000) })

    await client.post(`${API}/auth/logout`).bearerToken(token)
    assert.equal(await count(), 0)

    await client.put(`${API}/push/device`).bearerToken(eve.token).json(body)
    assert.equal(await count(), 1)
    const off = await client.delete(`${API}/push/device`).bearerToken(eve.token)
    off.assertStatus(204)
    assert.equal(await count(), 0)
  })

  test('phones that removed the app are forgotten', async ({ client, assert }) => {
    const eve = await person(client, 'eve')
    const sam = await person(client, 'sam')
    const gone: ExpoResult = {
      status: 'error',
      message: 'gone',
      details: { error: 'DeviceNotRegistered' },
    }
    const devices = async () => {
      const rows = await db.from('push_devices').select('token')
      return rows.map((d) => d.token)
    }

    // Told straight away.
    answer = () => gone
    const refused = await client.post(`${API}/push/test`).bearerToken(eve.token)
    refused.assertStatus(502)
    assert.deepEqual(await devices(), [phone('sam')])

    // Told later, by the receipt.
    answer = () => ({ status: 'ok', id: 'later' })
    const ok = await client.post(`${API}/push/test`).bearerToken(sam.token)
    ok.assertStatus(200)
    let asked: string[] = []
    expo.receipts = async (ids) => {
      asked = ids
      return { later: gone }
    }
    await checkReceipts()
    assert.deepEqual(asked, [])
    await checkReceipts(new Date(Date.now() + 16 * 60_000))
    assert.deepEqual(asked, ['later'])
    assert.deepEqual(await devices(), [])
  })

  test('a push failure never breaks the request', async ({ client }) => {
    const boss = await person(client, 'boss', { role: 'admin' })
    const eve = await person(client, 'eve')
    const customer = await Customer.create({ name: 'Acme Boards' })
    expo.send = async () => {
      throw new Error('offline')
    }
    const response = await client
      .post(`${API}/jobs`)
      .bearerToken(boss.token)
      .json({
        title: 'Fit feeder',
        jobType: 'fix',
        customerId: customer.id,
        userIds: [eve.user.id],
      })
    response.assertStatus(201)
    await backgroundDone()
  })

  test('registering needs a real push token', async ({ client }) => {
    const user = await createUser({ email: 'x@example.com', password: PASSWORD })
    const response = await client
      .put(`${API}/push/device`)
      .bearerToken(await tokenFor(user))
      .json({ token: 'https://example.com', platform: 'ios' })
    response.assertStatus(422)
  })
})
