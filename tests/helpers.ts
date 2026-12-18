import User from '#models/user'
import Group from '#models/group'

/** What the old "staff" role could do (the Staff group the migration makes). */
export const STAFF_PERMISSIONS = [
  'stock.view',
  'stock.create',
  'stock.edit',
  'stock.prices',
  'stock.adjust',
  'checkinout.use',
  'reminders.view',
  'tracker.view',
  'tracker.create',
  'tracker.edit',
  'customers.view',
  'customers.create',
  'customers.edit',
  'assets.view',
  'assets.create',
  'assets.edit',
  'jobs.view',
  'jobs.create',
  'jobs.edit',
  'maintenance.view',
  'maintenance.create',
  'maintenance.edit',
  'reports.view',
  'exports.use',
]

async function groupNamed(name: string, allAccess: boolean, permissions: string[]) {
  return (
    (await Group.findBy('name', name)) ?? (await Group.create({ name, allAccess, permissions }))
  )
}

/**
 * Creates a user in a group. role 'admin' = a full access Admin group,
 * 'staff' = a Staff group, or pass `permissions` for a group of just those.
 */
export async function createUser(data: {
  email: string
  password: string
  fullName?: string
  isActive?: boolean
  role?: 'admin' | 'staff'
  permissions?: string[]
}) {
  const { role, permissions, ...attrs } = data
  const user = await User.create(attrs)
  const group = permissions
    ? await groupNamed(`Only ${user.email}`, false, permissions)
    : role === 'admin'
      ? await groupNamed('Admin', true, [])
      : await groupNamed('Staff', false, STAFF_PERMISSIONS)
  await user.related('groups').attach([group.id])
  return user
}

export async function login(client: any, email: string, password: string) {
  const response = await client.post('/api/v1/auth/login').json({ email, password })
  return response.body().data.token as string
}

/** A token for the user without going through the (rate limited) login route. */
export async function tokenFor(user: User) {
  const token = await User.accessTokens.create(user)
  return token.value!.release()
}
