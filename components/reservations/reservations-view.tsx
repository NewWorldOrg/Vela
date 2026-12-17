'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import type { Route } from 'next'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { addressWith } from '@/lib/path'
import type { Recording } from '@/repository/recordings'
import type { Reservation, ReservationsResult } from '@/repository/reservations'
import type { TunerRow } from '@/repository/tuners'
import { dayHeadingOf } from '@/lib/library-days'
import { whatIsLost } from '@/lib/conflict-line'
import type { WaitingNotices } from '@/lib/notifications'
import {
  endingLineOf,
  insteadLineOf,
  narrowedTimeline,
  problemTallyOf,
  reservationsOf,
  runsByDay,
  timelineOf,
  type ReservationProblem,
  type Timeline,
  type TimelineRow,
} from '@/lib/reservation-timeline'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/vela/empty-state'
import { iconButtonVariants } from '@/components/vela/icon-button'
import { SegmentedControl } from '@/components/vela/segmented-control'
import { waitsWhile } from '@/components/vela/waiting-rows'
import type { ReservationActions } from '@/components/reservations/reservation-row'
import { ReservationRow } from '@/components/reservations/reservation-row'
import { RelayRow } from '@/components/reservations/relay-row'
import { NotifyOnlyRow } from '@/components/notifications/notify-only-row'
import type { ReservationBulkActions } from '@/components/reservations/reservation-selection'
import { ReservationSelection } from '@/components/reservations/reservation-selection'
import { ConflictPanel } from '@/components/reservations/conflict-panel'
import { NextRecording } from '@/components/reservations/next-recording'
import { NowLine } from '@/components/reservations/now-line'
import { ProblemChips } from '@/components/reservations/problem-chips'
import { RecordingResultRow } from '@/components/reservations/recording-result-row'
import { ScreenMain } from '@/components/vela/screen-main'
import { PhoneBarTools } from '@/components/vela/phone-bar-tools'
import { unfoldShows, useUnfolding } from '@/components/vela/unfold'
import { OnAnUprightPhone } from '@/components/vela/on-an-upright-phone'
import { PhoneReservationRows } from '@/components/reservations/phone-reservation-rows'
import { ReservationBeside } from '@/components/reservations/reservation-beside'
import { SidewaysPanes } from '@/components/vela/sideways-panes'
import { usePhoneOnItsSide } from '@/hooks/usePhone'
import { cn } from '@/lib/utils'
import { wayBackFrom } from '@/lib/way-back'
import { AlongTheWay } from '@/components/vela/way-back'

const SHOW_PARAM = 'show'

const UNSETTLED = 'unsettled'

const EVERY = 'all'

const SHOW_OPTIONS = [
  { value: UNSETTLED, label: '未完了' },
  { value: EVERY, label: 'すべて' },
]

function lossOf(reservation: Reservation): string | undefined {
  const kept = (reservation.conflict?.entries ?? []).flatMap((entry) =>
    entry.span ? [entry.span] : [],
  )

  return reservation.span && kept.length > 0
    ? whatIsLost(kept, reservation.span)
    : undefined
}

function unitsOf(timeline: Timeline): number {
  return [...timeline.ahead, ...timeline.behind].filter(
    (row) => row.kind !== 'watch',
  ).length
}

function picksOf(timeline: Timeline): Reservation[] {
  return [...timeline.ahead, ...timeline.behind].flatMap((row) =>
    row.kind === 'line' ? reservationsOf(row) : [],
  )
}

function offsetWithin(list: HTMLElement, element: HTMLElement): number {
  let at = 0
  let step: HTMLElement | null = element

  while (step && step !== list) {
    at += step.offsetTop
    step = step.offsetParent as HTMLElement | null
  }

  return at
}

function scrollToNow(list: HTMLElement | null, line: HTMLElement | null): void {
  if (!list || !line) {
    return
  }

  const furthest = list.scrollHeight - list.clientHeight
  const lineAt = offsetWithin(list, line)

  if (lineAt <= furthest) {
    list.scrollTop = lineAt

    return
  }

  const headings = [...list.querySelectorAll('h2')]
    .map(
      (heading) =>
        offsetWithin(list, heading) -
        parseFloat(getComputedStyle(heading).marginTop),
    )
    .filter((at) => at <= furthest)

  list.scrollTop = Math.max(0, ...headings)
}

