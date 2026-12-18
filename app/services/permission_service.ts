import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { Exception } from '@adonisjs/core/exceptions'

/**
 * Every permission in the system, grouped by section. A permission is
 * "<section>.<action>", e.g. "stock.edit". The apps read this list from
 * GET /permissions/catalogue to draw the tick boxes, so adding a permission
 * here is all it takes to show it on the Groups and Users screens.
 *
 * Remember to check it on the route (start/routes.ts) or in the controller.
 */
export const PERMISSION_SECTIONS = [
  {
    key: 'stock',
    label: 'Stock',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add products' },
      { key: 'edit', label: 'Edit products' },
      { key: 'prices', label: 'Change prices' },
      { key: 'adjust', label: 'Count, order and receive' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'checkinout',
    label: 'Check in / out',
    actions: [{ key: 'use', label: 'Check stock in and out' }],
  },
  {
    key: 'reminders',
    label: 'Low stock',
    actions: [{ key: 'view', label: 'View low stock list' }],
  },
  {
    key: 'tracker',
    label: 'Tracker (serial numbers)',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add units' },
      { key: 'edit', label: 'Change status, assign, notes' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'customers',
    label: 'Customers',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add' },
      { key: 'edit', label: 'Edit' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'assets',
    label: 'Assets (machines)',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add' },
      { key: 'edit', label: 'Edit' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'jobs',
    label: 'Jobs',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Create' },
      { key: 'edit', label: 'Edit, parts, sheet, complete' },
      { key: 'reopen', label: 'Reopen completed jobs' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'maintenance',
    label: 'Planned maintenance',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add plans' },
      { key: 'edit', label: 'Edit plans, make jobs' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'reports',
    label: 'Reports',
    actions: [{ key: 'view', label: 'View reports' }],
  },
  {
    key: 'exports',
    label: 'CSV exports',
    actions: [{ key: 'use', label: 'Download CSV files' }],
  },
  {
    key: 'users',
    label: 'Users',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add' },
      { key: 'edit', label: 'Edit, reset password' },
      { key: 'permissions', label: 'Set groups and permissions' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'groups',
    label: 'Permission groups',
    actions: [
      { key: 'view', label: 'View' },
      { key: 'create', label: 'Add' },
      { key: 'edit', label: 'Edit' },
      { key: 'delete', label: 'Delete' },
    ],
  },
  {
    key: 'audit',
    label: 'Audit log',
    actions: [{ key: 'view', label: 'View audit log' }],
  },
] as const

export const ALL_PERMISSIONS: string[] = PERMISSION_SECTIONS.flatMap((s) =>
  s.actions.map((a) => `${s.key}.${a.key}`)
)
const KNOWN = new Set(ALL_PERMISSIONS)

export function isPermission(value: string) {
  return KNOWN.has(value)
}

/** Keeps known permissions only, sorted in catalogue order, no repeats. */
export function cleanPermissions(list: string[]) {
  const wanted = new Set(list)
  return ALL_PERMISSIONS.filter((p) => wanted.has(p))
}

/** Parses a JSON text column into a list of strings (bad data reads as empty). */
export function parseList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String)
  if (typeof value !== 'string' || !value) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

/** Per-user overrides: { "stock.delete": true, "stock.prices": false }. */
export type Overrides = Record<string, boolean>

export function parseOverrides(value: unknown): Overrides {
  let raw: unknown = value
  if (typeof value === 'string') {
    try {
      raw = JSON.parse(value)
    } catch {
      return {}
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Overrides = {}
  for (const [key, allowed] of Object.entries(raw as Record<string, unknown>)) {
    if (KNOWN.has(key) && typeof allowed === 'boolean') out[key] = allowed
  }
  return out
}

export type Access = {
  fullAccess: boolean
  permissions: string[]
  groups: { id: number; name: string }[]
}

/**
 * Works out what a user can do:
 *  - a member of a "full access" group can do everything (individual
 *    settings don't apply, so an owner can never lock themselves out);
 *  - otherwise: every permission from all their groups, plus the ones
 *    allowed on them individually, minus the ones denied on them
 *    individually.
 */
export async function accessFor(
  userId: number,
  client?: TransactionClientContract
): Promise<Access> {
  const q = client ?? db
  const groups = await q
    .from('groups')
    .join('user_groups', 'user_groups.group_id', 'groups.id')
    .where('user_groups.user_id', userId)
    .orderBy('groups.name')
    .select('groups.id', 'groups.name', 'groups.all_access', 'groups.permissions')
  const user = await q.from('users').where('id', userId).select('permission_overrides').first()

  const fullAccess = groups.some((g) => !!g.all_access)
  const groupList = groups.map((g) => ({ id: Number(g.id), name: String(g.name) }))
  if (fullAccess) return { fullAccess, permissions: [...ALL_PERMISSIONS], groups: groupList }

  const set = new Set<string>()
  for (const g of groups) for (const p of parseList(g.permissions)) set.add(p)
  for (const [p, allowed] of Object.entries(parseOverrides(user?.permission_overrides))) {
    if (allowed) set.add(p)
    else set.delete(p)
  }
  return { fullAccess, permissions: cleanPermissions([...set]), groups: groupList }
}

/**
 * Stops changes that would leave nobody able to manage the system: there
 * must always be at least one active user in a full access group. Call it
 * inside the transaction, after making the change; it throws (rolling the
 * transaction back) when the change would lock everyone out.
 */
export async function ensureSomeoneHasFullAccess(trx: TransactionClientContract) {
  const row = await trx
    .from('users')
    .join('user_groups', 'user_groups.user_id', 'users.id')
    .join('groups', 'groups.id', 'user_groups.group_id')
    .where('users.is_active', true)
    .where('groups.all_access', true)
    .countDistinct('users.id as total')
    .first()
  if (Number(row?.total ?? 0) < 1) {
    throw new Exception(
      'At least one active user must stay in a full access group (such as Owner or Admin), or nobody could manage the system',
      { status: 409, code: 'E_LAST_FULL_ACCESS' }
    )
  }
}

const cache = new WeakMap<object, Promise<Access>>()

/** The signed-in user's access, worked out once per request. */
export function requestAccess(ctx: { auth: { getUserOrFail(): { id: number } } }) {
  let found = cache.get(ctx)
  if (!found) {
    found = accessFor(ctx.auth.getUserOrFail().id)
    cache.set(ctx, found)
  }
  return found
}

/** True when the signed-in user has the permission. */
export async function can(ctx: { auth: { getUserOrFail(): { id: number } } }, permission: string) {
  const access = await requestAccess(ctx)
  return access.permissions.includes(permission)
}

/** Throws a 403 unless the signed-in user has the permission. */
export async function authorize(
  ctx: { auth: { getUserOrFail(): { id: number } } },
  permission: string,
  message = 'You do not have permission to do that'
) {
  if (!(await can(ctx, permission))) {
    throw new Exception(message, { status: 403, code: 'E_FORBIDDEN' })
  }
}
