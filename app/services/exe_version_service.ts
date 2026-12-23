/** Marks the start of the version block (VS_FIXEDFILEINFO) inside a Windows .exe. */
const VERSION_BLOCK = Buffer.from([0xbd, 0x04, 0xef, 0xfe, 0x00, 0x00, 0x01, 0x00])

/**
 * The version stamped into a Windows .exe, such as "0.4.0": the same one
 * Windows shows under Properties > Details. Null if it has none.
 */
export function exeVersion(exe: Buffer): string | null {
  const at = exe.indexOf(VERSION_BLOCK)
  if (at < 0 || at + 16 > exe.length) return null
  const major = exe.readUInt16LE(at + 10)
  const minor = exe.readUInt16LE(at + 8)
  const patch = exe.readUInt16LE(at + 14)
  return `${major}.${minor}.${patch}`
}
