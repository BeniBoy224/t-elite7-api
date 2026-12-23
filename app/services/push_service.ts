import db from '@adonisjs/lucid/services/db'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import { accessFor } from '#services/permission_service'

/**
 * Sends push notifications to the phone app through Expo's push service,
 * which passes them to Apple (iPhone) and Google (Android).
 * What gets sent and when is in notification_service.ts.
 */

/**
 * The kinds of notification, in the order the phone app lists them. People
 * only see (and get) the kinds they have the permission for.
 */
export const PUSH_KINDS = [
  {
    key: 'job_assigned',
    label: 'New jobs',
    description: 'When you are put on a job',
    permission: 'jobs.view',
  },
  {
    key: 'job_updated',
    label: 'Job changes',
    description: 'When a job you are on is changed, reopened, deleted or no longer yours',
    permission: 'jobs.view',
  },
  {
    key: 'job_completed',
    label: 'Completed jobs',
    description: 'When a job you are on or created is completed by someone else',
    permission: 'jobs.view',
  },
  {
    key: 'job_reminder',
    label: 'Job reminders',
    description: 'At 5pm the day before a job, and at 8am if a job is overdue',
    permission: 'jobs.view',
  },
  {
    key: 'low_stock',
    label: 'Low stock',
    description: 'When a product runs low or out of stock',
    permission: 'reminders.view',
  },
] as const
export type PushKind = (typeof PUSH_KINDS)[number]['key']

export type PushMessage = {
  title: string
  body: string
  /** The phone app screen to open when it is tapped, e.g. "/jobs/12". */
  url: string
}

type ExpoMessage = {
  to: string
  title: string
  body: string
  sound: 'default'
  priority: 'high'
  channelId: string
  /** Seconds to keep trying a phone that is off: older news is not worth a buzz. */
  ttl: number
  data: { url: string; userId: number }
}
export type ExpoResult = {
  status: 'ok' | 'error'
  id?: string
  message?: string
  details?: { error?: string }
}

const EXPO_URL = 'https://exp.host/--/api/v2/push'
/** The most Expo takes in one request. */
const SEND_BATCH = 100
const RECEIPT_BATCH = 1000
const RETRY_WAITS_MS = [1000, 5000]

async function expoRequest<T>(path: string, body: unknown): Promise<T> {
  const token = env.get('EXPO_ACCESS_TOKEN')
  for (let attempt = 0; ; attempt++) {
    let problem: string
    try {
      const response = await fetch(`${EXPO_URL}/${path}`, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      })
      if (response.ok) {
        const reply = (await response.json()) as { data: T }
        return reply.data
      }
      const reason = await response.text()
      problem = `Expo push service answered ${response.status}: ${reason.slice(0, 500)}`
      // Anything else is a mistake in the request, so trying again won't help.
      if (response.status !== 429 && response.status < 500) throw new RejectedError(problem)
    } catch (error) {
      if (error instanceof RejectedError) throw error
      problem = (error as Error).message
    }
    if (attempt >= RETRY_WAITS_MS.length) throw new Error(problem)
    await new Promise((resolve) => setTimeout(resolve, RETRY_WAITS_MS[attempt]))
  }
}
class RejectedError extends Error {}

/** The calls to Expo, in one place so the tests can swap them. */
export const expo = {
  send: (messages: ExpoMessage[]) => expoRequest<ExpoResult[]>('send', messages),
  receipts: (ids: string[]) => expoRequest<Record<string, ExpoResult>>('getReceipts', { ids }),
}

type DeviceRow = { id: number; user_id: number; token: string }

/** Phones of these users whose sign-in has not run out. */
function devicesOf(userIds: number[]): Promise<DeviceRow[]> {
  return db
    .from('push_devices')
    .join('auth_access_tokens', 'auth_access_tokens.id', 'push_devices.access_token_id')
    .join('users', 'users.id', 'push_devices.user_id')
    .whereIn('push_devices.user_id', userIds)
    .where('users.is_active', true)
    .where((q) =>
      q
        .whereNull('auth_access_tokens.expires_at')
        .orWhere('auth_access_tokens.expires_at', '>', new Date())
    )
    .select('push_devices.id', 'push_devices.user_id', 'push_devices.token')
}

