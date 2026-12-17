import AuditLog from '#models/audit_log'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'

/**
 * Records who did what and from where. Failures to write the audit log are
 * logged but never break the request itself.
 */
export async function audit(
  ctx: { auth: { user?: { id: number } | null }; request: HttpContext['request'] },
  action: string,
  entity?: { type: string; id?: number | null },
  details?: Record<string, unknown>
) {
  try {
    await AuditLog.create({
      userId: ctx.auth.user?.id ?? null,
      action,
      entityType: entity?.type ?? null,
      entityId: entity?.id ?? null,
      ipAddress: ctx.request.ip(),
      details: details ? JSON.stringify(details) : null,
    })
  } catch (error) {
    logger.error({ err: error, action }, 'failed to write audit log')
  }
}
