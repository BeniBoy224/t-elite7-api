import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import { createUser } from '../helpers.js'
import Customer from '#models/customer'
import Job from '#models/job'
import MaintenancePlan from '#models/maintenance_plan'
import { generateDueJobs } from '#services/maintenance_service'

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGM8wcDAwMDAxMDAwMDAAAAKUgDMUCehPAAAAABJRU5ErkJggg=='

async function login(client: any, email: string, password: string) {
  const response = await client.post('/api/v1/auth/login').json({ email, password })
  return (response.body() as any).data.token as string
}

const day = (offset: number) => DateTime.utc().startOf('day').plus({ days: offset }).toISODate()!

async function setup(client: any) {
  await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
  const engineer = await createUser({
    email: 'e@example.com',
    password: 'CorrectHorse123',
    role: 'staff',
    fullName: 'Eve Engineer',
  })
  const customer = await Customer.create({ name: 'Acme Boards' })
  const admin = await login(client, 'a@example.com', 'CorrectHorse123')
  const token = await login(client, 'e@example.com', 'CorrectHorse123')
  return { engineer, customer, admin, token }
}

async function finishJob(client: any, token: string, jobId: number) {
  ;(
    await client
      .put(`/api/v1/jobs/${jobId}/sheet`)
      .bearerToken(token)
      .json({
        answers: {
          work_carried_out: 'Serviced',
          machine_condition: 'Good',
          hours_on_site: '2.5',
          tested_working: 'Yes',
        },
        signature: PNG,
        signedByName: 'Customer',
        complete: true,
      })
  ).assertStatus(200)
  ;(await client.post(`/api/v1/jobs/${jobId}/complete`).bearerToken(token)).assertStatus(200)
}

