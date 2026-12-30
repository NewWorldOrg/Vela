'use client'

import Link from 'next/link'
import { useId, useState, useTransition } from 'react'

import { reservationAnchor } from '@/lib/reservations'
import { signedOut } from '@/lib/signed-out'
import type {
  ConflictEntry,
  Reservation,
  ReservationRevision,
  ReservationWrite,
} from '@/repository/reservations'
import type { RecordingStopped } from '@/repository/recordings'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { InlineAlert } from '@/components/vela/inline-alert'
import { IconButton } from '@/components/vela/icon-button'
import { ChevronRightIcon, CloseIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import { delayOf, rowArrivesIn, rowDelayMs } from '@/lib/arrival'
import { EditReservationDialog } from '@/components/reservations/edit-reservation-dialog'
import { DisplacedNotice } from '@/components/reservations/displaced-notice'
import { GenreDot } from '@/components/reservations/genre-dot'
import { ReservationAttention } from '@/components/reservations/reservation-attention'
import {
  ReservationSettled,
  settlesHere,
} from '@/components/reservations/reservation-settled'
import { cn } from '@/lib/utils'
import { RowTimes } from '@/components/reservations/row-times'
import { Unfold } from '@/components/vela/unfold'
import { ReservationSaid } from '@/components/reservations/reservation-said'
import { recordingHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'

export interface ReservationActions {
  onCancel: (id: string) => Promise<ReservationWrite>
  onRestore: (id: string) => Promise<ReservationWrite>
  onRaise: (id: string, priority: number) => Promise<ReservationWrite>
  onRevise: (
    id: string,
    revision: ReservationRevision,
  ) => Promise<ReservationWrite>
  onDiscard: (id: string) => Promise<ReservationWrite>
  onStop: (recordingId: string) => Promise<RecordingStopped>
}

const SIGNED_OUT = signedOut('操作')

export const SHOWN_ON_THE_ROW =
  'opacity-0 transition-opacity duration-[140ms] group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100'

export const COVERS_THE_ROW =
  'absolute inset-0 z-[1] cursor-pointer rounded-md outline-none focus-visible:shadow-ring'

export function RowGoes() {
  return (
    <ChevronRightIcon
      aria-hidden="true"
      className="size-4 shrink-0 text-ink-3"
    />
  )
}

export const ROW_GRID =
  'grid min-h-[calc(62rem/16)] grid-cols-[calc(76rem/16)_minmax(0,1fr)_auto] items-center gap-x-5 px-2.5 py-2'

export const PICKING_GRID =
  'grid-cols-[calc(24rem/16)_calc(76rem/16)_minmax(0,1fr)_auto]'

export const ROW_LINE =
  "relative before:absolute before:top-0 before:right-2.5 before:left-[calc(106rem/16)] before:border-t before:border-hair before:content-[''] before:transition-opacity before:duration-[140ms] first:before:hidden has-[>div:first-child:hover]:before:opacity-0 data-open:before:opacity-0 [&:has(>div:first-child:hover)+li]:before:opacity-0 [&[data-open]+li]:before:opacity-0 data-[picking]:before:left-[calc(150rem/16)]"

export const TAKES_AWAY =
  'not-disabled:hover:bg-rec-soft not-disabled:hover:text-rec-text'

export const ROW_GROUND =
  'rounded-md transition-[background-color] duration-[140ms] ease-toy hover:bg-surface'

export function whereFrom(reservation: Reservation): string {
  return reservation.ruleName
    ? `${reservation.origin}「${reservation.ruleName}」`
    : reservation.origin
}

export function ReservationRow({
  reservation,
  nth,
  open,
  shown = open,
  onToggle,
  picking,
  selected,
  onSelect,
  actions,
  segment,
  loses,
  said,
  instead,
}: {
  reservation: Reservation
  segment?: { nth: number; of: number }
  nth: number
  open: boolean
  shown?: boolean
  onToggle: () => void
  picking: boolean
  selected: boolean
  onSelect: (chosen: boolean) => void
  actions: ReservationActions
  loses?: string
  said?: string
  instead?: string
}) {
  const way = useWayBack()
  const cancellable =
    reservation.standing === 'conflict' || reservation.standing === 'scheduled'
  const changeable = cancellable
  const recorded = reservation.recordingId
  const openable =
    !recorded && (changeable || settlesHere(reservation, instead))
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const [displaced, setDisplaced] = useState<ConflictEntry[]>()
  const say = useToast()
  const panel = useId()
  const named = useId()

  const settle = (result: ReservationWrite) => {
    setRefusal(
      result.state === 'unauthenticated'
        ? SIGNED_OUT
        : result.state === 'rejected'
          ? result.message
          : undefined,
    )
    setDisplaced(result.state === 'ok' ? result.displaced : undefined)
  }

  const run = (write: () => Promise<ReservationWrite>) => {
    startTransition(async () => {
      setRefusal(undefined)
      setDisplaced(undefined)
      settle(await write())
    })
  }

  const takeBack = () =>
    startTransition(async () => {
      setRefusal(undefined)
      setDisplaced(undefined)

      const result = await actions.onCancel(reservation.id)

      settle(result)

      if (result.state === 'ok') {
        say({
          text: '予約を取り消しました',
          action: {
            label: '元に戻す',
            onPress: () => void actions.onRestore(reservation.id),
          },
        })
      }
    })

  const revise = async (id: string, revision: ReservationRevision) => {
    setDisplaced(undefined)

    const result = await actions.onRevise(id, revision)

    if (result.state === 'ok') {
      settle(result)
    }

    return result
  }

  const title = (
    <>
      <GenreDot genre={reservation.genre} />
      <span className="min-w-0 truncate">{reservation.title}</span>
    </>
  )

  return (
    <li
      id={reservationAnchor(reservation.id)}
      data-reservation={reservation.id}
      data-state={selected ? 'selected' : undefined}
      data-segment={segment ? '' : undefined}
      data-open={open ? '' : undefined}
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
          (open || selected) && 'bg-surface',
          open && 'rounded-b-none',
        )}
      >
        {picking && (
          <Checkbox
            checked={selected}
            onCheckedChange={(next) => onSelect(next === true)}
            aria-label={`${reservation.title} を選択`}
            className="relative z-[2]"
          />
        )}
        <RowTimes span={reservation.span} whenLabel={reservation.whenLabel} />
        <span className="min-w-0">
          {recorded ? (
            <Link
              href={recordingHrefAlong(way, recorded)}
              aria-labelledby={named}
              className={COVERS_THE_ROW}
            />
          ) : (
            openable && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? panel : undefined}
                aria-labelledby={named}
                onClick={onToggle}
                className={COVERS_THE_ROW}
              />
            )
          )}
          <span
            id={named}
            className="flex min-w-0 items-center gap-2 text-title font-semibold tracking-[-0.008em] text-ink"
          >
            {title}
          </span>
          <span className="mt-0.5 block truncate text-sub text-ink-2">
            {reservation.channelName}
            {segment && ` · 区切り ${segment.nth} / ${segment.of}`}
            {` · ${whereFrom(reservation)}`}
          </span>
          <ReservationSaid said={said} />
        </span>
        <span
          className={cn(
            'relative z-[2] flex min-w-0 items-center justify-end gap-2',
            recorded &&
              'pointer-events-none [&_[data-slot=row-chips]]:pointer-events-auto',
          )}
        >
          <span
            data-slot="row-chips"
            className="flex flex-wrap items-center justify-end gap-1.5"
          >
            {!said && (
              <ReservationAttention reservation={reservation} loses={loses} />
            )}
          </span>
          {cancellable ? (
            <IconButton
              variant="quiet"
              aria-label="取り消し"
              className={cn(TAKES_AWAY, SHOWN_ON_THE_ROW)}
              disabled={pending}
              onClick={takeBack}
            >
              <CloseIcon />
            </IconButton>
          ) : recorded ? (
            <span className="pointer-events-none flex w-[calc(34rem/16)] justify-center">
              <RowGoes />
            </span>
          ) : (
            <span aria-hidden="true" className="w-[calc(34rem/16)]" />
          )}
        </span>
      </div>
      {shown && openable && (
        <Unfold
          open={open}
          id={panel}
          className="rounded-b-md bg-surface"
          bodyClassName="pt-1.5 pr-4 pb-4 pl-[calc(106rem/16)]"
        >
          {!changeable && (
            <ReservationSettled
              reservation={reservation}
              instead={instead}
              actions={actions}
            />
          )}
          {changeable && reservation.note && (
            <p className="mb-3.5 text-sub text-ink-2">{reservation.note}</p>
          )}
          {reservation.standing === 'conflict' && (
            <Button
              variant="play"
              size="sm"
              disabled={pending}
              className="mb-3.5"
              onClick={() =>
                run(() =>
                  actions.onRaise(
                    reservation.id,
                    reservation.conflict?.raiseTo ?? reservation.priority + 1,
                  ),
                )
              }
            >
              この予約を優先
            </Button>
          )}
          {changeable && (
            <EditReservationDialog
              key={reservation.id}
              layout="row"
              open
              onOpenChange={(next) => !next && onToggle()}
              onRevise={revise}
              booking={{
                id: reservation.id,
                title: reservation.title,
                priority: reservation.priority,
                marginBeforeSeconds: reservation.marginBeforeSeconds,
                marginAfterSeconds: reservation.marginAfterSeconds,
                encodeWhenRecorded: reservation.encodeWhenRecorded,
              }}
            />
          )}
        </Unfold>
      )}
      {(refusal || displaced) && (
        <div
          aria-live="polite"
          className="pt-1.5 pr-2.5 pb-3 pl-[calc(106rem/16)]"
        >
          {refusal ? (
            <InlineAlert tone="warn">{refusal}</InlineAlert>
          ) : (
            <DisplacedNotice entries={displaced} />
          )}
        </div>
      )}
    </li>
  )
}
