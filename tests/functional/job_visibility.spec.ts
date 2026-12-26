import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { createUser, tokenFor } from '../helpers.js'
import Customer from '#models/customer'
import Job from '#models/job'
import Machine from '#models/machine'

const day = (offset: number) =>
  DateTime.now().setZone('Europe/London').plus({ days: offset }).toISODate()!

/** An office user who makes the job, an engineer on it, one not on it, and an admin. */
async function setup(client: any) {
  const password = 'CorrectHorse123'
  const make = (email: string, role: 'admin' | 'staff') =>
    createUser({ email, password, role, fullName: email.split('@')[0] })
  const office = await make('office@example.com', 'staff')
  const engineer = await make('engineer@example.com', 'staff')
  const other = await make('other@example.com', 'staff')
  const admin = await make('admin@example.com', 'admin')
  const customer = await Customer.create({ name: 'Acme Boards' })
  const machine = await Machine.create({
    customerId: customer.id,
    name: 'Line 1',
    status: 'active',
  })
  const tokens = {
    office: await tokenFor(office),
    engineer: await tokenFor(engineer),
    other: await tokenFor(other),
    admin: await tokenFor(admin),
  }
  const create = async (visibleFrom?: string | null) => {
    const response = await client
      .post('/api/v1/jobs')
      .bearerToken(tokens.office)
      .json({
        title: 'Annual service',
        jobType: 'service',
        customerId: customer.id,
        machineIds: [machine.id],
        userIds: [engineer.id],
        visibleFrom,
      })
    response.assertStatus(201)
    return (response.body() as any).data
  }
  const listed = async (token: string) => {
    const response = await client.get('/api/v1/jobs').bearerToken(token)
    response.assertStatus(200)
    return (response.body() as any).data.map((j: any) => j.id) as number[]
  }
  return { tokens, engineer, machine, create, listed }
}

test.group('Job show from date', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('hides the job from the people on it until the date', async ({ client, assert }) => {
    const { tokens, create, listed } = await setup(client)
    const job = await create(day(3))
    assert.equal(job.visibleFrom, day(3))

    assert.deepEqual(await listed(tokens.engineer), [])
    assert.deepEqual(await listed(tokens.office), [job.id])
    assert.deepEqual(await listed(tokens.admin), [job.id])
    assert.deepEqual(await listed(tokens.other), [job.id])

    // The day comes.
    await Job.query()
      .where('id', job.id)
      .update({ visible_from: day(0) })
    assert.deepEqual(await listed(tokens.engineer), [job.id])
  })

  test('shows straight away with no date', async ({ client, assert }) => {
    const { tokens, create, listed } = await setup(client)
    const job = await create()
    assert.isNull(job.visibleFrom)
    assert.deepEqual(await listed(tokens.engineer), [job.id])
  })

  test('cannot be reached any other way before the date', async ({ client, assert }) => {
    const { tokens, machine, create } = await setup(client)
    const job = await create(day(3))
    const t = tokens.engineer
    const url = `/api/v1/jobs/${job.id}`

    const refused = [
      await client.get(url).bearerToken(t),
      await client.put(url).bearerToken(t).json({ title: 'Changed' }),
      await client.post(`${url}/parts`).bearerToken(t).json({ barcode: 'X' }),
      await client.put(`${url}/sheet`).bearerToken(t).json({ answers: {} }),
      await client.get(`${url}/signature`).bearerToken(t),
      await client.post(`${url}/complete`).bearerToken(t),
    ]
    for (const response of refused) response.assertStatus(404)

    const asset = await client.get(`/api/v1/assets/${machine.id}`).bearerToken(t)
    assert.lengthOf((asset.body() as any).data.history, 0)
    assert.equal((asset.body() as any).data.openJobs, 0)
    const csv = await client.get('/api/v1/exports/jobs.csv').bearerToken(t)
    csv.assertStatus(200)
    assert.notInclude(csv.text(), 'Annual service')

    const seen = await client.get(`/api/v1/assets/${machine.id}`).bearerToken(tokens.office)
    assert.lengthOf((seen.body() as any).data.history, 1)
  })

  test('only the creator or full access can change the date', async ({ client, assert }) => {
    const { tokens, create, listed } = await setup(client)
    const job = await create()
    const put = async (token: string, body: Record<string, unknown>, status: number) => {
      const response = await client.put(`/api/v1/jobs/${job.id}`).bearerToken(token).json(body)
      response.assertStatus(status)
    }

    await put(tokens.engineer, { visibleFrom: day(5) }, 403)
    // Sending it back unchanged with another edit is fine.
    await put(tokens.engineer, { title: 'Service', visibleFrom: null }, 200)

    await put(tokens.office, { visibleFrom: day(5) }, 200)
    assert.deepEqual(await listed(tokens.engineer), [])
    // An edit that does not mention the date keeps it.
    await put(tokens.office, { title: 'Big service' }, 200)
    assert.deepEqual(await listed(tokens.engineer), [])

    await put(tokens.admin, { visibleFrom: null }, 200)
    assert.deepEqual(await listed(tokens.engineer), [job.id])
  })
})
