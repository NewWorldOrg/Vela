'use client'

import Link from 'next/link'
import { useId } from 'react'

import { delayOf, rowArrivesIn, rowDelayMs } from '@/lib/arrival'
import { recordingSpanOf } from '@/lib/recording-span'
import { cn } from '@/lib/utils'
import { genreOfLabel } from '@/lib/genres'
import type { Genre } from '@/repository/programs'
import type { Recording, RecordingStopped } from '@/repository/recordings'
import type { Reservation } from '@/repository/reservations'
import { OutcomeChip } from '@/components/recordings/outcome-chip'
import { StopRecording } from '@/components/recordings/stop-recording'
import { AttentionChips } from '@/components/library/attention-chips'
import { GenreDot } from '@/components/reservations/genre-dot'
import {
  PICKING_GRID,
  ROW_GRID,
  ROW_GROUND,
  ROW_LINE,
  COVERS_THE_ROW,
  RowGoes,
  SHOWN_ON_THE_ROW,
  TAKES_AWAY,
  whereFrom,
} from '@/components/reservations/reservation-row'
import { RowTimes } from '@/components/reservations/row-times'
import { recordingHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'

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
  onStop,
}: {
  recording: Recording
  reservation?: Reservation
  nth: number
  picking: boolean
  onStop: (recordingId: string) => Promise<RecordingStopped>
}) {
  const named = useId()
  const way = useWayBack()

  return (
    <li
      data-recording={recording.id}
      data-picking={picking ? '' : undefined}
      style={delayOf(rowDelayMs(nth))}
      className={cn(rowArrivesIn(nth), ROW_LINE)}
    >
      <div
        className={cn(
          'group/row relative',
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
          <Link
            href={recordingHrefAlong(way, recording.id)}
            aria-labelledby={named}
            className={COVERS_THE_ROW}
          />
          <span
            id={named}
            className="flex min-w-0 items-center gap-2 text-title font-semibold tracking-[-0.008em] text-ink"
          >
            <GenreDot genre={genreOf(recording, reservation)} />
            <span className="min-w-0 truncate">
              {reservation?.title ?? recording.title}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-sub text-ink-2">
            {recording.channel}
            {reservation && ` · ${whereFrom(reservation)}`}
          </span>
          <AttentionChips
            recording={recording}
            besideOutcome={recording.outcome === 'recording'}
            className="relative z-[2] mt-1 w-fit"
          />
        </span>
        <span className="flex min-w-0 items-center justify-end gap-2">
          {recording.outcome === 'recording' && (
            <span className="relative z-[2] flex items-center gap-2">
              <OutcomeChip
                recording={recording}
                also={[recording.outcomeDetail]}
              />
              {!picking && (
                <StopRecording
                  look="row"
                  title={reservation?.title ?? recording.title}
                  onStop={() => onStop(recording.id)}
                  className={cn(TAKES_AWAY, SHOWN_ON_THE_ROW)}
                />
              )}
            </span>
          )}
          <span className="pointer-events-none flex w-[calc(34rem/16)] justify-center">
            <RowGoes />
          </span>
        </span>
      </div>
    </li>
  )
}
