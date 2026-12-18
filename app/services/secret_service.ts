import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

/** SHA-256 hex of a secret, which is all the server keeps of it. */
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** A new random secret for a PC to keep. */
export const newSecret = () => randomBytes(32).toString('base64url')

/** Compares two hashes without leaking how much of them matched. */
export function sameHash(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
