'use client'

import type { ReactNode } from 'react'
import { useId, useRef, useState, useTransition } from 'react'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { FIRST_FEW, firstFew, reservationMarkOf } from '@/lib/search-sections'
import type { Recording, RecordingStopped } from '@/repository/recordings'
import type { Reservation, ReservationWrite } from '@/repository/reservations'
import { useToast } from '@/components/vela/toasts'
import { StopRecordingDialog } from '@/components/recordings/stop-recording'
import { GenreDot } from '@/components/reservations/genre-dot'
import { marked } from '@/components/search/hit-parts'
import { BookingPill } from '@/components/search/booking-pill'
import { CONTINUED } from '@/components/search/search-hits'
import { Unfold } from '@/components/vela/unfold'
import { ChevronDownIcon } from '@/components/vela/icons'
import { Spinner } from '@/components/vela/spinner'
import { waitsWhile } from '@/components/vela/waiting-rows'
import { recordingHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'

export const ROW =
  'relative flex min-h-[calc(56rem/16)] items-center gap-4 rounded-md px-2.5 py-2 transition-[background-color] duration-[140ms] ease-toy hover:bg-surface'

export const DIVIDED =
  "relative before:absolute before:top-0 before:right-2.5 before:left-2.5 before:h-px before:bg-hair before:content-[''] first:before:hidden"

export const TITLE =
  'block truncate text-[calc(14.5rem/16)] leading-5 font-semibold tracking-[-0.008em] text-ink'

export const COVERS =
  "after:absolute after:inset-0 after:rounded-md after:content-[''] outline-none focus-visible:after:shadow-ring"

export function Listed<T>({
  items,
  all,
  row,
}: {
  items: readonly T[]
  all: boolean | undefined
  row: (item: T) => ReactNode
}) {
  if (all === undefined) {
    return <ul>{items.map(row)}</ul>
  }

  const rest = items.slice(FIRST_FEW)

  return (
    <>
      <ul>{firstFew(items, false).map(row)}</ul>
      {all && rest.length > 0 && (
        <Unfold open className="-my-1" bodyClassName="py-1">
          <ul className={CONTINUED}>{rest.map(row)}</ul>
        </Unfold>
      )}
    </>
  )
}

export function SearchSection({
  name,
  title,
  count,
  listed = count,
  above,
  aside,
  below,
  waiting = false,
  startsOpen = false,
  alone = false,
  children,
  className,
}: {
  name: string
  title: string
  count: number
  listed?: number
  above?: ReactNode
  aside?: ReactNode
  below?: ReactNode
  waiting?: boolean
  startsOpen?: boolean
  alone?: boolean
  children: (all: boolean | undefined) => ReactNode
  className?: string
}) {
  const heading = useId()
  const [all, setAll] = useState(startsOpen)
  const turn = useRef<HTMLButtonElement>(null)
  const folds = !alone && listed > FIRST_FEW

  const turnOver = (): void => {
    setAll(!all)

    if (all) {
      requestAnimationFrame(() =>
        turn.current?.scrollIntoView({ block: 'nearest' }),
      )
    }
  }

  return (
    <section
      aria-labelledby={heading}
      data-section={name}
      className={cn('max-w-[calc(1180rem/16)]', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2
          id={heading}
          className="mx-2.5 flex items-baseline gap-2 text-title font-bold tracking-[-0.015em] text-ink"
        >
          {title}
          <span className="text-sub font-medium text-ink-2">
            <span className="font-code">{count}</span> 件
          </span>
        </h2>
        <span
          role="status"
          className="mr-auto flex items-center gap-1.5 text-sub font-semibold text-acc-text"
        >
          {waiting && (
            <>
              <Spinner size="control" />
              検索中
            </>
          )}
        </span>
        {aside}
      </div>
      {above}
      <div
        data-slot="search-section-body"
        {...waitsWhile(waiting)}
        className={cn('mt-2', waitsWhile(waiting).className)}
      >
        {children(folds ? all : undefined)}
        {folds && (
          <button
            ref={turn}
            type="button"
            data-slot="search-section-turn"
            onClick={turnOver}
            className={cn(
              DIVIDED,
              'flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-sub font-semibold text-acc-text transition-[background-color] duration-[140ms] ease-toy outline-none hover:bg-surface focus-visible:shadow-ring',
              name === 'broadcasts' && 'phone:before:hidden',
            )}
          >
            {all ? (
              'たたむ'
            ) : (
              <span>
                あと <span className="font-code">{listed - FIRST_FEW}</span>{' '}
                件を表示
              </span>
            )}
            <ChevronDownIcon
              aria-hidden
              className={cn('size-4', all && 'rotate-180')}
            />
          </button>
        )}
        {(all || !folds) && below}
      </div>
    </section>
  )
}

function refusalOf(
  written: Exclude<ReservationWrite, { state: 'ok' }>,
): string {
  return written.state === 'rejected'
    ? written.message
    : 'サインインし直してください'
}

function ReservationLine({
  reservation,
  words,
  onCancel,
  onRestore,
  onStop,
}: {
  reservation: Reservation
  words: readonly string[]
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
}) {
  const say = useToast()
  const [pending, start] = useTransition()
  const [gone, setGone] = useState(false)
  const [asksToStop, setAsksToStop] = useState(false)
  const mark = reservationMarkOf(reservation)

  if (gone) {
    return null
  }

  const restore = async () => {
    if (!onRestore) {
      return
    }

    const written = await onRestore(reservation.id)

    if (written.state !== 'ok') {
      say({ text: refusalOf(written) })

      return
    }

    setGone(false)
  }

  const cancel = () =>
    start(async () => {
      if (!onCancel) {
        return
      }

      const written = await onCancel(reservation.id)

      if (written.state !== 'ok') {
        say({ text: refusalOf(written) })

        return
      }

      setGone(true)
      say({
        text: '予約を取り消しました',
        title: reservation.title,
        action: onRestore
          ? {
              label: '元に戻す',
              onPress: () => void restore(),
            }
          : undefined,
      })
    })

  const stops = onStop && (() => setAsksToStop(true))
  const press = mark === 'recording' ? stops : onCancel && cancel

  return (
    <li data-reservation={reservation.id} className={DIVIDED}>
      <div className={ROW}>
        <span className="min-w-0 flex-1">
          <span className={TITLE}>
            <GenreDot genre={reservation.genre} className="mr-1.5" />
            {marked(reservation.title, words)}
          </span>
          <span className="mt-0.5 block truncate text-sub text-ink-2">
            {reservation.channelName}
            {'　'}
            <span className="font-code">{reservation.whenLabel}</span>
          </span>
        </span>
        <span data-slot="reservation-mark" data-mark={mark} className="flex">
          <BookingPill mark={mark} pending={pending} onPress={press} />
          {onStop && (
            <StopRecordingDialog
              title={reservation.title}
              open={asksToStop}
              onOpenChange={setAsksToStop}
              onStop={() => onStop(reservation.id)}
            />
          )}
        </span>
      </div>
    </li>
  )
}

export function ReservationsSection({
  reservations,
  words,
  onCancel,
  onRestore,
  onStop,
}: {
  reservations: readonly Reservation[]
  words: readonly string[]
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
}) {
  return (
    <SearchSection name="reservations" title="予約" count={reservations.length}>
      {(all) => (
        <Listed
          items={reservations}
          all={all}
          row={(one) => (
            <ReservationLine
              key={one.id}
              reservation={one}
              words={words}
              onCancel={onCancel}
              onRestore={onRestore}
              onStop={onStop}
            />
          )}
        />
      )}
    </SearchSection>
  )
}

export function RecordingsSection({
  recordings,
  words,
}: {
  recordings: readonly Recording[]
  words: readonly string[]
}) {
  const way = useWayBack()

  return (
    <SearchSection name="recordings" title="録画" count={recordings.length}>
      {(all) => (
        <Listed
          items={recordings}
          all={all}
          row={(one) => (
            <li key={one.id} data-recording={one.id} className={DIVIDED}>
              <div className={ROW}>
                <span className="min-w-0 flex-1">
                  <Link
                    href={recordingHrefAlong(way, one.id)}
                    className={cn(TITLE, COVERS, 'no-underline')}
                  >
                    {marked(one.title, words)}
                  </Link>
                  <span className="mt-0.5 block truncate text-sub text-ink-2">
                    {one.channel}
                    {'　'}
                    <span className="font-code">{one.recordedAtLabel}</span>
                  </span>
                </span>
              </div>
            </li>
          )}
        />
      )}
    </SearchSection>
  )
}
