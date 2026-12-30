'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { CONTINUED } from '@/components/search/search-hits'
import { Unfold } from '@/components/vela/unfold'
import { GENRE_MARK_CLASS } from '@/lib/guide-metrics'
import type { SearchHit } from '@/repository/search'
import type { ReservationWrite } from '@/repository/reservations'
import type { RecordingStopped } from '@/repository/recordings'
import { ChannelMark } from '@/components/vela/channel-mark'
import { useOneTapReserve } from '@/components/guide/reserve-circle'
import { BookingPill } from '@/components/search/booking-pill'
import { pressable } from '@/lib/tactile'
import { foldedDays, marked, type HitDay } from '@/components/search/hit-parts'
import type { HitJudging } from '@/lib/rules'
import { HitVerdictSlot } from '@/components/search/hit-verdict-slot'
import { programmeHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'

function PhoneReservePill({
  hit,
  onReserve,
  onCancel,
  onRestore,
  onStop,
}: {
  hit: SearchHit
  onReserve: (programmeId: string) => Promise<ReservationWrite>
  onCancel: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
}) {
  const { mark, press, stopping } = useOneTapReserve({
    programmeId: hit.id,
    title: hit.title,
    booking: hit.booking,
    onReserve,
    onCancel,
    onRestore,
    onStop,
  })

  return (
    <span className="flex shrink-0 items-center pr-2">
      <BookingPill
        mark={mark}
        onPress={press}
        stays
        className={mark === 'none' ? 'bg-surface-2' : undefined}
      />
      {stopping}
    </span>
  )
}

export function PhoneSearchHits({
  hits,
  words,
  saving,
  judging,
  onReserve,
  onCancel,
  onRestore,
  onStop,
  chosenId,
  onChoose,
  className,
  unfolded,
}: {
  unfolded?: boolean
  chosenId?: string
  onChoose?: (hit: SearchHit) => void
  className?: string
  hits: SearchHit[]
  words: readonly string[]
  saving?: ReactNode
  judging?: HitJudging
  onReserve?: (programmeId: string) => Promise<ReservationWrite>
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
}) {
  const { first, rest } = foldedDays(hits, unfolded)

  const daysOf = (part: readonly HitDay[], joinsBelow: boolean) =>
    part.map(({ day, near, hits: onTheDay, continued }, at) => {
      return (
        <section
          key={day}
          aria-label={continued ? undefined : near ? `${near} ${day}` : day}
        >
          {!continued && (
            <h3 className="flex gap-1.5 px-4 pt-3.5 pb-1.5 text-[calc(13rem/16)] font-semibold text-ink">
              {near}
              <span
                className={cn('tabular-nums', near && 'font-medium text-ink-2')}
              >
                {day}
              </span>
            </h3>
          )}
          <ol
            className={cn(
              'mx-3.5 overflow-hidden rounded-lg bg-surface',
              continued && cn('rounded-t-none', CONTINUED),
              joinsBelow && at === part.length - 1 && 'rounded-b-none',
            )}
          >
            {onTheDay.map((hit) => (
              <li
                key={hit.id}
                data-programme={hit.id}
                data-keep={hit.id}
                data-chosen={hit.id === chosenId ? '' : undefined}
                className={cn(
                  'relative flex items-stretch pr-1 before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-hair first:before:hidden',
                  hit.id === chosenId &&
                    'z-[1] rounded-lg outline-2 -outline-offset-2 outline-accent',
                )}
              >
                <RowPress hit={hit} onChoose={onChoose}>
                  <span className="flex w-[calc(46rem/16)] shrink-0 flex-col leading-snug tabular-nums">
                    <span className="text-ui font-semibold">
                      {hit.startLabel}
                    </span>
                    <span className="text-cap text-ink-2">
                      {hit.endUndecided ? '未定' : hit.endLabel}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body leading-snug font-semibold">
                      {marked(hit.title, words)}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 text-note text-ink-2">
                      <ChannelMark
                        logo={hit.channelLogo}
                        no={hit.channelNo}
                        className="shrink-0"
                      />
                      <span className="truncate">{hit.channelName}</span>
                    </span>
                    <HitVerdictSlot
                      judging={judging}
                      hit={hit}
                      className="mt-1 block text-note"
                    />
                    {hit.description && (
                      <span
                        data-as-written
                        className="mt-0.5 line-clamp-2 text-note text-ink-2"
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'guide-cell-genre-dot mr-1.5',
                            GENRE_MARK_CLASS[hit.genre],
                          )}
                        />
                        {marked(hit.description, words)}
                      </span>
                    )}
                  </span>
                </RowPress>
                {onReserve && onCancel && !(hit.booked && !hit.booking) ? (
                  <PhoneReservePill
                    hit={hit}
                    onReserve={onReserve}
                    onCancel={onCancel}
                    onRestore={onRestore}
                    onStop={onStop}
                  />
                ) : (
                  hit.booked && (
                    <span className="flex shrink-0 items-center pr-2">
                      <BookingPill mark="booked" />
                    </span>
                  )
                )}
              </li>
            ))}
          </ol>
        </section>
      )
    })

  return (
    <div data-slot="phone-search-hits" className={cn('-mx-3.5', className)}>
      {saving && (
        <div className="flex items-center gap-2 px-4 pt-1 pb-2">{saving}</div>
      )}
      {daysOf(first, rest.length > 0)}
      {rest.length > 0 && (
        <Unfold open className="-my-1" bodyClassName="py-1">
          {daysOf(rest, false)}
        </Unfold>
      )}
    </div>
  )
}

const ROW_PRESS =
  'flex min-h-16 min-w-0 flex-1 items-start gap-3 py-3 pr-1.5 pl-4 text-left text-ink no-underline outline-none focus-visible:shadow-ring'

function RowPress({
  hit,
  onChoose,
  children,
}: {
  hit: SearchHit
  onChoose?: (hit: SearchHit) => void
  children: ReactNode
}) {
  const way = useWayBack()

  if (onChoose) {
    return (
      <button
        type="button"
        onClick={() => onChoose(hit)}
        className={cn(ROW_PRESS, pressable)}
      >
        {children}
      </button>
    )
  }

  return (
    <Link href={programmeHrefAlong(way, hit.id)} className={ROW_PRESS}>
      {children}
    </Link>
  )
}
