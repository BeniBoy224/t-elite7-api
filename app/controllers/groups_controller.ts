import Group from '#models/group'
import db from '@adonisjs/lucid/services/db'
import type { HttpContext } from '@adonisjs/core/http'
import { groupValidator } from '#validators/user'
import { audit } from '#services/audit_service'
import {
  PERMISSION_SECTIONS,
  cleanPermissions,
  ensureSomeoneHasFullAccess,
  isPermission,
} from '#services/permission_service'
import { Exception } from '@adonisjs/core/exceptions'

async function groupJson(group: Group) {
  const members = await db
    .from('user_groups')
    .join('users', 'users.id', 'user_groups.user_id')
    .where('user_groups.group_id', group.id)
    .orderBy('users.email')
    .select('users.id', 'users.full_name', 'users.email')
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    allAccess: group.allAccess,
    permissions: group.permissions as string[],
    users: members.map((m) => ({ id: m.id, name: m.full_name?.trim() || m.email })),
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  }
}

function checkPermissions(list: string[]) {
  const unknown = list.filter((p) => !isPermission(p))
  if (unknown.length) {
    throw new Exception(`Unknown permission: ${unknown.join(', ')}`, {
      status: 422,
      code: 'E_UNKNOWN_PERMISSION',
    })
  }
  return cleanPermissions(list)
}

async function setMembers(trx: any, groupId: number, userIds: number[]) {
  const ids = [...new Set(userIds)]
  if (ids.length) {
    const found = await trx.from('users').whereIn('id', ids).select('id')
    if (found.length !== ids.length) {
      throw new Exception('One of those users does not exist', { status: 422 })
    }
  }
  await trx.from('user_groups').where('group_id', groupId).delete()
  for (const userId of ids) {
    await trx.table('user_groups').insert({ user_id: userId, group_id: groupId })
  }
}

/**
 * Permission groups: named sets of permissions that users are put in.
 */
export default class GroupsController {
  /** Every section and action that can be allowed, for the tick boxes. */
  async catalogue() {
    return {
      data: PERMISSION_SECTIONS.map((s) => ({
        key: s.key,
        label: s.label,
        actions: s.actions.map((a) => ({
          key: a.key,
          label: a.label,
          permission: `${s.key}.${a.key}`,
        })),
      })),
    }
  }

  async index() {
    const groups = await Group.query().orderBy('name')
    return { data: await Promise.all(groups.map(groupJson)) }
  }

  async store(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(groupValidator)
    const permissions = checkPermissions(payload.permissions)
    const group = await db.transaction(async (trx) => {
      const created = await Group.create(
        {
          name: payload.name,
          description: payload.description ?? null,
          allAccess: payload.allAccess ?? false,
          permissions,
        },
        { client: trx }
      )
      if (payload.userIds) await setMembers(trx, created.id, payload.userIds)
      return created
    })
    await audit(
      ctx,
      'group.created',
      { type: 'group', id: group.id },
      {
        name: group.name,
        allAccess: group.allAccess,
        permissions,
        userIds: payload.userIds,
      }
    )
    return ctx.response.created({ data: await groupJson(group) })
  }

  async update(ctx: HttpContext) {
    const payload = await ctx.request.validateUsing(groupValidator)
    const permissions = checkPermissions(payload.permissions)
    const group = await db.transaction(async (trx) => {
      const found = await Group.findOrFail(ctx.params.id, { client: trx })
      found.merge({
        name: payload.name,
        description: payload.description ?? null,
        allAccess: payload.allAccess ?? found.allAccess,
        permissions,
      })
      await found.useTransaction(trx).save()
      if (payload.userIds) await setMembers(trx, found.id, payload.userIds)
      await ensureSomeoneHasFullAccess(trx)
      return found
    })
    await audit(
      ctx,
      'group.updated',
      { type: 'group', id: group.id },
      {
        name: group.name,
        allAccess: group.allAccess,
        permissions,
        userIds: payload.userIds,
      }
    )
    return { data: await groupJson(group) }
  }

  async destroy(ctx: HttpContext) {
    const group = await db.transaction(async (trx) => {
      const found = await Group.findOrFail(ctx.params.id, { client: trx })
      await found.useTransaction(trx).delete()
      await ensureSomeoneHasFullAccess(trx)
      return found
    })
    await audit(ctx, 'group.deleted', { type: 'group', id: group.id }, { name: group.name })
    return ctx.response.noContent()
  }
}