/** The kinds this person has turned off are false; the rest are on. */
export async function pushSettings(userId: number): Promise<Record<string, boolean>> {
  const row = await db.from('push_settings').where('user_id', userId).first()
  const saved = row ? (JSON.parse(row.settings) as Record<string, boolean>) : {}
  return Object.fromEntries(PUSH_KINDS.map((k) => [k.key, saved[k.key] !== false]))
}

/** Sends to these phones. Returns Expo's answer for each, in order. */
export async function sendToDevices(devices: DeviceRow[], message: PushMessage) {
  const results: ExpoResult[] = []
  for (let i = 0; i < devices.length; i += SEND_BATCH) {
    const batch = devices.slice(i, i + SEND_BATCH)
    const tickets = await expo.send(
      batch.map((d) => ({
        to: d.token,
        title: message.title,
        body: message.body,
        sound: 'default',
        priority: 'high',
        channelId: 'default',
        ttl: 24 * 60 * 60,
        data: { url: message.url, userId: d.user_id },
      }))
    )
    for (const [n, ticket] of tickets.entries()) {
      const device = batch[n]
      if (ticket.status === 'ok' && ticket.id) {
        await db
          .table('push_tickets')
          .insert({ id: ticket.id, device_id: device.id, created_at: new Date() })
          .onConflict('id')
          .ignore()
      } else if (ticket.status === 'error') {
        await failed(device.id, ticket)
      }
      results.push(ticket)
    }
  }
  return results
}

/** A phone that has removed the app is forgotten; anything else is logged. */
async function failed(deviceId: number, result: ExpoResult) {
  if (result.details?.error === 'DeviceNotRegistered') {
    await db.from('push_devices').where('id', deviceId).delete()
    return
  }
  logger.error(
    { deviceId, error: result.details?.error, reason: result.message },
    'push: a notification could not be delivered'
  )
}

/**
 * Sends a notification to these people: those with a phone signed in, the
 * permission for this kind, and the kind not turned off.
 *
 * With `onceKey`, a person who already got that key is left out.
 */
export async function pushTo(
  userIds: number[],
  kind: PushKind,
  message: PushMessage,
  onceKey?: string
) {
  const devices = await devicesOf([...new Set(userIds)])
  if (!devices.length) return
  const { permission } = PUSH_KINDS.find((k) => k.key === kind)!

  const wanted = new Set<number>()
  for (const userId of new Set(devices.map((d) => d.user_id))) {
    const on = await pushSettings(userId)
    if (!on[kind]) continue
    const access = await accessFor(userId)
    if (!access.permissions.includes(permission)) continue
    if (onceKey) {
      const claimed = await db
        .table('push_sent')
        .insert({ user_id: userId, key: onceKey, created_at: new Date() })
        .onConflict(['user_id', 'key'])
        .ignore()
        .returning('id')
      if (!claimed.length) continue
    }
    wanted.add(userId)
  }
  const chosen = devices.filter((d) => wanted.has(d.user_id))
  if (chosen.length) await sendToDevices(chosen, message)
}

const running = new Set<Promise<void>>()

/**
 * Runs notification work without holding up or breaking the request that
 * caused it. Problems are logged.
 */
export function inBackground(work: () => Promise<void>) {
  const job: Promise<void> = work()
    .catch((error) => logger.error({ err: error }, 'push: could not send a notification'))
    .finally(() => running.delete(job))
  running.add(job)
}

/** Waits for the background work (used by the tests). */
export async function backgroundDone() {
  while (running.size) await Promise.all(running)
}

/**
 * Asks Expo what happened to messages sent a while ago (it has the answer
 * after about 15 minutes, and keeps it for a day).
 */
export async function checkReceipts(now = new Date()) {
  const minutesAgo = (n: number) => new Date(now.getTime() - n * 60_000)
  await db
    .from('push_tickets')
    .where('created_at', '<', minutesAgo(24 * 60))
    .delete()
  const tickets = await db
    .from('push_tickets')
    .where('created_at', '<=', minutesAgo(15))
    .orderBy('created_at')
    .limit(RECEIPT_BATCH)
  if (!tickets.length) return
  const receipts = await expo.receipts(tickets.map((t) => t.id))
  for (const ticket of tickets) {
    const receipt = receipts[ticket.id]
    if (!receipt) continue
    await db.from('push_tickets').where('id', ticket.id).delete()
    if (receipt.status === 'error') await failed(ticket.device_id, receipt)
  }
}
