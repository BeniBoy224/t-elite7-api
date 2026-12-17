import { Exception } from '@adonisjs/core/exceptions'
import Machine from '#models/machine'

/** Asset tags must be unique (ignoring case) so a scan finds one machine. */
export async function checkAssetTag(tag: string | null | undefined, exceptId?: number) {
  if (!tag) return
  const query = Machine.query().whereRaw('LOWER(asset_tag) = ?', [tag.toLowerCase()])
  if (exceptId) query.whereNot('id', exceptId)
  const other = await query.first()
  if (other) {
    throw new Exception(`Asset tag ${tag} is already used by ${other.name}`, { status: 422 })
  }
}
