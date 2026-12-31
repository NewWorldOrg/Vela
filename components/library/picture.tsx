'use client'

import { type ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { formatPlayerTime } from '@/lib/format'
import { watchedShareOf, watchStateOf } from '@/lib/library-days'
import { RECORDING_IN_PROGRESS_TERM } from '@/lib/state-terms'
import type { Recording } from '@/repository/recordings'
import { ASIDE_AT_REST } from '@/components/library/pick-start'
import { RecordingThumb } from '@/components/library/recording-thumb'

const GLASS =
  'pointer-events-none absolute z-[1] inline-flex h-5 items-center gap-1 rounded-full bg-[rgba(20,20,22,.6)] px-1.5 font-code text-micro leading-none font-semibold text-white backdrop-blur-md'

function WatchedBar({ share }: { share: number | undefined }) {
  if (share === undefined) {
    return null
  }

  return (
    <span
      aria-hidden="true"
      data-slot="watched-bar"
      className="pointer-events-none absolute right-[7px] bottom-1.5 left-[7px] z-[1] h-[3px] overflow-hidden rounded-full bg-white/40"
    >
      <span
        className="block h-full rounded-full bg-accent"
        style={{ width: `${share * 100}%` }}
      />
    </span>
  )
}

const RECORDING_MARK_PLACE = {
  alone: 'top-1.5 left-1.5',
  start: cn('top-1.5 left-1.5', ASIDE_AT_REST),
  tile: 'top-[calc(10rem/16)] left-[calc(37rem/16)]',
  phone: 'top-1.5 left-8',
} as const

export function Picture({
  recording,
  pick,
  corner = 'rounded-md',
  lengthShown = true,
  watchedShown = true,
  className,
  children,
}: {
  recording: Recording
  pick?: 'start' | 'tile' | 'phone'
  corner?: string
  lengthShown?: boolean
  watchedShown?: boolean
  className?: string
  children?: ReactNode
}) {
  const state = watchStateOf(recording)

  return (
    <span
      className={cn(
        'relative block aspect-video overflow-hidden bg-surface-2',
        corner,
        className,
      )}
    >
      <RecordingThumb
        recording={recording}
        className="absolute inset-0 size-full rounded-none"
        pictureClassName="group-hover:scale-[1.04]"
      />
      {recording.outcome === 'recording' && (
        <span
          data-slot="recording-mark"
          className={cn(
            GLASS,
            RECORDING_MARK_PLACE[pick ?? 'alone'],
            'font-sans',
          )}
        >
          <span className="breathes size-1.5 rounded-full bg-rec" />
          {RECORDING_IN_PROGRESS_TERM.label}
        </span>
      )}
      {lengthShown &&
        recording.lengthSec !== undefined &&
        recording.outcome !== 'recording' && (
          <span className={cn(GLASS, 'right-1.5 bottom-1.5')}>
            {formatPlayerTime(recording.lengthSec)}
          </span>
        )}
      {state === 'partway' && <WatchedBar share={watchedShareOf(recording)} />}
      {children}
    </span>
  )
}
