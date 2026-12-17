'use client'

import { useTransition, type ReactNode, type Ref } from 'react'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { formatClock } from '@/lib/format'
import { dayHeadingOf } from '@/lib/library-days'
import { recordingSpanOf } from '@/lib/recording-span'
import {
  endingLineOf,
  insteadLineOf,
  reservationsOf,
  runsByDay,
  type Timeline,
  type TimelineRow,
} from '@/lib/reservation-timeline'
import type { Span } from '@/lib/conflict-line'
import type { Reservation } from '@/repository/reservations'
import {
  watchLine,
  type NotificationWrite,
  type WaitingNotices,
  type WatchedProgramme,
} from '@/lib/notifications'
import type { Recording } from '@/repository/recordings'
import { Badge } from '@/components/ui/badge'
import { CloseIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import { pressable } from '@/lib/tactile'
import { ReservationStateChip } from '@/components/reservations/reservation-state-chip'
import { GenreDot } from '@/components/reservations/genre-dot'
import type { ReservationActions } from '@/components/reservations/reservation-row'
import { RowGoes, whereFrom } from '@/components/reservations/reservation-row'
import { OutcomeChip } from '@/components/recordings/outcome-chip'
import { AttentionChips } from '@/components/library/attention-chips'
import { NowLine } from '@/components/reservations/now-line'
import { genreOf } from '@/components/reservations/recording-result-row'
import { ReservationSaid } from '@/components/reservations/reservation-said'
import { Unfold, unfoldShows, useUnfolding } from '@/components/vela/unfold'
import {
  NOTIFY_ONLY,
  takenBackWords,
} from '@/components/notifications/notify-only-row'
import { NotifyBell } from '@/components/notifications/notify-bell'
import {
  ReservationChange,
  useTakeBack,
} from '@/components/reservations/reservation-change'
import {
  ReservationSettled,
  settlesHere,
} from '@/components/reservations/reservation-settled'
import { recordingHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'

export function clockOf(at: string): string {
  return formatClock(new Date(at).getTime())
}

export function spanOf(reservation: Reservation): Span | undefined {
  return reservation.span
}

const ROW_LINE =
  "relative before:absolute before:top-0 before:right-3 before:left-[calc(78rem/16)] before:h-px before:bg-hair before:content-[''] first:before:hidden"

const TAKE_BACK =
  'flex size-11 shrink-0 items-center justify-center self-center rounded-full text-ink-2 outline-none hover:bg-rec-soft hover:text-rec-text focus-visible:shadow-ring [&_svg]:size-[calc(17rem/16)]'

const ROW_FACE =
  'flex min-h-[calc(62rem/16)] min-w-0 flex-1 items-center gap-2.5 py-2.5 pr-3 pl-[calc(18rem/16)]'

function WatchRow({
  watch,
  onCancel,
}: {
  watch: WatchedProgramme
  onCancel: (id: string) => Promise<NotificationWrite>
}) {
  const say = useToast()
  const [pending, start] = useTransition()

  return (
    <li data-watch={watch.id} className={ROW_LINE}>
      <div className="flex items-stretch pr-1.5">
        <div className="flex min-h-[calc(62rem/16)] min-w-0 flex-1 items-center gap-2.5 py-2.5 pr-1 pl-[calc(18rem/16)]">
          <span className="flex w-[calc(50rem/16)] shrink-0 flex-col font-code leading-[calc(19rem/16)] tabular-nums">
            <span className="text-title font-semibold text-ink">
              {clockOf(watch.startAt)}
            </span>
            <span className="text-sub text-ink-2">{clockOf(watch.endAt)}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-[calc(7rem/16)] text-title leading-[calc(19rem/16)] font-semibold text-ink">
              <NotifyBell />
              <span className="min-w-0 truncate">{watch.title}</span>
            </span>
            <span className="mt-0.5 block truncate text-sub text-ink-2">
              {watchLine(watch)}
            </span>
          </span>
          <Badge variant="info" className="mr-1 shrink-0">
            {NOTIFY_ONLY}
          </Badge>
        </div>
        <button
          type="button"
          aria-label={`${watch.title} の視聴予約を取り消す`}
          disabled={pending}
          onClick={() =>
            start(async () => {
              say({
                text: takenBackWords(await onCancel(watch.id), watch.title),
              })
            })
          }
          className={cn(TAKE_BACK, pressable)}
        >
          <CloseIcon />
        </button>
      </div>
    </li>
  )
}

function PhoneRecordingRow({
  recording,
  reservation,
}: {
  recording: Recording
  reservation?: Reservation
}) {
  const span = recordingSpanOf(recording, reservation)
  const way = useWayBack()

  return (
    <li data-recording={recording.id} className={ROW_LINE}>
      <Link
        href={recordingHrefAlong(way, recording.id)}
        className={cn(
          ROW_FACE,
          'text-left no-underline outline-none focus-visible:shadow-ring',
          pressable,
        )}
      >
        <span className="flex w-[calc(50rem/16)] shrink-0 flex-col font-code leading-[calc(19rem/16)] tabular-nums">
          <span className="text-title font-semibold text-ink">
            {clockOf(span?.startAt ?? recording.startedAt)}
          </span>
          <span className="text-sub text-ink-2">
            {span ? clockOf(span.endAt) : ''}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-[calc(7rem/16)] text-title leading-[calc(19rem/16)] font-semibold text-ink">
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
            className="mt-1"
          />
        </span>
        {recording.outcome === 'recording' && (
          <span className="flex shrink-0">
            <OutcomeChip
              recording={recording}
              also={[recording.outcomeDetail]}
            />
          </span>
        )}
        <RowGoes />
      </Link>
    </li>
  )
}

function DayRuns({
  rows,
  now,
  children,
}: {
  rows: readonly TimelineRow[]
  now: Date
  children: (row: TimelineRow) => ReactNode
}) {
  return runsByDay(rows).map(({ day, rows: theirs }, at) => {
    const heading = day ? dayHeadingOf(day, now) : undefined

    return (
      <section key={`${day}-${at}`}>
        {heading && (
          <h2 className="flex items-baseline gap-1.5 px-[calc(18rem/16)] pt-3.5 pb-2 text-title font-bold tracking-[-0.01em] text-ink">
            {heading.near ?? <span className="font-code">{heading.date}</span>}
            {heading.near && (
              <span className="font-code text-sub font-medium text-ink-2">
                {heading.date}
              </span>
            )}
          </h2>
        )}
        <ul>{theirs.map(children)}</ul>
      </section>
    )
  })
}

export function PhoneReservationRows({
  timeline,
  reservations,
  notices,
  now,
  actions,
  chosenId,
  onChoose,
  nowRef,
  className,
}: {
  timeline: Timeline
  reservations: readonly Reservation[]
  notices?: WaitingNotices
  now: Date
  actions: ReservationActions
  chosenId?: string
  onChoose?: (reservation: Reservation) => void
  nowRef?: Ref<HTMLDivElement>
  className?: string
}) {
  const unfolded = useUnfolding()
  const takeBack = useTakeBack(actions)
  const way = useWayBack()

  const reservationRow = (reservation: Reservation) => {
    const span = spanOf(reservation)
    const opened = unfolded.open === reservation.id
    const recording = reservation.standing === 'recording'
    const cancellable =
      reservation.standing === 'scheduled' ||
      reservation.standing === 'conflict'
    const ending = endingLineOf(reservation)
    const instead = insteadLineOf(reservation, reservations)
    const recorded = onChoose ? undefined : reservation.recordingId
    const openable =
      !recorded && (cancellable || settlesHere(reservation, instead))
    const pressing = onChoose !== undefined || openable
    const face = (
      <>
        <span className="flex w-[calc(50rem/16)] shrink-0 flex-col font-code leading-[calc(19rem/16)] tabular-nums">
          <span className="text-title font-semibold text-ink">
            {span ? clockOf(span.startAt) : ''}
          </span>
          <span className="text-sub text-ink-2">
            {span ? clockOf(span.endAt) : ''}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-[calc(7rem/16)] text-title leading-[calc(19rem/16)] font-semibold text-ink">
            <GenreDot genre={reservation.genre} />
            <span className="min-w-0 truncate">{reservation.title}</span>
          </span>
          <span className="mt-0.5 block truncate text-sub text-ink-2">
            {reservation.channelName} · {whereFrom(reservation)}
          </span>
          {ending ? (
            <ReservationSaid said={ending} />
          ) : (
            reservation.standing !== 'scheduled' &&
            !recording && (
              <span className="mt-1 flex">
                <ReservationStateChip reservation={reservation} />
              </span>
            )
          )}
        </span>
        {recording && (
          <span className="flex shrink-0">
            <ReservationStateChip reservation={reservation} />
          </span>
        )}
        {recorded && <RowGoes />}
      </>
    )

    return (
      <li
        key={reservation.id}
        data-reservation={reservation.id}
        data-keep={reservation.id}
        data-chosen={reservation.id === chosenId ? '' : undefined}
        className={cn(
          ROW_LINE,
          reservation.id === chosenId &&
            'z-[1] rounded-md bg-surface before:hidden [&+li]:before:hidden',
          opened && 'rounded-md bg-surface before:hidden [&+li]:before:hidden',
        )}
      >
        <div className="flex items-stretch">
          {recorded ? (
            <Link
              href={recordingHrefAlong(way, recorded)}
              className={cn(
                ROW_FACE,
                'text-left no-underline outline-none focus-visible:shadow-ring',
                pressable,
              )}
            >
              {face}
            </Link>
          ) : pressing ? (
            <button
              type="button"
              aria-expanded={onChoose ? undefined : opened}
              aria-pressed={onChoose ? reservation.id === chosenId : undefined}
              onClick={() =>
                onChoose
                  ? onChoose(reservation)
                  : unfolded.toggle(reservation.id)
              }
              className={cn(
                ROW_FACE,
                'text-left outline-none focus-visible:shadow-ring',
                pressable,
              )}
            >
              {face}
            </button>
          ) : (
            <div className={ROW_FACE}>{face}</div>
          )}
        </div>
        {!onChoose && openable && unfoldShows(unfolded, reservation.id) && (
          <Unfold
            open={opened}
            bodyClassName={cn(
              'pt-1 pr-[calc(18rem/16)] pb-4',
              cancellable ? 'pl-[calc(18rem/16)]' : 'pl-[calc(78rem/16)]',
            )}
          >
            {cancellable ? (
              <ReservationChange
                reservation={reservation}
                actions={actions}
                onDone={() => opened && unfolded.toggle(reservation.id)}
                onTakeBack={() => {
                  takeBack(reservation)
                  unfolded.toggle(reservation.id)
                }}
              />
            ) : (
              <ReservationSettled
                reservation={reservation}
                instead={instead}
                actions={actions}
              />
            )}
          </Unfold>
        )}
      </li>
    )
  }

  const rowOf = (row: TimelineRow) => {
    if (row.kind === 'watch') {
      return (
        notices && (
          <WatchRow
            key={row.watch.id}
            watch={row.watch}
            onCancel={notices.onCancel}
          />
        )
      )
    }

    if (row.kind === 'recording') {
      return (
        <PhoneRecordingRow
          key={row.recording.id}
          recording={row.recording}
          reservation={row.reservation}
        />
      )
    }

    return reservationsOf(row).map(reservationRow)
  }

  return (
    <div
      data-slot="phone-reservation-rows"
      className={cn('-mx-3.5', className)}
    >
      <DayRuns rows={timeline.ahead} now={now}>
        {rowOf}
      </DayRuns>
      <NowLine ref={nowRef} now={now} className="px-[calc(18rem/16)]" />
      <DayRuns rows={timeline.behind} now={now}>
        {rowOf}
      </DayRuns>
    </div>
  )
}
