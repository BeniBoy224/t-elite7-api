import AuditLog from '#models/audit_log'
import type { HttpContext } from '@adonisjs/core/http'
import { listValidator } from '#validators/stock'

export default class AuditLogsController {
  async index({ request }: HttpContext) {
    const {
      page = 1,
      perPage = 50,
      q,
    } = await request.validateUsing(listValidator, {
      data: request.qs(),
    })
    const query = AuditLog.query()
      .preload('user', (u) => u.select('id', 'email', 'fullName'))
      .orderBy('id', 'desc')
    if (q) query.whereILike('action', `%${q}%`)
    const result = await query.paginate(page, perPage)
    return result.serialize()
  }
}