test.group('Assets and planned maintenance', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('an asset keeps its details and its service history', async ({ client, assert }) => {
    const { customer, token, engineer } = await setup(client)

    const created = await client.post('/api/v1/assets').bearerToken(token).json({
      customerId: customer.id,
      name: 'Pick and place 1',
      manufacturer: 'Yamaha',
      model: 'YSM20',
      serialNumber: 'Y-123',
      assetTag: 'E7-0001',
      installDate: '2024-03-01',
      warrantyExpires: '2099-03-01',
    })
    created.assertStatus(201)
    const asset = (created.body() as any).data
    assert.equal(asset.installDate, '2024-03-01')
    assert.equal(asset.status, 'active')
    assert.isTrue(asset.underWarranty)

    // Asset tags are unique
    const dup = await client
      .post(`/api/v1/customers/${customer.id}/machines`)
      .bearerToken(token)
      .json({ name: 'Other', assetTag: 'e7-0001' })
    dup.assertStatus(422)

    const job = await client
      .post('/api/v1/jobs')
      .bearerToken(token)
      .json({
        title: 'Repair feeder',
        jobType: 'fix',
        customerId: customer.id,
        machineId: asset.id,
        userIds: [engineer.id],
      })
    await finishJob(client, token, (job.body() as any).data.id)

    const list = await client.get('/api/v1/assets?q=yamaha').bearerToken(token)
    assert.equal((list.body() as any).data.length, 1)
    assert.equal((list.body() as any).data[0].jobs, 1)
    assert.isNotNull((list.body() as any).data[0].lastServiceAt)

    const show = await client.get(`/api/v1/assets/${asset.id}`).bearerToken(token)
    show.assertStatus(200)
    const d = (show.body() as any).data
    assert.equal(d.customerName, 'Acme Boards')
    assert.equal(d.history.length, 1)
    assert.equal(d.history[0].status, 'completed')
    assert.equal(d.history[0].sheet.signedByName, 'Customer')
    assert.isTrue(d.history[0].sheet.answers.some((a: any) => a.label === 'Hours on site'))

    // Staff cannot delete an asset
    ;(await client.delete(`/api/v1/assets/${asset.id}`).bearerToken(token)).assertStatus(403)
  })

  test('a plan makes the job for each visit automatically, one at a time', async ({
    client,
    assert,
  }) => {
    const { customer, token, engineer } = await setup(client)
    const asset = (
      await client
        .post(`/api/v1/customers/${customer.id}/machines`)
        .bearerToken(token)
        .json({ name: 'Reflow oven' })
    ).body().data

    // First visit in 30 days, job made 14 days before: nothing yet.
    const created = await client
      .post('/api/v1/maintenance')
      .bearerToken(token)
      .json({
        machineId: asset.id,
        title: 'Quarterly PPM',
        intervalValue: 3,
        intervalUnit: 'month',
        nextDue: day(30),
        leadDays: 14,
        userIds: [engineer.id],
      })
    created.assertStatus(201)
    const plan = (created.body() as any).data
    assert.isNull(plan.createdJob)
    assert.equal(plan.state, 'scheduled')
    assert.equal(
      await Job.query()
        .count('* as n')
        .then((r) => Number(r[0].$extras.n)),
      0
    )

    // Bring the visit inside the lead time: the scheduler makes the job.
    await MaintenancePlan.query()
      .where('id', plan.id)
      .update({ next_due: day(10) })
    const made = await generateDueJobs()
    assert.equal(made.length, 1)
    const job = await Job.query().preload('people').firstOrFail()
    assert.equal(job.planId, plan.id)
    assert.equal(job.machineId, asset.id)
    assert.equal(job.scheduledFor?.toISODate(), day(10))
    assert.deepEqual(
      job.people.map((p) => p.id),
      [engineer.id]
    )

    // The plan moved on three months; running again makes nothing new.
    const after = await MaintenancePlan.findOrFail(plan.id)
    assert.equal(
      after.nextDue.toISODate(),
      DateTime.fromISO(day(10)).plus({ months: 3 }).toISODate()
    )
    assert.equal((await generateDueJobs()).length, 0)

    // "Make next visit now" is refused while a job is open...
    ;(await client.post(`/api/v1/maintenance/${plan.id}/generate`).bearerToken(token)).assertStatus(
      422
    )

    // ...and works once it is completed.
    await finishJob(client, token, job.id)
    const forced = await client.post(`/api/v1/maintenance/${plan.id}/generate`).bearerToken(token)
    forced.assertStatus(200)
    assert.isNotNull((forced.body() as any).data.createdJob)

    const list = await client.get('/api/v1/maintenance').bearerToken(token)
    assert.equal((list.body() as any).data[0].lastCompleted.id, job.id)
    assert.equal((list.body() as any).data[0].openJob.id, (forced.body() as any).data.createdJob.id)

    const upcoming = await client.get('/api/v1/maintenance/upcoming?days=400').bearerToken(token)
    assert.isAtLeast((upcoming.body() as any).data.length, 4)

    const jobs = await client.get(`/api/v1/jobs?planId=${plan.id}`).bearerToken(token)
    assert.equal((jobs.body() as any).meta.total, 2)
  })

  test('an overdue plan skips missed visits and paused plans make nothing', async ({
    client,
    assert,
  }) => {
    const { customer, token } = await setup(client)
    const asset = (
      await client
        .post(`/api/v1/customers/${customer.id}/machines`)
        .bearerToken(token)
        .json({ name: 'Wave solder' })
    ).body().data

    const res = await client
      .post('/api/v1/maintenance')
      .bearerToken(token)
      .json({
        machineId: asset.id,
        title: 'Weekly check',
        intervalValue: 1,
        intervalUnit: 'week',
        nextDue: day(-20),
        leadDays: 0,
      })
    const plan = (res.body() as any).data
    // Made straight away for the missed date, then moved to the next date from today.
    assert.isNotNull(plan.createdJob)
    assert.equal(plan.state, 'overdue')
    const stored = await MaintenancePlan.findOrFail(plan.id)
    assert.isTrue(stored.nextDue >= DateTime.utc().startOf('day'))

    const paused = await client
      .post('/api/v1/maintenance')
      .bearerToken(token)
      .json({
        machineId: asset.id,
        title: 'Paused plan',
        intervalValue: 1,
        intervalUnit: 'month',
        nextDue: day(1),
        isActive: false,
      })
    assert.isNull((paused.body() as any).data.createdJob)
    assert.equal((paused.body() as any).data.state, 'paused')
  })

  test('the reports overview adds up jobs, people, parts and plans', async ({ client, assert }) => {
    const { customer, token, admin, engineer } = await setup(client)
    await client.post('/api/v1/products').bearerToken(admin).json({
      barcode: 'FUSE-1',
      name: 'Fuse',
      costPrice: 1.5,
      customerPrice: 3,
      quantity: 10,
      reorderLevel: 1,
      leadTimeDays: 7,
    })
    const job = await client
      .post('/api/v1/jobs')
      .bearerToken(token)
      .json({
        title: 'Fix',
        jobType: 'fix',
        customerId: customer.id,
        userIds: [engineer.id],
      })
    const jobId = (job.body() as any).data.id
    ;(
      await client
        .post(`/api/v1/jobs/${jobId}/parts`)
        .bearerToken(token)
        .json({ barcode: 'FUSE-1', quantity: 4 })
    ).assertStatus(201)
    await finishJob(client, token, jobId)

    ;(
      await client.post('/api/v1/users').bearerToken(admin).json({
        email: 'pc@example.com',
        password: 'CorrectHorse123',
        fullName: 'Workshop PC',
        accountType: 'shared_pc',
      })
    ).assertStatus(201)

    const res = await client.get('/api/v1/reports/overview').bearerToken(token)
    res.assertStatus(200)
    const r = (res.body() as any).data
    assert.equal(r.jobs.completed, 1)
    assert.equal(r.jobs.created, 1)
    assert.equal(r.parts.totalItems, 4)
    assert.equal(r.parts.totalCost, 6)
    assert.equal(r.parts.top[0].name, 'Fuse')
    assert.equal(r.stock.unitsOnHand, 6)
    assert.equal(r.stock.stockCost, 9)
    // Only engineers: no admins and no shared PC sign-ins.
    assert.deepEqual(
      r.engineers.map((e: any) => e.name),
      ['Eve Engineer']
    )
    const eve = r.engineers.find((e: any) => e.userId === engineer.id)
    assert.equal(eve.completedJobs, 1)
    assert.equal(eve.hoursOnSite, 2.5)
    assert.equal(eve.partsFitted, 4)
    assert.equal(r.customers[0].name, 'Acme Boards')
    assert.isAtLeast(r.jobs.weekly.length, 13)

    ;(
      await client.get('/api/v1/reports/overview?from=2026-02-01&to=2026-01-01').bearerToken(token)
    ).assertStatus(422)

    const csv = await client.get('/api/v1/exports/jobs.csv').bearerToken(token)
    csv.assertStatus(200)
    assert.include(csv.text(), 'Fix')
  })
})
