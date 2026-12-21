import type { HttpContext } from '@adonisjs/core/http'
import { PRIVACY_PAGE } from '#services/privacy_policy'
import { PUBLIC_PAGE_CSP } from '#services/public_page'
import { SUPPORT_PAGE } from '#services/support_page'

/** Web pages anyone can open. Apple needs their addresses for the App Store. */
export default class PublicPagesController {
  async privacy({ response }: HttpContext) {
    return this.#send(response, PRIVACY_PAGE)
  }

  async support({ response }: HttpContext) {
    return this.#send(response, SUPPORT_PAGE)
  }

  #send(response: HttpContext['response'], html: string) {
    response.header('Content-Security-Policy', PUBLIC_PAGE_CSP)
    response.header('Content-Type', 'text/html; charset=utf-8')
    return response.send(html)
  }
}
