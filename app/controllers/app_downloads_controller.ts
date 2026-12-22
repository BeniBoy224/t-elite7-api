import app from '@adonisjs/core/services/app'
import type { HttpContext } from '@adonisjs/core/http'
import { stat } from 'node:fs/promises'

/**
 * The installable apps. The files live in the downloads/ folder of this repo
 * and are deployed with the API, so replacing one and merging publishes it.
 */
export const APP_DOWNLOADS = {
  windows: { file: 'T-Elite7.exe', type: 'application/vnd.microsoft.portable-executable' },
  android: { file: 'T-Elite7.apk', type: 'application/vnd.android.package-archive' },
}

/** Public: these links are opened on a new PC or phone, before anyone can sign in. */
export default class AppDownloadsController {
  async windows({ response }: HttpContext) {
    return this.#send(response, APP_DOWNLOADS.windows)
  }

  async android({ response }: HttpContext) {
    return this.#send(response, APP_DOWNLOADS.android)
  }

  async #send(response: HttpContext['response'], { file, type }: { file: string; type: string }) {
    const path = app.makePath('downloads', file)
    const info = await stat(path).catch(() => null)
    if (!info?.isFile()) {
      return response.notFound({ errors: [{ message: 'This app is not available to download' }] })
    }
    response.header('Content-Type', type)
    response.header('Content-Disposition', `attachment; filename="${file}"`)
    return response.download(path)
  }
}
