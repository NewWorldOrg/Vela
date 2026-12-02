'use client'

import { signedOut } from '@/lib/signed-out'
import { type NotificationWrite, type WatchWrite } from '@/lib/notifications'

export const NOTIFY_START = '視聴予約'

export const LEAD_NAME = '通知時刻'

export const STOP_NOTIFYING = '視聴予約を取り消す'

const SIGNED_OUT = signedOut('操作')

export function refusalOf(
  result: Exclude<NotificationWrite | WatchWrite, { state: 'ok' }>,
): string {
  return result.state === 'unauthenticated' ? SIGNED_OUT : result.message
}
