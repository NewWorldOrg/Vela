'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { cn } from '@/lib/utils'
import type { Recording, RecordingDiscarded } from '@/repository/recordings'
import { DeleteRecordingDialog } from '@/components/recordings/delete-recording-dialog'
import { RecordingRow } from '@/components/library/recording-row'
import { WHEN_LABELS } from '@/lib/when-terms'
import { TableHead } from '@/components/ui/table'
import type { Picking, PickStarting } from '@/lib/library-tiles'
import { ChevronDownIcon } from '@/components/vela/icons'
import { waitsWhile } from '@/components/vela/waiting-rows'
import type { LibraryEntry } from '@/lib/library-timeline'
import { saidOf } from '@/lib/library-timeline'
import type { Reservation } from '@/repository/reservations'
import type { ReservationKeeping } from '@/hooks/useReservationKeeping'
import { ReservationLineRow } from '@/components/library/reservation-line-row'
import { NowLine } from '@/components/library/now-line'

export interface TableTimeline {
  ahead: LibraryEntry[]
  behind: LibraryEntry[]
  reservations: readonly Reservation[]
  now: Date
  keeping: ReservationKeeping
}

interface TableGroup {
  key: string
  name: string
  items: Recording[]
  reservations?: Reservation[]
}

const TABLE_MIN = '60rem'

const HEAD = 'sticky top-0 z-10 h-10 border-0 text-ink-2'

export function RecordingsTable({
  items,
  groups,
  timeline,
  onDelete,
  picking,
  onPickStart,
  waiting = false,
  className,
}: {
  items: Recording[]
  groups?: TableGroup[]
  timeline?: TableTimeline
  onDelete: (id: string) => Promise<RecordingDiscarded>
  picking?: Picking
  onPickStart?: PickStarting
  waiting?: boolean
  className?: string
}) {
  const router = useRouter()
  const [asked, setAsked] = useState<Recording | null>(null)
  const wait = waitsWhile(waiting)
  const columns = 8
  const [open, setOpen] = useState<string>()

  const rowOf = (r: Recording, nth: number) => (
    <RecordingRow
      key={r.id}
      nth={nth}
      recording={r}
      picking={picking !== undefined}
      onOpen={() => router.push(`/recordings/${r.id}`)}
      onDelete={() => setAsked(r)}
      selected={picking?.picked.has(r.id) ?? false}
      said={picking?.said?.get(r.id)}
      onSelect={(range) => picking?.onPick(r.id, range)}
      onPickStart={onPickStart && (() => onPickStart(r.id))}
    />
  )

  const reservationRowOf = (
    reservation: Reservation,
    nth: number,
    along: TableTimeline,
  ) => (
    <ReservationLineRow
      key={reservation.id}
      reservation={reservation}
      said={saidOf(reservation, along.reservations)}
      now={along.now}
      nth={nth}
      open={open === reservation.id}
      onToggle={() =>
        setOpen((was) => (was === reservation.id ? undefined : reservation.id))
      }
      keeping={along.keeping}
    />
  )

  const entryRowOf = (
    entry: LibraryEntry,
    nth: number,
    along: TableTimeline,
  ) =>
    entry.kind === 'recording'
      ? rowOf(entry.recording, nth)
      : reservationRowOf(entry.reservation, nth, along)

  const groupHeadOf = (group: TableGroup) => {
    if (!group.reservations || group.reservations.length === 0) {
      return (
        <>
          <span className="font-code">{group.items.length}</span> 話
        </>
      )
    }

    const next = group.reservations.at(-1)

    return (
      <>
        録画 <span className="font-code">{group.items.length}</span>・予約{' '}
        <span className="font-code">{group.reservations.length}</span>
        {next && (
          <span className="ml-3">
            次回 <span className="font-code">{next.whenLabel}</span>
          </span>
        )}
      </>
    )
  }

  const bodyOf = () => {
    if (groups) {
      return groups.map((group) => (
        <tbody key={group.key} role="rowgroup">
          <tr role="row">
            <TableHead
              role="rowheader"
              colSpan={columns}
              className="border-0 bg-transparent px-2.5 pt-6 pb-2 text-left text-heading leading-[calc(22rem/16)] font-bold tracking-[-0.015em] text-ink"
            >
              {group.name}
              <span
                data-slot="series-count"
                className="ml-2 text-sub font-medium tracking-normal text-ink-2"
              >
                {groupHeadOf(group)}
              </span>
            </TableHead>
          </tr>
          {timeline &&
            (group.reservations ?? []).map((one, nth) =>
              reservationRowOf(one, nth, timeline),
            )}
          {group.items.map(rowOf)}
        </tbody>
      ))
    }

    if (timeline) {
      return (
        <tbody role="rowgroup">
          {timeline.ahead.map((entry, nth) => entryRowOf(entry, nth, timeline))}
          <NowLine now={timeline.now} inTable />
          {timeline.behind.map((entry, nth) =>
            entryRowOf(entry, nth, timeline),
          )}
        </tbody>
      )
    }

    return <tbody role="rowgroup">{items.map(rowOf)}</tbody>
  }

  return (
    <div
      data-slot="table-container"
      inert={wait.inert}
      className={cn('min-w-0 overflow-x-auto', wait.className, className)}
    >
      <table
        role="table"
        className="w-full table-fixed border-separate border-spacing-0"
        style={{ minWidth: TABLE_MIN }}
      >
        <colgroup>
          <col style={{ width: 'calc(118rem/16)' }} />
          <col />
          <col style={{ width: '9.5rem' }} />
          <col style={{ width: '10.5rem' }} />
          <col style={{ width: '5.5rem' }} />
          <col style={{ width: '9rem' }} />
          <col
            className="hidden min-[1366px]:table-column group-data-[beside]/columns:min-[1366px]:hidden"
            style={{ width: '13rem' }}
          />
          <col style={{ width: `calc(${timeline ? 76 : 46}rem/16)` }} />
        </colgroup>
        <thead role="rowgroup">
          <tr role="row">
            <TableHead className={HEAD}>
              <span className="sr-only">絵</span>
            </TableHead>
            <TableHead className={HEAD}>番組</TableHead>
            <TableHead className={HEAD}>チャンネル</TableHead>
            <TableHead aria-sort="descending" className={cn(HEAD, 'text-ink')}>
              <span className="inline-flex items-center gap-1">
                {WHEN_LABELS.recorded}
                <ChevronDownIcon className="size-3" strokeWidth={2} />
              </span>
            </TableHead>
            <TableHead className={HEAD}>長さ</TableHead>
            <TableHead className={HEAD}>視聴</TableHead>
            <TableHead
              className={cn(
                HEAD,
                'hidden min-[1366px]:table-cell group-data-[beside]/columns:min-[1366px]:hidden',
              )}
            >
              状態
            </TableHead>
            <TableHead className={HEAD}>
              <span className="sr-only">操作</span>
            </TableHead>
          </tr>
        </thead>
        {bodyOf()}
      </table>
      <DeleteRecordingDialog
        recording={asked}
        onOpenChange={(open) => !open && setAsked(null)}
        onDelete={onDelete}
      />
    </div>
  )
}
