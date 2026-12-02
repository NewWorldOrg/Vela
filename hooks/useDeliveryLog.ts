'use client'

import { useRef, useState } from 'react'

import {
  DELIVERIES_UNREAD,
  UNREAD_LOG,
  deliveryLogOf,
  withDeliveryPage,
  withFirstPageAgain,
  type DeliveryLog,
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
  destinationId: string | undefined,
  after: string | undefined,
) => Promise<DeliveryPageRead>

type LogScreen = Pick<
  NotificationsScreen,
  'destinations' | 'deliveries' | 'deliveriesNext'
>

interface Kept {
  screen: LogScreen
  destinationId: string | undefined
  log: DeliveryLog
  reading: DeliveryReading
}

const IDLE: DeliveryReading = { state: 'idle' }

const SIGNED_OUT = signedOut('続きを表示')

function fresh(screen: LogScreen, destinationId: string | undefined): Kept {
  return {
    screen,
    destinationId,
    log: destinationId === undefined ? deliveryLogOf(screen) : UNREAD_LOG,
    reading: IDLE,
  }
}

function settled(
  kept: Kept,
  after: string | undefined,
  read: DeliveryPageRead,
): Kept {
  if (kept.log.ended || kept.log.after !== after) {
    return { ...kept, reading: IDLE }
  }

  switch (read.state) {
    case 'ok':
      return { ...kept, log: withDeliveryPage(kept.log, read), reading: IDLE }
    case 'unauthenticated':
      return { ...kept, reading: { state: 'failed', message: SIGNED_OUT } }
    default:
      return { ...kept, reading: { state: 'failed', message: read.message } }
  }
}

function readAgain(kept: Kept, screen: LogScreen): Kept {
  const first =
    kept.destinationId === undefined
      ? screen.deliveries
      : screen.deliveries.filter(
          (one) => one.destinationId === kept.destinationId,
        )

  return {
    ...kept,
    screen,
    log: withFirstPageAgain(
      kept.log,
      first,
      new Set(screen.destinations.map(({ id }) => id)),
    ),
  }
}

async function readOrSayUnread(
  read: ReadDeliveries,
  destinationId: string | undefined,
  after: string | undefined,
): Promise<DeliveryPageRead> {
  try {
    return await read(destinationId, after)
  } catch {
    return { state: 'unread', message: DELIVERIES_UNREAD }
  }
}

function currentOf(
  kept: Kept,
  screen: LogScreen,
  destinationId: string | undefined,
): Kept {
  if (kept.destinationId !== destinationId) {
    return fresh(screen, destinationId)
  }

  return kept.screen === screen ? kept : readAgain(kept, screen)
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
  const pages = useRef(new Map<string, Promise<DeliveryPageRead>>())
  const current = currentOf(kept, screen, destinationId)

  if (current !== kept) {
    setKept(current)
  }

  const { after, ended } = current.log

  const readMore = () => {
    if (ended || current.reading.state === 'reading') {
      return
    }

    const known = pages.current
    const key = `${destinationId ?? ''}\n${after ?? ''}`
    const reading =
      known.get(key) ?? readOrSayUnread(read, destinationId, after)
    const ours = (now: Kept) => now.destinationId === destinationId

    known.set(key, reading)
    setKept((now) =>
      ours(now) ? { ...now, reading: { state: 'reading' } } : now,
    )

    void reading.then((answer) => {
      if (answer.state !== 'ok') {
        known.delete(key)
      }

      setKept((now) => (ours(now) ? settled(now, after, answer) : now))
    })
  }

  return {
    deliveries: current.log.rows,
    reading: current.reading,
    more: !ended,
    readMore,
  }
}
