import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

/**
 * Creates a user from the command line. Use it to create the first owner:
 *
 *   node ace user:create --email=you@example.com --name="Your Name" --group=Owner
 *
 * --group is the name of a permission group (Owner, Admin, Sales, Engineer,
 * or one you made). The old --role=admin still works and means --group=Admin.
 * Without either, the very first user goes into Owner so someone can always
 * manage the system.
 *
 * The password is asked for interactively (or read from E7_PASSWORD when
 * running non-interactively) so it never ends up in shell history.
 */
export default class CreateUser extends BaseCommand {
  static commandName = 'user:create'
  static description = 'Create a user account (use --group=Owner for the first user)'
  static options: CommandOptions = { startApp: true }

  @flags.string({ description: 'Email address', required: true })
  declare email: string

  @flags.string({ description: 'Full name' })
  declare name?: string

  @flags.string({ description: 'Permission group name, e.g. Owner, Admin, Sales, Engineer' })
  declare group?: string

  @flags.string({ description: 'Old option: admin = the Admin group, staff = the Staff group' })
  declare role?: string

  async run() {
    const { default: User } = await import('#models/user')
    const { password: passwordRule } = await import('#validators/user')
    const { default: vine } = await import('@vinejs/vine')

    const { default: db } = await import('@adonisjs/lucid/services/db')
    const anyUser = await db.from('users').select('id').first()
    const groupName =
      this.group ??
      (this.role === 'admin' ? 'Admin' : this.role === 'staff' ? 'Staff' : anyUser ? null : 'Owner')
    const group = groupName
      ? await db.from('groups').whereILike('name', groupName).select('id', 'name').first()
      : null
    if (groupName && !group) {
      this.logger.error(`There is no group called ${groupName}`)
      this.exitCode = 1
      return
    }
    const email = this.email.trim().toLowerCase()

    if (await User.findBy('email', email)) {
      this.logger.error(`A user with email ${email} already exists`)
      this.exitCode = 1
      return
    }

    const password =
      process.env.E7_PASSWORD ||
      (await this.prompt.secure('Password (12+ characters, letters and numbers)'))

    try {
      await vine.validate({ schema: vine.object({ password: passwordRule() }), data: { password } })
    } catch {
      this.logger.error('Password must be 12-128 characters and contain a letter and a number')
      this.exitCode = 1
      return
    }

    const user = await User.create({
      email,
      fullName: this.name ?? null,
      password,
      isActive: true,
    })
    if (group) {
      await db.table('user_groups').insert({ user_id: user.id, group_id: group.id })
    }
    this.logger.success(
      `Created ${user.email} (id ${user.id})${group ? ` in group ${group.name}` : ' with no groups'}`
    )
  }
}
