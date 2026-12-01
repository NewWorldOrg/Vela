'use client'

import { useRef, useState } from 'react'

import {
  DELIVERIES_UNREAD,
  deliveriesShown,
  deliveryLogOf,
  deliveryPageToRead,
  withDeliveryPage,
  type DeliveryLog,
  type DeliveryPageAsked,
  type DeliveryPageRead,
  type NotificationDelivery,
  type NotificationsScreen,
} from '@/lib/notifications'
import { signedOut } from '@/lib/signed-out'

export type DeliveryReading =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'failed'; message: string }

export type ReadDeliveries = (
  destinationId: string,
  after: string,
) => Promise<DeliveryPageRead>

type LogScreen = Pick<NotificationsScreen, 'deliveries' | 'nextDeliveries'>

interface Kept {
  screen: LogScreen
  destinationId: string | undefined
  log: DeliveryLog
  reading: DeliveryReading
}

const IDLE: DeliveryReading = { state: 'idle' }

const SIGNED_OUT = signedOut('続きを表示')

function fresh(screen: LogScreen, destinationId: string | undefined): Kept {
  return { screen, destinationId, log: deliveryLogOf(screen), reading: IDLE }
}

function settled(
  kept: Kept,
  asked: DeliveryPageAsked,
  read: DeliveryPageRead,
): Kept {
  if (kept.log.next[asked.destinationId] !== asked.after) {
    return { ...kept, reading: IDLE }
  }

  switch (read.state) {
    case 'ok':
      return {
        ...kept,
        log: withDeliveryPage(kept.log, asked.destinationId, read),
        reading: IDLE,
      }
    case 'unauthenticated':
      return { ...kept, reading: { state: 'failed', message: SIGNED_OUT } }
    default:
      return { ...kept, reading: { state: 'failed', message: read.message } }
  }
}

async function readOrSayUnread(
  read: ReadDeliveries,
  asked: DeliveryPageAsked,
): Promise<DeliveryPageRead> {
  try {
    return await read(asked.destinationId, asked.after)
  } catch {
    return { state: 'unread', message: DELIVERIES_UNREAD }
  }
}

export function useDeliveryLog(
  screen: LogScreen,
  destinationId: string | undefined,
  read: ReadDeliveries,
): {
  deliveries: NotificationDelivery[]
  reading: DeliveryReading
  more: boolean
  readMore: () => void
} {
  const [kept, setKept] = useState(() => fresh(screen, destinationId))
  const pages = useRef(
    new WeakMap<LogScreen, Map<string, Promise<DeliveryPageRead>>>(),
  )
  const current =
    kept.screen === screen && kept.destinationId === destinationId
      ? kept
      : fresh(screen, destinationId)

  if (current !== kept) {
    setKept(current)
  }

  const asked = deliveryPageToRead(current.log, destinationId)

  const readMore = () => {
    if (!asked || current.reading.state === 'reading') {
      return
    }

    const known =
      pages.current.get(screen) ?? new Map<string, Promise<DeliveryPageRead>>()
    const key = `${asked.destinationId}\n${asked.after}`
    const reading = known.get(key) ?? readOrSayUnread(read, asked)

    const ours = (now: Kept) =>
      now.screen === screen && now.destinationId === destinationId

    pages.current.set(screen, known.set(key, reading))
    setKept((now) =>
      ours(now) ? { ...now, reading: { state: 'reading' } } : now,
    )

    void reading.then((answer) => {
      if (answer.state !== 'ok') {
        known.delete(key)
      }

      setKept((now) => (ours(now) ? settled(now, asked, answer) : now))
    })
  }

  return {
    deliveries: deliveriesShown(current.log, destinationId),
    reading: current.reading,
    more: asked !== undefined,
    readMore,
  }
}
