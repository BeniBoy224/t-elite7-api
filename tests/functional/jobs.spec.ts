import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import config from '@adonisjs/core/services/config'
import { createUser, tokenFor } from '../helpers.js'
import Customer from '#models/customer'

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGM8wcDAwMDAxMDAwMDAAAAKUgDMUCehPAAAAABJRU5ErkJggg=='

async function login(client: any, email: string, password: string) {
  const response = await client.post('/api/v1/auth/login').json({ email, password })
  return response.body().data.token as string
}

test.group('Jobs', (group) => {
  group.each.setup(() => testUtils.db().truncate())
  // These run with the service sheet on; the last one switches it off.
  group.each.setup(() => {
    const before = config.get('features.serviceSheet')
    config.set('features.serviceSheet', true)
    return () => config.set('features.serviceSheet', before)
  })

  test('a job uses parts from stock, needs a signed sheet and then locks', async ({
    client,
    assert,
  }) => {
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

    // Nothing is used yet: Eve had none checked out, so the fuses and the PCB
    // are checked out to her (off the shelf, but still counted as stock).
    const stock = await client.get('/api/v1/products?q=Fuse').bearerToken(token)
    assert.equal((stock.body() as any).data[0].quantity, 7)
    assert.equal((stock.body() as any).data[0].checkedOutQuantity, 3)
    assert.equal((stock.body() as any).data[0].totalQuantity, 10)
    assert.equal(parts[0].personName, 'Eve Engineer')
    assert.isFalse(parts[0].used)
    const unit = await client.get('/api/v1/units?q=SN-9').bearerToken(token)
    assert.equal((unit.body() as any).data[0].status, 'checked_out')

    // Taking the fuses off leaves them with Eve; checking them in puts them back.
    const removed = await client
      .delete(`/api/v1/jobs/${job.id}/parts/${parts[0].id}`)
      .bearerToken(token)
    removed.assertStatus(200)
    const still = await client.get('/api/v1/products?q=Fuse').bearerToken(token)
    assert.equal((still.body() as any).data[0].checkedOutQuantity, 3)
    await client
      .post('/api/v1/stock/check-in')
      .bearerToken(token)
      .json({ barcode: 'FUSE-1', quantity: 3, personName: 'Eve Engineer' })
    const after = await client.get('/api/v1/products?q=Fuse').bearerToken(token)
    assert.equal((after.body() as any).data[0].quantity, 10)
    assert.equal((after.body() as any).data[0].checkedOutQuantity, 0)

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
    assert.isTrue((done.body() as any).data.parts[0].used)
    const fitted = await client.get('/api/v1/units?q=SN-9').bearerToken(token)
    assert.equal((fitted.body() as any).data[0].status, 'at_customer')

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

  test('checked-out stock only counts as used once its job is completed', async ({
    client,
    assert,
  }) => {
    await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    await createUser({
      email: 'e@example.com',
      password: 'CorrectHorse123',
      role: 'staff',
      fullName: 'Eve Engineer',
    })
    const customer = await Customer.create({ name: 'Acme Boards' })
    const token = await login(client, 'e@example.com', 'CorrectHorse123')

    const created = await client.post('/api/v1/products').bearerToken(token).json({
      barcode: 'BELT-1',
      name: 'Drive belt',
      costPrice: 5,
      customerPrice: 9,
      quantity: 15,
      reorderLevel: 10,
      leadTimeDays: 7,
      warrantyMonths: 24,
    })
    created.assertStatus(201)
    assert.equal((created.body() as any).data.warrantyMonths, 24)

    const machine = await client
      .post('/api/v1/assets')
      .bearerToken(token)
      .json({ customerId: customer.id, name: 'Press 1' })
    const machineId = (machine.body() as any).data.id

    // Eve takes 5 out: 10 on the shelf, but 15 is still ours, so no reminder.
    const out = await client
      .post('/api/v1/stock/check-out')
      .bearerToken(token)
      .json({ barcode: 'BELT-1', quantity: 5, personName: 'Eve Engineer' })
    out.assertStatus(200)
    assert.equal((out.body() as any).data.product.quantity, 10)
    assert.equal((out.body() as any).data.product.checkedOutQuantity, 5)
    let reminders = await client.get('/api/v1/reminders/low-stock').bearerToken(token)
    assert.lengthOf((reminders.body() as any).data, 0)

    // She fits 3 on a job. They come from what she has, not the shelf.
    const job = await client.post('/api/v1/jobs').bearerToken(token).json({
      title: 'Belt change',
      jobType: 'fix',
      customerId: customer.id,
      machineId,
    })
    const jobId = (job.body() as any).data.id
    const added = await client
      .post(`/api/v1/jobs/${jobId}/parts`)
      .bearerToken(token)
      .json({ barcode: 'BELT-1', quantity: 3 })
    added.assertStatus(201)
    assert.equal((added.body() as any).data.parts[0].warrantyMonths, 24)
    let product = await client.get('/api/v1/products?q=BELT').bearerToken(token)
    assert.equal((product.body() as any).data[0].quantity, 10)
    assert.equal((product.body() as any).data[0].checkedOutQuantity, 5)

    const who = await client.get('/api/v1/stock/checked-out').bearerToken(token)
    assert.deepInclude((who.body() as any).data.items[0], {
      personName: 'Eve Engineer',
      outstanding: 5,
      onJobs: 3,
    })

    await client
      .put(`/api/v1/jobs/${jobId}/sheet`)
      .bearerToken(token)
      .json({
        answers: {
          work_carried_out: 'Fitted belts',
          machine_condition: 'Good',
          hours_on_site: '1',
          tested_working: 'Yes',
        },
        signature: PNG,
        signedByName: 'Carl Customer',
        complete: true,
      })
    const done = await client.post(`/api/v1/jobs/${jobId}/complete`).bearerToken(token)
    done.assertStatus(200)
    const part = (done.body() as any).data.parts[0]
    assert.isTrue(part.used)
    assert.isTrue(part.underWarranty)
    const expected = new Date()
    expected.setUTCMonth(expected.getUTCMonth() + 24)
    assert.equal(part.warrantyExpires, expected.toISOString().slice(0, 10))

    // Now 3 are used: 10 on the shelf + 2 still with Eve = 12, still above 10.
    product = await client.get('/api/v1/products?q=BELT').bearerToken(token)
    assert.equal((product.body() as any).data[0].quantity, 10)
    assert.equal((product.body() as any).data[0].checkedOutQuantity, 2)
    reminders = await client.get('/api/v1/reminders/low-stock').bearerToken(token)
    assert.lengthOf((reminders.body() as any).data, 0)

    // She returns the 2 she did not use.
    const back = await client
      .post('/api/v1/stock/check-in')
      .bearerToken(token)
      .json({ barcode: 'BELT-1', quantity: 2, personName: 'Eve Engineer' })
    assert.equal((back.body() as any).data.product.quantity, 12)
    assert.equal((back.body() as any).data.product.checkedOutQuantity, 0)

    // The machine's record shows the part with its warranty.
    const asset = await client.get(`/api/v1/assets/${machineId}`).bearerToken(token)
    const record = (asset.body() as any).data
    assert.equal(record.partsUsed, 3)
    assert.equal(record.partsUnderWarranty, 1)
    assert.equal(record.fittedParts[0].productName, 'Drive belt')
    assert.equal(record.fittedParts[0].warrantyExpires, part.warrantyExpires)
  })

  test('a job can run over several days, cover several machines and be "Other" with notes', async ({
    client,
    assert,
  }) => {
    const admin = await createUser({
      email: 'a@example.com',
      password: 'CorrectHorse123',
      role: 'admin',
    })
    const token = await tokenFor(admin)
    const customer = await Customer.create({ name: 'Acme Boards' })
    const other = await Customer.create({ name: 'Other Co' })
    const asset = async (customerId: number, name: string) => {
      const res = await client.post('/api/v1/assets').bearerToken(token).json({ customerId, name })
      return (res.body() as any).data.id as number
    }
    const press1 = await asset(customer.id, 'Press 1')
    const press2 = await asset(customer.id, 'Press 2')
    const elsewhere = await asset(other.id, 'Not ours')

    const created = await client
      .post('/api/v1/jobs')
      .bearerToken(token)
      .json({
        title: 'Line move',
        jobType: 'other',
        customerId: customer.id,
        machineIds: [press2, press1],
        scheduledFor: '2026-12-21',
        scheduledUntil: '2026-12-25',
        notes: 'Long notes '.repeat(1000),
      })
    created.assertStatus(201)
    const job = (created.body() as any).data
    assert.equal(job.jobType, 'other')
    assert.equal(job.scheduledFor, '2026-12-21')
    assert.equal(job.scheduledUntil, '2026-12-25')
    assert.lengthOf(job.notes, 10999) // trimmed
    assert.deepEqual(
      job.machines.map((m: any) => m.id),
      [press2, press1]
    )
    assert.equal(job.machineId, press2)
    assert.equal(job.machineName, 'Press 2, Press 1')

    // End before start, or a machine from another company, are refused.
    const backwards = await client
      .put(`/api/v1/jobs/${job.id}`)
      .bearerToken(token)
      .json({ scheduledUntil: '2026-12-20' })
    backwards.assertStatus(422)
    const wrong = await client
      .put(`/api/v1/jobs/${job.id}`)
      .bearerToken(token)
      .json({ machineIds: [press1, elsewhere] })
    wrong.assertStatus(422)

    // Both machines list the job; the filter finds it by either one.
    for (const id of [press1, press2]) {
      const list = await client.get(`/api/v1/jobs?machineId=${id}`).bearerToken(token)
      assert.deepEqual(
        (list.body() as any).data.map((j: any) => j.id),
        [job.id]
      )
      const record = await client.get(`/api/v1/assets/${id}`).bearerToken(token)
      assert.equal((record.body() as any).data.history[0].id, job.id)
      assert.equal((record.body() as any).data.jobs, 1)
    }

    // Dropping a machine and making it a one-day job.
    const updated = await client
      .put(`/api/v1/jobs/${job.id}`)
      .bearerToken(token)
      .json({ machineIds: [press1], scheduledUntil: '2026-12-21' })
    updated.assertStatus(200)
    const after = (updated.body() as any).data
    assert.deepEqual(after.machines, [{ id: press1, name: 'Press 1' }])
    assert.isNull(after.scheduledUntil)
    const gone = await client.get(`/api/v1/jobs?machineId=${press2}`).bearerToken(token)
    assert.lengthOf((gone.body() as any).data, 0)

    // The old single machineId field still works.
    const single = await client
      .put(`/api/v1/jobs/${job.id}`)
      .bearerToken(token)
      .json({ machineId: press2 })
    assert.deepEqual((single.body() as any).data.machines, [{ id: press2, name: 'Press 2' }])
  })

  test('with the service sheet switched off, jobs complete without one', async ({
    client,
    assert,
  }) => {
    config.set('features.serviceSheet', false)
    const token = await tokenFor(
      await createUser({ email: 'a@example.com', password: 'CorrectHorse123', role: 'admin' })
    )
    const customer = await Customer.create({ name: 'Acme Boards' })
    const me = await client.get('/api/v1/auth/me').bearerToken(token)
    assert.isFalse((me.body() as any).data.features.serviceSheet)

    const newJob = async () => {
      const created = await client
        .post('/api/v1/jobs')
        .bearerToken(token)
        .json({ title: 'Repair', jobType: 'fix', customerId: customer.id })
      return (created.body() as any).data.id as number
    }
    const done = await client.post(`/api/v1/jobs/${await newJob()}/complete`).bearerToken(token)
    done.assertStatus(200)
    assert.equal((done.body() as any).data.status, 'completed')

    // App versions from before the switch still save a sheet first.
    const old = await newJob()
    const sheet = await client
      .put(`/api/v1/jobs/${old}/sheet`)
      .bearerToken(token)
      .json({
        answers: {
          work_carried_out: 'Fixed',
          machine_condition: 'Good',
          hours_on_site: '1',
          tested_working: 'Yes',
        },
        signature: PNG,
        signedByName: 'Carl Customer',
        complete: true,
      })
    sheet.assertStatus(200)
    const oldDone = await client.post(`/api/v1/jobs/${old}/complete`).bearerToken(token)
    oldDone.assertStatus(200)

    const off = await client.get('/api/v1/exports/jobs.csv').bearerToken(token)
    assert.notInclude(off.text(), 'Hours on site')
    config.set('features.serviceSheet', true)
    const on = await client.get('/api/v1/exports/jobs.csv').bearerToken(token)
    assert.include(on.text(), 'Hours on site')
  })
})
