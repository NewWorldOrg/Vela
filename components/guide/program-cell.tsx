'use client'

import { memo } from 'react'

import type { BookingMark, GuidePiece } from '@/lib/guide'
import { bookingMarkOf } from '@/lib/guide'
import { halfWidthOf } from '@/lib/guide-cell'
import {
  RECORDING_IN_PROGRESS_TERM,
  RESERVATION_STANDING_TERMS,
} from '@/lib/state-terms'
import { cn } from '@/lib/utils'
import type { Program } from '@/repository/programs'
import {
  GENRE_MARK_CLASS,
  groundOf,
  remOfMinutes,
  type CellTime,
} from '@/lib/guide-metrics'
import { BellIcon } from '@/components/vela/icons'

export const WATCHED_SAYS = '視聴予約'

const MARK_SAYS: Record<BookingMark, string> = {
  booked: RESERVATION_STANDING_TERMS.scheduled.label,
  recording: RECORDING_IN_PROGRESS_TERM.label,
}

const HALF_GAP = '2px'

export const ProgramCell = memo(function ProgramCell({
  program: p,
  piece,
  time,
  splitAt,
  selected,
  onSelect,
}: {
  program: Program
  piece: Omit<GuidePiece<Program>, 'program'>
  time: CellTime
  splitAt?: string
  selected: boolean
  onSelect: (program: Program) => void
}) {
  const mark = bookingMarkOf(p.booking)
  const ended = time === 'ended'

  return (
    <button
      type="button"
      data-opens="program-panel"
      data-tap-exempt="a cell is as tall as the programme is long"
      data-time={time}
      aria-pressed={selected}
      onClick={() => onSelect(p)}
      style={{
        top: `calc(${remOfMinutes(piece.startMin)} + ${HALF_GAP})`,
        height: `calc(${remOfMinutes(piece.durationMin)} - 2 * ${HALF_GAP})`,
        gridColumn: `${piece.column + 1} / span ${piece.span}`,
        ['--cell-ground' as string]: groundOf(
          p.genre,
          time,
          splitAt && `calc(${splitAt} - ${HALF_GAP})`,
        ),
      }}
      className={cn(
        'guide-cell',
        selected && 'z-[3] shadow-[inset_0_0_0_2px_var(--accent)]',
      )}
    >
      <span className="guide-cell-body">
        <span className="guide-cell-text">
          <span
            className={cn(
              'guide-cell-title',
              ended && 'text-ink-2',
              p.watch && 'pr-[calc(18rem/16)]',
            )}
          >
            {mark && (
              <span className="guide-cell-inline-mark">
                <BookingMarkOf mark={mark} glyphOnly />
              </span>
            )}
            {piece.head && (
              <span className="guide-cell-start">
                <span
                  aria-hidden="true"
                  className={cn(
                    'guide-cell-genre-dot',
                    GENRE_MARK_CLASS[p.genre],
                    ended && 'opacity-45',
                  )}
                />
                {p.startLabel}
              </span>
            )}
            {halfWidthOf(p.title)}
          </span>
          {mark && (
            <span
              className={cn(
                'guide-cell-marks',
                mark === 'recording' && 'text-rec-text',
              )}
            >
              <BookingMarkOf mark={mark} />
            </span>
          )}
          {piece.head && (p.endUndecided || p.description) && (
            <span className="guide-cell-desc">
              {p.endUndecided && '終了未定 '}
              {p.description && halfWidthOf(p.description)}
            </span>
          )}
        </span>
      </span>
      {mark && <span className="sr-only">{MARK_SAYS[mark]}</span>}
      {p.watch && (
        <span data-slot="notify-bell" className="guide-cell-bell">
          <BellIcon aria-hidden="true" className="size-full" />
          <span className="sr-only">{WATCHED_SAYS}</span>
        </span>
      )}
    </button>
  )
})

export function BookingMarkOf({
  mark,
  glyphOnly = false,
}: {
  mark: BookingMark
  glyphOnly?: boolean
}) {
  return (
    <span
      data-booking-mark={mark}
      aria-hidden="true"
      className={cn(
        'inline-flex items-center gap-1.5',
        mark === 'recording' ? 'text-rec-text' : 'text-warn-text',
      )}
    >
      {mark === 'recording' ? (
        <span className="size-2 rounded-full bg-rec" />
      ) : (
        <span className="size-2.5 rounded-full border-[1.5px] border-warn" />
      )}
      {!glyphOnly && (mark === 'recording' ? MARK_SAYS.recording : '予約')}
    </span>
  )
}
