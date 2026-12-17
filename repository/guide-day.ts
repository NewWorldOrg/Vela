import { unstable_rethrow } from 'next/navigation'

import { type GuideDayRead, GUIDE_DAY_UNREAD } from '@/lib/guide-day-read'
import { packedRowsOf } from '@/lib/packed-rows'
import type { ProgrammeWatch } from '@/lib/notifications'
import { couldNot } from '@/lib/try-again'
import type { ChannelKind } from '@/repository/channels'
import {
  forTheGrid,
  programsOfDay,
  type ProgramBooking,
} from '@/repository/programs'

const KINDS: readonly ChannelKind[] = ['terrestrial', 'bs', 'cs110']

const A_DATE = /^\d{4}-\d{2}-\d{2}$/

function isADate(date: string): boolean {
  return A_DATE.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`))
}

function whyUnread(error: unknown): string {
  return error instanceof Error && error.constructor === Error
    ? error.message
    : couldNot(GUIDE_DAY_UNREAD)
}

export async function readGuideDay(
  rawKind: string | null,
  date: string | null,
  bookings: Promise<ReadonlyMap<string, ProgramBooking>>,
  watches: Promise<ReadonlyMap<string, ProgrammeWatch>>,
): Promise<GuideDayRead> {
  const kind = KINDS.find((one) => one === rawKind)

  bookings.catch(() => undefined)
  watches.catch(() => undefined)

  if (kind === undefined || date === null || !isADate(date)) {
    return { state: 'unread', message: GUIDE_DAY_UNREAD }
  }

  try {
    const programs = await programsOfDay(kind, date, bookings, watches)

    return { state: 'ok', programs: packedRowsOf(programs.map(forTheGrid)) }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unread', message: whyUnread(error) }
  }
}