export function ReservationsView({
  result,
  recordings = [],
  actions,
  bulk,
  tuners,
  notices,
}: {
  result: ReservationsResult
  recordings?: Recording[]
  actions: ReservationActions
  bulk: ReservationBulkActions
  tuners?: TunerRow[]
  notices?: WaitingNotices
}) {
  const { items, total, filter } = result
  const whole = timelineOf(items, recordings, notices?.watches ?? [])
  const tally = problemTallyOf(whole)
  const [chosenProblem, setProblem] = useState<ReservationProblem>()
  const problem = tally.some((one) => one.problem === chosenProblem)
    ? chosenProblem
    : undefined
  const listed = narrowedTimeline(whole, problem)
  const told = problem ? undefined : notices
  const anything = whole.ahead.length + whole.behind.length > 0
  const unfolded = useUnfolding()
  const firstConflict = items.find((one) => one.standing === 'conflict')?.id
  const [relaysOpen, setRelaysOpen] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        [...whole.ahead, ...whole.behind].flatMap((row) =>
          row.kind === 'line' &&
          row.line.kind === 'relay' &&
          row.line.segments.some((one) => one.id === firstConflict)
            ? [row.line.key]
            : [],
        ),
      ),
  )
  const toggleRelay = useCallback(
    (key: string) =>
      setRelaysOpen((prev) => {
        const next = new Set(prev)

        if (!next.delete(key)) {
          next.add(key)
        }

        return next
      }),
    [],
  )
  const [picking, setPicking] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const sideways = usePhoneOnItsSide()
  const [besideId, setBesideId] = useState<string>()
  const pick = useCallback(
    (ids: readonly string[], taken: boolean) =>
      setPicked((prev) => {
        const next = new Set(prev)

        for (const id of ids) {
          if (taken) {
            next.add(id)
          } else {
            next.delete(id)
          }
        }

        return next
      }),
    [],
  )
  const picks = picksOf(listed)
  const pickable = new Set(picks.map((one) => one.id))
  const chosen = items.filter(
    (one) => picked.has(one.id) && pickable.has(one.id),
  )
  const pressed = items.find((one) => one.id === besideId)
  const conflicts = items.filter(
    (one) => one.standing === 'conflict' && one.conflict,
  )
  const clear = useCallback(() => setPicked(new Set()), [])
  const router = useRouter()
  const [waiting, startWaiting] = useTransition()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const go = useCallback(
    (patch: Record<string, string | undefined>) => {
      setPicked(new Set())
      startWaiting(() =>
        router.replace(
          addressWith(pathname, searchParams.toString(), patch) as Route,
          { scroll: false },
        ),
      )
    },
    [router, pathname, searchParams],
  )
  const onShowChange = useCallback(
    (next: string) => {
      go({ [SHOW_PARAM]: next === EVERY ? EVERY : undefined })
    },
    [go],
  )
  const onProblemPick = useCallback((next: ReservationProblem | undefined) => {
    setPicked(new Set())
    setProblem(next)
  }, [])
  const onClearFilters = useCallback(() => {
    setProblem(undefined)
    go({ [SHOW_PARAM]: EVERY })
  }, [go])
  const now = new Date()
  const everyUnit = unitsOf(whole) + Math.max(0, total - items.length)
  const shownUnits = unitsOf(listed)
  const narrowed = shownUnits !== everyUnit
  const listRef = useRef<HTMLDivElement>(null)
  const nowRef = useRef<HTMLDivElement>(null)
  const phoneListRef = useRef<HTMLDivElement>(null)
  const phoneNowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollToNow(listRef.current, nowRef.current)
    scrollToNow(phoneListRef.current, phoneNowRef.current)
  }, [problem, filter.show])
  const wait = waitsWhile(waiting)
  const hasSide =
    conflicts.length > 0 ||
    items.some((one) => one.standing === 'scheduled' && one.span)

  const rowOf = (
    reservation: Reservation,
    nth: number,
    segment?: { nth: number; of: number },
  ) => (
    <ReservationRow
      key={reservation.id}
      nth={nth}
      segment={segment}
      reservation={reservation}
      actions={actions}
      open={unfolded.open === reservation.id}
      shown={unfoldShows(unfolded, reservation.id)}
      onToggle={() => unfolded.toggle(reservation.id)}
      picking={picking}
      selected={picked.has(reservation.id)}
      onSelect={(taken) => pick([reservation.id], taken)}
      loses={
        reservation.standing === 'conflict' ? lossOf(reservation) : undefined
      }
      said={endingLineOf(reservation)}
      instead={insteadLineOf(reservation, items)}
    />
  )

  const countSaying = narrowed ? (
    <>
      <span className="font-code">{shownUnits}</span> /{' '}
      <span className="font-code">{everyUnit}</span> 件
    </>
  ) : (
    <>
      <span className="font-code">{everyUnit}</span> 件
    </>
  )

  const filters = (
    <div
      data-slot="reservation-filters"
      className="flex flex-wrap items-center gap-x-2.5 gap-y-2 phone:-mx-3.5 phone:flex-nowrap phone:overflow-x-auto phone:px-3.5 phone:py-1.5 phone:[scrollbar-width:none] phone:*:shrink-0"
    >
      <SegmentedControl
        label="表示"
        size="band"
        options={SHOW_OPTIONS}
        value={filter.show === EVERY ? EVERY : UNSETTLED}
        onValueChange={onShowChange}
      />
      <ProblemChips tally={tally} value={problem} onChange={onProblemPick} />
      {picks.length > 0 && (
        <button
          type="button"
          aria-pressed={picking}
          onClick={() => {
            setPicking(!picking)
            setPicked(new Set())
          }}
          className={cn(
            iconButtonVariants(),
            'ml-auto h-8 w-auto px-4 text-ui font-semibold text-ink phone:hidden',
            picking && 'bg-accent-tint text-acc-text hover:bg-accent-tint',
          )}
        >
          選ぶ
        </button>
      )}
    </div>
  )

  const entryOf = (row: TimelineRow, nth: number) => {
    if (row.kind === 'watch') {
      return (
        told && (
          <NotifyOnlyRow
            key={row.watch.id}
            watch={row.watch}
            nth={nth}
            picking={picking}
            onCancel={told.onCancel}
          />
        )
      )
    }

    if (row.kind === 'recording') {
      return (
        <RecordingResultRow
          key={row.recording.id}
          recording={row.recording}
          reservation={row.reservation}
          nth={nth}
          picking={picking}
        />
      )
    }

    const line = row.line

    if (line.kind === 'one') {
      return rowOf(line.reservation, nth)
    }

    const relayOpen = relaysOpen.has(line.key)

    return [
      <RelayRow
        key={line.key}
        segments={line.segments}
        nth={nth}
        open={relayOpen}
        onToggle={() => toggleRelay(line.key)}
        picking={picking}
        chosen={line.segments.filter((one) => picked.has(one.id)).length}
        onSelect={(taken) =>
          pick(
            line.segments.map((one) => one.id),
            taken,
          )
        }
      />,
      ...(relayOpen
        ? line.segments.map((one, at) =>
            rowOf(one, at, {
              nth: one.relay?.nth ?? at + 1,
              of: one.relay?.of ?? line.segments.length,
            }),
          )
        : []),
    ]
  }

  const daysOf = (side: string, rows: readonly TimelineRow[]) =>
    runsByDay(rows).map(({ day, rows: theirs }, at) => {
      const heading = day ? dayHeadingOf(day, now) : undefined

      return (
        <section key={`${side}-${day}-${at}`}>
          {heading && (
            <h2 className="mt-5 mb-1.5 ml-2.5 flex items-baseline gap-1.5 text-ui font-semibold text-ink">
              {heading.near ?? (
                <span className="font-code">{heading.date}</span>
              )}
              {heading.near && (
                <span className="font-code font-medium text-ink-2">
                  {heading.date}
                </span>
              )}
            </h2>
          )}
          <ul>{theirs.map(entryOf)}</ul>
        </section>
      )
    })

  const empty = (
    <EmptyState
      title={total === 0 ? '予約がありません' : '未完了の予約がありません'}
      titleLevel={2}
      className="mt-10 max-w-[calc(560rem/16)]"
      action={
        total === 0 ? undefined : (
          <Button variant="tone" size="sm" onClick={onClearFilters}>
            条件を解除
          </Button>
        )
      }
    />
  )

  const side = (
    <>
      {conflicts.map((one) => (
        <ConflictPanel
          key={one.id}
          reservation={one}
          onRaise={actions.onRaise}
        />
      ))}
      <NextRecording reservations={items} tuners={tuners} />
    </>
  )

  return (
    <AlongTheWay
      way={wayBackFrom('reservations', {
        [SHOW_PARAM]: filter.show === EVERY ? EVERY : undefined,
      })}
    >
      <ScreenMain
        scroll="within"
        className="flex flex-col px-3.5 pt-3.5 phone:pt-1 min-[701px]:px-6 min-[1366px]:px-10"
      >
        <PhoneBarTools>
          <span
            data-slot="reservations-count"
            className="text-sub whitespace-nowrap text-ink-2"
          >
            {countSaying}
          </span>
        </PhoneBarTools>
        <div
          data-slot="reservations-head"
          className="flex flex-wrap items-center gap-x-4 gap-y-3 phone:pb-1.5"
        >
          <h1 className="text-display font-bold tracking-[-0.03em] text-ink phone:sr-only">
            録画
          </h1>
          <span className="mt-2.5 mr-1.5 text-sub whitespace-nowrap text-ink-2 phone:hidden">
            {countSaying}
          </span>
        </div>

        <div className="hidden phone:block">{filters}</div>

        {anything && sideways && (
          <SidewaysPanes
            detailLabel="予約の詳細"
            list={
              <PhoneReservationRows
                timeline={listed}
                reservations={items}
                notices={told}
                now={now}
                actions={actions}
                chosenId={besideId}
                onChoose={(one) => setBesideId(one.id)}
                className="mx-0 [&>section:first-child>h2]:pt-3"
              />
            }
            detail={
              pressed ? (
                <ReservationBeside
                  reservation={pressed}
                  actions={actions}
                  instead={insteadLineOf(pressed, items)}
                  onDone={() => setBesideId(undefined)}
                />
              ) : conflicts.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {conflicts.map((one) => (
                    <ConflictPanel
                      key={one.id}
                      on="phone"
                      reservation={one}
                      onRaise={actions.onRaise}
                    />
                  ))}
                </div>
              ) : (
                items[0] && (
                  <ReservationBeside
                    reservation={items[0]}
                    actions={actions}
                    onDone={() => setBesideId(undefined)}
                  />
                )
              )
            }
          />
        )}
        {anything && (
          <OnAnUprightPhone>
            <div
              ref={phoneListRef}
              data-slot="phone-reservations"
              className="relative -mx-3.5 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3.5 pt-1 pb-6"
            >
              {conflicts.map((one) => (
                <ConflictPanel
                  key={one.id}
                  on="phone"
                  reservation={one}
                  onRaise={actions.onRaise}
                />
              ))}
              <PhoneReservationRows
                timeline={listed}
                reservations={items}
                notices={told}
                now={now}
                actions={actions}
                nowRef={phoneNowRef}
              />
            </div>
          </OnAnUprightPhone>
        )}
        {!anything && <div className="hidden phone:block">{empty}</div>}

        <div
          data-slot="reservations-columns"
          className={cn(
            'mt-4 grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-6 phone:hidden',
            hasSide &&
              'min-[1000px]:grid-cols-[minmax(0,1fr)_calc(360rem/16)] min-[1366px]:grid-cols-[minmax(0,1fr)_calc(420rem/16)] min-[1366px]:gap-9 max-[999px]:grid-rows-none',
          )}
        >
          <div className="flex min-h-0 flex-col max-[999px]:order-2">
            {filters}
            {picking && picks.length > 0 && (
              <div className="mt-3 flex items-center gap-3 px-2.5">
                <Checkbox
                  checked={
                    chosen.length === 0
                      ? false
                      : chosen.length === picks.length
                        ? true
                        : 'indeterminate'
                  }
                  onCheckedChange={(next) =>
                    setPicked(
                      next === true
                        ? new Set(picks.map((one) => one.id))
                        : new Set(),
                    )
                  }
                  aria-label="表示中の予約をすべて選ぶ"
                />
                <span aria-hidden="true" className="text-sub text-ink-2">
                  すべて選ぶ
                </span>
              </div>
            )}
            {chosen.length > 0 && (
              <ReservationSelection
                chosen={chosen}
                onClear={clear}
                actions={bulk}
                className="mt-3 mb-0"
              />
            )}
            {!anything ? (
              empty
            ) : (
              <div
                ref={listRef}
                data-slot="reservation-list"
                aria-busy={waiting || undefined}
                inert={wait.inert}
                className={cn(
                  'relative min-h-0 flex-initial overflow-y-auto pb-6',
                  wait.className,
                )}
              >
                {daysOf('ahead', listed.ahead)}
                <NowLine ref={nowRef} now={now} className="px-2.5" />
                {daysOf('behind', listed.behind)}
              </div>
            )}
          </div>
          {hasSide && (
            <aside
              aria-label="競合と次の録画"
              className="flex min-h-0 flex-col gap-4 overflow-y-auto pb-6 max-[999px]:order-1 max-[999px]:pb-0"
            >
              {side}
            </aside>
          )}
        </div>
      </ScreenMain>
    </AlongTheWay>
  )
}
