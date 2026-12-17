import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import Customer from '#models/customer'

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGM8wcDAwMDAxMDAwMDAAAAKUgDMUCehPAAAAABJRU5ErkJggg=='

async function login(client: any, email: string, password: string) {
  const response = await client.post('/api/v1/auth/login').json({ email, password })
  return response.body().data.token as string
}

test.group('Jobs', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('a job uses parts from stock, needs a signed sheet and then locks', async ({
    client,
    assert,
  }) => {
    await User.create({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    const engineer = await User.create({
      email: 'e@example.com',
      password: 'CorrectHorse123',
      role: 'staff',
      fullName: 'Eve Engineer',
    })
    const customer = await Customer.create({ name: 'Acme Boards' })
    const admin = await login(client, 'a@example.com', 'CorrectHorse123')
    const token = await login(client, 'e@example.com', 'CorrectHorse123')

    await client.post('/api/v1/products').bearerToken(admin).json({
      barcode: 'FUSE-1',
      name: 'Fuse',
      costPrice: 1,
      customerPrice: 2,
      quantity: 10,
      reorderLevel: 1,
      leadTimeDays: 7,
    })
    await client.post('/api/v1/products').bearerToken(admin).json({
      barcode: 'PCB-1',
      name: 'Main PCB',
      costPrice: 1,
      customerPrice: 2,
      quantity: 1,
      reorderLevel: 0,
      leadTimeDays: 7,
      serialNumber: 'SN-9',
    })

    const created = await client
      .post('/api/v1/jobs')
      .bearerToken(token)
      .json({
        title: 'Annual service',
        jobType: 'service',
        customerId: customer.id,
        scheduledFor: '2026-12-20',
        userIds: [engineer.id],
      })
    created.assertStatus(201)
    const job = (created.body() as any).data
    assert.equal(job.reference, `JOB-000${job.id}`)
    assert.deepEqual(job.people, [{ id: engineer.id, name: 'Eve Engineer' }])
    assert.equal(job.scheduledFor, '2026-12-20')

    const fuses = await client
      .post(`/api/v1/jobs/${job.id}/parts`)
      .bearerToken(token)
      .json({ barcode: 'FUSE-1', quantity: 3 })
    fuses.assertStatus(201)
    assert.equal((fuses.body() as any).data.status, 'in_progress')

    const pcb = await client
      .post(`/api/v1/jobs/${job.id}/parts`)
      .bearerToken(token)
      .json({ barcode: 'SN-9' })
    pcb.assertStatus(201)
    const parts = (pcb.body() as any).data.parts
    assert.lengthOf(parts, 2)
    assert.equal(parts[1].serialNumber, 'SN-9')

    const stock = await client.get('/api/v1/products?q=Fuse').bearerToken(token)
    assert.equal((stock.body() as any).data[0].quantity, 7)
    const unit = await client.get('/api/v1/units?q=SN-9').bearerToken(token)
    assert.equal((unit.body() as any).data[0].status, 'at_customer')

    // Taking the fuses off puts them back.
    const removed = await client
      .delete(`/api/v1/jobs/${job.id}/parts/${parts[0].id}`)
      .bearerToken(token)
    removed.assertStatus(200)
    const after = await client.get('/api/v1/products?q=Fuse').bearerToken(token)
    assert.equal((after.body() as any).data[0].quantity, 10)

    // Cannot complete before the sheet is finished.
    const early = await client.post(`/api/v1/jobs/${job.id}/complete`).bearerToken(token)
    early.assertStatus(422)

    const unsigned = await client
      .put(`/api/v1/jobs/${job.id}/sheet`)
      .bearerToken(token)
      .json({ answers: { work_carried_out: 'Cleaned' }, complete: true })
    unsigned.assertStatus(422)

    const signed = await client
      .put(`/api/v1/jobs/${job.id}/sheet`)
      .bearerToken(token)
      .json({
        answers: {
          work_carried_out: 'Cleaned and replaced PCB',
          machine_condition: 'Good',
          hours_on_site: '2.5',
          tested_working: 'Yes',
        },
        signature: PNG,
        signedByName: 'Carl Customer',
        complete: true,
      })
    signed.assertStatus(200)
    assert.isTrue((signed.body() as any).data.sheet.hasSignature)

    const sig = await client.get(`/api/v1/jobs/${job.id}/signature`).bearerToken(token)
    sig.assertStatus(200)
    sig.assertHeader('content-type', 'image/png')

    const done = await client.post(`/api/v1/jobs/${job.id}/complete`).bearerToken(token)
    done.assertStatus(200)
    assert.equal((done.body() as any).data.status, 'completed')
    assert.equal((done.body() as any).data.completedByName, 'Eve Engineer')

    // Locked.
    const locked = await client
      .post(`/api/v1/jobs/${job.id}/parts`)
      .bearerToken(token)
      .json({ barcode: 'FUSE-1' })
    locked.assertStatus(422)

    const mine = await client.get(`/api/v1/jobs?userId=${engineer.id}`).bearerToken(token)
    assert.lengthOf((mine.body() as any).data, 1)

    // Only an admin can reopen.
    const notAllowed = await client.post(`/api/v1/jobs/${job.id}/reopen`).bearerToken(token)
    notAllowed.assertStatus(403)
    const reopened = await client.post(`/api/v1/jobs/${job.id}/reopen`).bearerToken(admin)
    reopened.assertStatus(200)
  })
})
