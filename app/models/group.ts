import { GroupSchema } from '#database/schema'
import { column, manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import { cleanPermissions, parseList } from '#services/permission_service'

/**
 * A permission group (e.g. Owner, Admin, Sales, Engineer). Users can be in
 * several groups; they get every permission of every group they're in.
 * allAccess groups can do everything, including permissions added later.
 */
export default class Group extends GroupSchema {
  @column({
    prepare: (value: string[]) => JSON.stringify(cleanPermissions(value ?? [])),
    consume: (value: string | null) => parseList(value),
  })
  declare permissions: any

  @manyToMany(() => User, { pivotTable: 'user_groups' })
  declare users: ManyToMany<typeof User>
}
