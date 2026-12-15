'use client'

import Link from 'next/link'

import { delayOf, rowArrivesIn, rowDelayMs } from '@/lib/arrival'
import { recordingSpanOf } from '@/lib/recording-span'
import { cn } from '@/lib/utils'
import { genreOfLabel, type Genre } from '@/repository/programs'
import type { Recording } from '@/repository/recordings'
import type { Reservation } from '@/repository/reservations'
import { Button } from '@/components/ui/button'
import { AttentionChips } from '@/components/library/attention-chips'
import { GenreDot } from '@/components/reservations/genre-dot'
import {
  PICKING_GRID,
  ROW_GRID,
  ROW_GROUND,
  ROW_LINE,
  TO_THE_LIBRARY,
  whereFrom,
} from '@/components/reservations/reservation-row'
import { RowTimes } from '@/components/reservations/row-times'

export function genreOf(
  recording: Recording,
  reservation?: Reservation,
): Genre | undefined {
  return (
    reservation?.genre ??
    (recording.genre ? genreOfLabel(recording.genre) : undefined)
  )
}

export function RecordingResultRow({
  recording,
  reservation,
  nth,
  picking,
}: {
  recording: Recording
  reservation?: Reservation
  nth: number
  picking: boolean
}) {
  return (
    <li
      data-recording={recording.id}
      data-picking={picking ? '' : undefined}
      style={delayOf(rowDelayMs(nth))}
      className={cn(rowArrivesIn(nth), ROW_LINE)}
    >
      <div
        className={cn(
          'relative',
          ROW_GRID,
          ROW_GROUND,
          picking && PICKING_GRID,
        )}
      >
        {picking && <span aria-hidden="true" />}
        <RowTimes
          span={recordingSpanOf(recording, reservation)}
          whenLabel={recording.recordedAtLabel}
        />
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2 text-title font-semibold tracking-[-0.008em] text-ink">
            <GenreDot genre={genreOf(recording, reservation)} />
            <span className="min-w-0 truncate">
              {reservation?.title ?? recording.title}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-sub text-ink-2">
            {recording.channel}
            {reservation && ` · ${whereFrom(reservation)}`}
          </span>
          <AttentionChips recording={recording} className="mt-1" />
        </span>
        <span className="relative z-[2] flex min-w-0 items-center justify-end gap-2">
          <Button variant="play" size="sm" asChild>
            <Link href={`/recordings/${recording.id}`}>{TO_THE_LIBRARY}</Link>
          </Button>
          <span aria-hidden="true" className="w-[calc(34rem/16)]" />
        </span>
      </div>
    </li>
  )
}
