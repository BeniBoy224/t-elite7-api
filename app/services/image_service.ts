import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, open, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { Exception } from '@adonisjs/core/exceptions'

const SIGNATURES: { ext: string; mime: string; test: (b: Buffer) => boolean }[] = [
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: 'png',
    mime: 'image/png',
    test: (b) =>
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    ext: 'webp',
    mime: 'image/webp',
    test: (b) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
]

export function uploadsRoot() {
  const configured = env.get('UPLOADS_PATH')
  return resolve(configured ? configured : app.makePath('storage/uploads'))
}

/**
 * Saves an uploaded product image. The file's real type is checked from its
 * first bytes (not the name the client sent) and it is stored under a random
 * name, so uploads cannot overwrite other files or smuggle in scripts.
 */
export async function storeProductImage(file: MultipartFile) {
  if (!file.isValid || !file.tmpPath) {
    throw new Exception('Image must be a JPEG, PNG or WebP file no larger than 5 MB', {
      status: 422,
      code: 'E_INVALID_IMAGE',
    })
  }

  const handle = await open(file.tmpPath, 'r')
  const header = Buffer.alloc(16)
  await handle.read(header, 0, 16, 0)
  await handle.close()

  const kind = SIGNATURES.find((signature) => signature.test(header))
  if (!kind) {
    throw new Exception('Image must be a JPEG, PNG or WebP file', {
      status: 422,
      code: 'E_INVALID_IMAGE',
    })
  }

  const dir = join(uploadsRoot(), 'products')
  await mkdir(dir, { recursive: true })
  const name = `${randomUUID()}.${kind.ext}`
  await file.move(dir, { name, overwrite: false })
  return `products/${name}`
}

function safePath(relative: string) {
  const root = uploadsRoot()
  const full = resolve(root, relative)
  if (!full.startsWith(root + sep)) {
    throw new Exception('Invalid file path', { status: 400 })
  }
  return full
}

export async function readProductImage(relative: string) {
  const full = safePath(relative)
  const bytes = await readFile(full)
  const kind = SIGNATURES.find((signature) => signature.test(bytes))
  return { bytes, mime: kind?.mime ?? 'application/octet-stream' }
}

export async function deleteProductImage(relative: string | null) {
  if (!relative) return
  try {
    await unlink(safePath(relative))
  } catch {
    // Already gone, nothing to do.
  }
}

const MAX_SIGNATURE_BYTES = 512 * 1024

/**
 * Saves a drawn signature sent as a PNG (base64, with or without a
 * `data:image/png;base64,` prefix). Only real PNG files are accepted.
 */
export async function storeSignature(base64: string) {
  const data = base64.replace(/^data:image\/png;base64,/, '')
  const bytes = Buffer.from(data, 'base64')
  const png = SIGNATURES.find((signature) => signature.ext === 'png')!
  if (bytes.length < 16 || bytes.length > MAX_SIGNATURE_BYTES || !png.test(bytes)) {
    throw new Exception('Signature must be a PNG picture no larger than 512 KB', {
      status: 422,
      code: 'E_INVALID_SIGNATURE',
    })
  }
  const dir = join(uploadsRoot(), 'signatures')
  await mkdir(dir, { recursive: true })
  const name = `${randomUUID()}.png`
  await writeFile(join(dir, name), bytes, { flag: 'wx' })
  return `signatures/${name}`
}
