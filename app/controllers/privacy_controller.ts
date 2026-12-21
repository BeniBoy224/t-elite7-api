import type { HttpContext } from '@adonisjs/core/http'
import { PRIVACY_CSP, PRIVACY_PAGE } from '#services/privacy_policy'

export default class PrivacyController {
  /** The public privacy policy, as a web page anyone can open. */
  async show({ response }: HttpContext) {
    response.header('Content-Security-Policy', PRIVACY_CSP)
    response.header('Content-Type', 'text/html; charset=utf-8')
    return response.send(PRIVACY_PAGE)
  }
}
