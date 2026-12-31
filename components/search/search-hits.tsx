'use client'

import Link from 'next/link'

import { cn } from '@/lib/utils'
import { SPAN_DASH } from '@/lib/format'
import type { SearchHit } from '@/repository/search'
import type { ReservationWrite } from '@/repository/reservations'
import type { RecordingStopped } from '@/repository/recordings'
import { GENRE_MARK_CLASS } from '@/lib/guide-metrics'
import { useOneTapReserve } from '@/components/guide/reserve-circle'
import { BookingPill } from '@/components/search/booking-pill'
import { foldedDays, marked, type HitDay } from '@/components/search/hit-parts'
import type { HitJudging } from '@/lib/rules'
import { HitVerdictSlot } from '@/components/search/hit-verdict-slot'
import { Unfold } from '@/components/vela/unfold'
import { programmeHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'

interface Reserving {
  onReserve?: (programmeId: string) => Promise<ReservationWrite>
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
}

function ReservePill({
  hit,
  onReserve,
  onCancel,
  onRestore,
  onStop,
}: Required<Pick<Reserving, 'onReserve' | 'onCancel'>> &
  Pick<Reserving, 'onRestore' | 'onStop'> & { hit: SearchHit }) {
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
    <>
      <BookingPill mark={mark} onPress={press} />
      {stopping}
    </>
  )
}

export const CONTINUED = '[&>li:first-child]:before:block'

const ROW =
  'group/hit relative grid min-h-[calc(66rem/16)] grid-cols-[calc(96rem/16)_calc(150rem/16)_minmax(0,1fr)_auto] items-center gap-x-5 rounded-md px-2.5 py-2 transition-[background-color] duration-[140ms] ease-toy hover:bg-surface max-[1000px]:grid-cols-[calc(76rem/16)_minmax(0,1fr)_auto]'

export function SearchHits({
  hits,
  words,
  onReserve,
  onCancel,
  onRestore,
  onStop,
  judging,
  unfolded,
}: Reserving & {
  hits: SearchHit[]
  words: readonly string[]
  judging?: HitJudging
  unfolded?: boolean
}) {
  const { first, rest } = foldedDays(hits, unfolded)
  const way = useWayBack()

  const daysOf = (part: readonly HitDay[], inRest: boolean) =>
    part.map(({ day, near, hits: onTheDay, continued }) => {
      return (
        <section
          key={day}
          aria-label={continued ? undefined : near ? `${near} ${day}` : day}
          className={cn('mt-4', !inRest && 'first:mt-0', continued && 'mt-0')}
        >
          {!continued && (
            <h3 className="mx-2.5 mt-2 mb-1.5 flex gap-1.5 text-[calc(13rem/16)] font-semibold text-ink">
              {near}
              <span
                className={cn('tabular-nums', near && 'font-medium text-ink-2')}
              >
                {day}
              </span>
            </h3>
          )}
          <ol className={cn(continued && CONTINUED)}>
            {onTheDay.map((hit) => (
              <li
                key={hit.id}
                data-programme={hit.id}
                className={cn(
                  ROW,
                  'before:absolute before:top-0 before:right-2.5 before:left-[calc(116rem/16)] before:h-px before:bg-hair first:before:hidden hover:before:opacity-0 [&:hover+li]:before:opacity-0 max-[1000px]:before:left-[calc(96rem/16)]',
                )}
              >
                <span className="leading-[calc(18*var(--px))] tabular-nums">
                  <b className="block text-title font-semibold text-ink">
                    {hit.startLabel}
                  </b>
                  <span className="text-sub text-ink-2">
                    {SPAN_DASH.trim()}{' '}
                    {hit.endUndecided ? '終了未定' : hit.endLabel}
                  </span>
                </span>
                <span className="text-[calc(13rem/16)] leading-[calc(18*var(--px))] [overflow-wrap:anywhere] text-ink-2 max-[1000px]:hidden">
                  {hit.channelName}
                </span>
                <span className="min-w-0">
                  <Link
                    href={programmeHrefAlong(way, hit.id)}
                    className="block text-[calc(14.5rem/16)] leading-5 font-semibold tracking-[-0.008em] text-ink no-underline outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:shadow-ring"
                  >
                    <i
                      aria-hidden="true"
                      title={hit.genreLabel}
                      className={cn(
                        'guide-cell-genre-dot mr-2',
                        GENRE_MARK_CLASS[hit.genre],
                      )}
                    />
                    {marked(hit.title, words)}
                  </Link>
                  <span
                    data-as-written
                    className="mt-0.5 line-clamp-1 text-sub text-ink-2"
                  >
                    <span className="hidden max-[1000px]:inline">
                      {hit.channelName}
                      {(hit.description ?? '') !== '' && '　'}
                    </span>
                    <span className="sr-only">{hit.genreLabel} </span>
                    {hit.description && marked(hit.description, words)}
                  </span>
                </span>
                <span className="flex items-center justify-end gap-3">
                  <HitVerdictSlot
                    judging={judging}
                    hit={hit}
                    className="inline-block min-w-[5em] text-right"
                  />
                  {onReserve && onCancel && !(hit.booked && !hit.booking) ? (
                    <ReservePill
                      hit={hit}
                      onReserve={onReserve}
                      onCancel={onCancel}
                      onRestore={onRestore}
                      onStop={onStop}
                    />
                  ) : (
                    hit.booked && <BookingPill mark="booked" />
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )
    })

  return (
    <div data-slot="search-hits" className="max-w-[calc(1180rem/16)]">
      {daysOf(first, false)}
      {rest.length > 0 && (
        <Unfold open className="-my-1" bodyClassName="py-1">
          {daysOf(rest, true)}
        </Unfold>
      )}
    </div>
  )
}
