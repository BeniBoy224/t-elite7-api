import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'

test.group('App downloads', () => {
  test('anyone can download {file} without signing in')
    .with([
      { path: '/download/windows', file: 'T-Elite7.exe', magic: 'MZ' },
      { path: '/download/android', file: 'T-Elite7.apk', magic: 'PK' },
    ])
    .run(async ({ assert }, { path, file, magic }) => {
      const server = `http://${process.env.HOST}:${process.env.PORT}`
      const reply = await fetch(`${server}${path}`)
      assert.equal(reply.status, 200)
      assert.equal(reply.headers.get('content-disposition'), `attachment; filename="${file}"`)

      const bytes = Buffer.from(await reply.arrayBuffer())
      assert.equal(bytes.subarray(0, 2).toString('latin1'), magic)
      assert.equal(reply.headers.get('content-length'), String(bytes.length))
      assert.isTrue(bytes.equals(await readFile(app.makePath('downloads', file))))
    })
})
