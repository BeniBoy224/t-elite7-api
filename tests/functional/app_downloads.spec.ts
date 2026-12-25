import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { exeVersion } from '#services/exe_version_service'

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

  test('the Windows app can ask which version is published without signing in', async ({
    assert,
  }) => {
    const server = `http://${process.env.HOST}:${process.env.PORT}`
    const bytes = await readFile(app.makePath('downloads', 'T-Elite7.exe'))
    // Twice: the second answer comes from memory.
    for (let i = 0; i < 2; i++) {
      const reply = await fetch(`${server}/download/windows/version`)
      assert.equal(reply.status, 200)
      const body = (await reply.json()) as any
      assert.match(body.version, /^\d+\.\d+\.\d+$/)
      assert.deepEqual(body, {
        version: exeVersion(bytes),
        size: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      })
    }
  })

  test('reads the version stamped into an .exe', ({ assert }) => {
    const block = Buffer.alloc(16)
    block.writeUInt32LE(0xfeef04bd, 0)
    block.writeUInt32LE(0x00010000, 4)
    block.writeUInt32LE((1 << 16) | 12, 8)
    block.writeUInt32LE((3 << 16) | 0, 12)
    assert.equal(exeVersion(Buffer.concat([Buffer.from('MZ....'), block])), '1.12.3')
    assert.isNull(exeVersion(Buffer.from('MZ no version here')))
    assert.isNull(exeVersion(block.subarray(0, 12)))
  })
})
