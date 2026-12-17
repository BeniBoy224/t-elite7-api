import app from '@adonisjs/core/services/app'
import { type HttpContext, ExceptionHandler } from '@adonisjs/core/http'
import { Exception } from '@adonisjs/core/exceptions'

export default class HttpExceptionHandler extends ExceptionHandler {
  /**
   * Stack traces are only shown outside production.
   */
  protected debug = !app.inProduction

  /**
   * Don't report expected client errors (bad input, auth failures, 404s).
   */
  protected ignoreStatuses = [400, 401, 403, 404, 409, 422, 429]

  async handle(error: unknown, ctx: HttpContext) {
    const status = (error as { status?: number })?.status ?? 500

    // Database unique/foreign key violations become client errors.
    const code = (error as { code?: string })?.code
    if (code === '23505') {
      return ctx.response.conflict({ errors: [{ message: 'That record already exists' }] })
    }
    if (code === '23503') {
      return ctx.response.conflict({
        errors: [{ message: 'That record is still in use by other records' }],
      })
    }

    // Never leak internal error details (SQL, file paths) in production.
    if (app.inProduction && status >= 500) {
      return ctx.response.status(500).send({
        errors: [{ message: 'Something went wrong. The error has been logged.' }],
        requestId: ctx.request.id(),
      })
    }

    if ((error as { code?: string })?.code === 'E_ROW_NOT_FOUND') {
      return ctx.response.notFound({ errors: [{ message: 'Not found', code: 'E_NOT_FOUND' }] })
    }

    // Our own business-rule errors (e.g. not enough stock) as a clean JSON body.
    if (error instanceof Exception && status < 500 && !(error as any).messages && status !== 401) {
      return ctx.response.status(status).send({
        errors: [{ message: error.message, code: error.code }],
      })
    }

    return super.handle(error, ctx)
  }

  async report(error: unknown, ctx: HttpContext) {
    return super.report(error, ctx)
  }
}
