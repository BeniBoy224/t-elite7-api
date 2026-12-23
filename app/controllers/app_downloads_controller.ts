import app from '@adonisjs/core/services/app'
import type { HttpContext } from '@adonisjs/core/http'
import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { exeVersion } from '#services/exe_version_service'

/**
 * The installable apps. The files live in the downloads/ folder of this repo
 * and are deployed with the API, so replacing one and merging publishes it.
 */
export const APP_DOWNLOADS = {
  windows: { file: 'T-Elite7.exe', type: 'application/vnd.microsoft.portable-executable' },
  android: { file: 'T-Elite7.apk', type: 'application/vnd.android.package-archive' },
}

interface WindowsVersion {
  version: string
  size: number
  sha256: string
}

/** The last answer, kept until the file changes so it is only read and hashed once. */
let cachedVersion: { modified: number; size: number; info: WindowsVersion } | null = null

/** Public: these links are opened on a new PC or phone, before anyone can sign in. */
export default class AppDownloadsController {
  async windows({ response }: HttpContext) {
    return this.#send(response, APP_DOWNLOADS.windows)
  }

  async android({ response }: HttpContext) {
    return this.#send(response, APP_DOWNLOADS.android)
  }

  /**
   * What the Windows app asks to find out if there is a newer build. The
   * version is read out of the .exe itself, so there is nothing else to
   * update when a build is published.
   */
  async windowsVersion({ response }: HttpContext) {
    const path = app.makePath('downloads', APP_DOWNLOADS.windows.file)
    const file = await stat(path).catch(() => null)
    if (!file?.isFile()) return this.#missing(response)

    if (cachedVersion?.modified !== file.mtimeMs || cachedVersion.size !== file.size) {
      const bytes = await readFile(path)
      const version = exeVersion(bytes)
      if (!version) return this.#missing(response)
      const sha256 = createHash('sha256').update(bytes).digest('hex')
      cachedVersion = {
        modified: file.mtimeMs,
        size: file.size,
        info: { version, size: bytes.length, sha256 },
      }
    }
    return cachedVersion.info
  }

  #missing(response: HttpContext['response']) {
    return response.notFound({ errors: [{ message: 'This app is not available to download' }] })
  }

  async #send(response: HttpContext['response'], { file, type }: { file: string; type: string }) {
    const path = app.makePath('downloads', file)
    const info = await stat(path).catch(() => null)
    if (!info?.isFile()) return this.#missing(response)
    response.header('Content-Type', type)
    response.header('Content-Disposition', `attachment; filename="${file}"`)
    return response.download(path)
  }
}
