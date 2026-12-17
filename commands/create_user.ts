import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

/**
 * Creates a user from the command line. Use it to create the first admin:
 *
 *   node ace user:create --email=you@example.com --name="Your Name" --role=admin
 *
 * The password is asked for interactively (or read from E7_PASSWORD when
 * running non-interactively) so it never ends up in shell history.
 */
export default class CreateUser extends BaseCommand {
  static commandName = 'user:create'
  static description = 'Create a user account (use --role=admin for the first admin)'
  static options: CommandOptions = { startApp: true }

  @flags.string({ description: 'Email address', required: true })
  declare email: string

  @flags.string({ description: 'Full name' })
  declare name?: string

  @flags.string({ description: 'admin or staff', default: 'staff' })
  declare role: string

  async run() {
    const { default: User } = await import('#models/user')
    const { password: passwordRule } = await import('#validators/user')
    const { default: vine } = await import('@vinejs/vine')

    const role = this.role === 'admin' ? 'admin' : 'staff'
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
      role,
      isActive: true,
    })
    this.logger.success(`Created ${role} ${user.email} (id ${user.id})`)
  }
}
