'use client'

import {
  type CSSProperties,
  memo,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { MOVED_BY_HAND, delayOf } from '@/lib/arrival'
import { halfWidthOf } from '@/lib/guide-cell'
import {
  COLUMN_MIN_REM,
  GUTTER_WIDTH,
  type GuideGroup as GuideGroupOf,
  type GuideOpensAt,
  gridMinWidthOf,
  groupIsDrawn,
  minutesBeforeMeasuringOf,
  nowLineTopOf,
  type OpeningSeam,
  openingSeamOf,
  openingScrollScriptOf,
  scrollTopFor,
} from '@/lib/guide'
import {
  DAY_MIN,
  type GuideDaysBeside,
  type GuideMover,
  dayAt,
  dayNumberOf,
  daysOver,
  dayUnderNow,
} from '@/lib/guide-days'
import { keptLeftOf, seenMinutesOf } from '@/lib/guide-scroll'
import { cn } from '@/lib/utils'
import { scrollBehaviorNow } from '@/lib/motion'
import type { Channel } from '@/repository/channels'
import type { GuideDay, Program } from '@/repository/programs'
import type { ReservationWrite } from '@/repository/reservations'
import { HOUR_REM, hourPxIn, remOfMinutes } from '@/lib/guide-metrics'
import { ChannelMark } from '@/components/vela/channel-mark'
import { InFull } from '@/components/vela/in-full'
import { useCameWithTheHtml } from '@/hooks/useCameWithTheHtml'
import { useDrawnRange } from '@/hooks/useDrawnRange'
import { useFilledSoon } from '@/hooks/useFilledSoon'
import { useGlyphsAhead } from '@/hooks/useGlyphsAhead'
import { useNewcomers } from '@/hooks/useNewcomers'
import { useOpensWithAShow } from '@/hooks/useOpensWithAShow'
import { usePaintedAfter } from '@/hooks/usePaintedAfter'
import { headingPxIn, useSeenMinutes } from '@/hooks/useSeenMinutes'
import { GuideDayNote } from '@/components/guide/guide-day-note'
import { GuideHours } from '@/components/guide/guide-hours'
import { GuideOpening } from '@/components/guide/guide-opening'
import { COLUMN_FLEX, GuideGroup } from '@/components/guide/guide-group'

const GUTTER_FLEX = `0 0 ${GUTTER_WIDTH}`

const NOW_LABEL_AFTER_OPENING_MS = 420

export type GridReserving = {
  onReserve: (programmeId: string) => Promise<ReservationWrite>
  onCancel: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
}

const NOW_LABEL_BELOW_MIN = 6

function leadOf(day: number): string {
  return remOfMinutes(day * DAY_MIN)
}

const GuideHeading = memo(function GuideHeading({
  channel: c,
  drawn,
  joined,
}: {
  channel: Channel
  drawn: boolean
  joined: boolean
}) {
  return (
    <div
      data-guide-heading
      style={{ flex: COLUMN_FLEX }}
      className={cn(joined && 'joins', 'h-11 min-w-0 px-0.5 pb-1')}
    >
      {drawn && (
        <div className="flex h-10 min-w-0 items-center gap-2 overflow-hidden rounded-md bg-surface pr-3 pl-2 text-ui font-semibold">
          <ChannelMark logo={c.logo} no={c.no} />
          <InFull says={halfWidthOf(c.name)}>
            <span className="min-w-0 flex-1 truncate">
              {halfWidthOf(c.name)}
            </span>
          </InFull>
          <span
            aria-hidden="true"
            data-no={c.no}
            className="ml-auto shrink-0 font-code text-sub font-medium text-ink-2 after:content-[attr(data-no)]"
          />
        </div>
      )}
    </div>
  )
})

export function GuideGrid({
  channels,
  groups,
  days,
  opensOn,
  opensAt,
  lookedAt,
  beside,
  windowStartHour,
  windowHours,
  nowMin,
  nowLabel,
  nowAsked = 0,
  selectedId,
  onSelect,
  glyphLoads,
  reserving,
  ref,
}: {
  channels: Channel[]
  groups: GuideGroupOf<Channel, Program>[]
  days: readonly GuideDay[]
  opensOn: string
  opensAt: GuideOpensAt
  lookedAt: RefObject<number | null>
  beside?: GuideDaysBeside
  windowStartHour: number
  windowHours: number
  nowMin?: number
  nowLabel?: string
  nowAsked?: number
  selectedId?: string
  onSelect: (program: Program) => void
  glyphLoads: ReadonlyArray<readonly [string, string]>
  reserving?: GridReserving
  ref?: Ref<GuideMover>
}) {
  const continuous = beside !== undefined
  const span = days.length * windowHours * 60
  const firstDay = days[0].date
  const cameWithTheHtml = useCameWithTheHtml()
  const filled = useFilledSoon()
  const shows = useOpensWithAShow()
  const painted = usePaintedAfter(filled)
  const [landed, setLanded] = useState(false)
  const [done, setDone] = useState(!shows)
  const [seam, setSeam] = useState<(OpeningSeam & { scrolled: number }) | null>(
    null,
  )
  const opening = shows && painted && seam !== null && (landed || !seam.line)
  const markLanded = useCallback(() => setLanded(true), [])
  const markDone = useCallback(() => setDone(true), [])
  const columnIds = channels.map((c) => c.id)
  const newcomers = useNewcomers(columnIds)
  const opensAtFirst = useRef({ ...opensAt, firstDay })
  const opened = useRef(false)
  const scroller = useRef<HTMLDivElement | null>(null)
  const openingDay = dayAt(opensAt.minute, days.length)
  const openingHours = minutesBeforeMeasuringOf(
    opensAt.centred ? opensAt.minute - openingDay * DAY_MIN : undefined,
    windowHours * 60,
  )
  const [openedOn] = useState(opensOn)
  const laidFor = continuous ? openedOn : firstDay
  const drawn = useDrawnRange(scroller, {
    columns: channels.length,
    windowMin: span,
    startsAt: continuous ? dayNumberOf(firstDay) * DAY_MIN : 0,
    around: continuous,
    opening: {
      from: openingDay * DAY_MIN + openingHours.from,
      to: openingDay * DAY_MIN + openingHours.to,
    },
    filled,
    settled: done,
    day: laidFor,
  })

  useSeenMinutes(scroller, {
    watching: continuous && filled,
    turn: beside?.turn ?? 0,
    origin: firstDay,
    onSeen: (seen) => beside?.onSeen(seen),
    onNear: (near) => beside?.onNear(near),
  })

  useGlyphsAhead(glyphLoads, filled)

  const openAtNow = useCallback(
    (node: HTMLDivElement | null) => {
      scroller.current = node

      if (!node || opened.current) {
        return
      }

      opened.current = true

      const putAway =
        node.querySelector<HTMLElement>('[data-guide-days]')?.offsetTop ?? 0

      const { firstDay: from, ...at } = opensAtFirst.current

      node.scrollTop =
        scrollTopFor(
          lookedAt.current === null
            ? at
            : {
                minute: lookedAt.current - dayNumberOf(from) * DAY_MIN,
                centred: true,
              },
          hourPxIn(node.ownerDocument),
          node.clientHeight - headingPxIn(node),
        ) + putAway
    },
    [lookedAt],
  )

  const backToNow = useEffectEvent(() => {
    const node = scroller.current

    if (node === null) {
      return
    }

    node.scrollTo({
      top: scrollTopFor(
        { minute: nowMin ?? 0, centred: true },
        hourPxIn(node.ownerDocument),
        node.clientHeight - headingPxIn(node),
      ),
      behavior: scrollBehaviorNow(),
    })
  })

  useImperativeHandle(
    ref,
    () => ({
      toDay: (date) => {
        const node = scroller.current

        if (node === null) {
          return
        }

        const hourPx = hourPxIn(node.ownerDocument)
        const middle = seenMinutesOf(
          {
            scrollTop: node.scrollTop,
            clientHeight: node.clientHeight,
            headingPx: headingPxIn(node),
          },
          hourPx,
        ).middle
        const wanted = dayNumberOf(date) - dayNumberOf(firstDay)

        node.scrollTop +=
          (wanted - dayAt(middle, days.length)) * windowHours * hourPx
      },
    }),
    [days.length, firstDay, windowHours],
  )

  const reopen = useEffectEvent((node: HTMLElement) => {
    node.scrollTop = scrollTopFor(
      opensAt,
      hourPxIn(node.ownerDocument),
      node.clientHeight - headingPxIn(node),
    )
  })
  const laid = useRef({ continuous, firstDay, cameWithTheHtml })

  useLayoutEffect(() => {
    const was = laid.current
    const node = scroller.current

    laid.current = { continuous, firstDay, cameWithTheHtml }

    if (node === null || was.cameWithTheHtml) {
      return
    }

    if (was.continuous !== continuous) {
      reopen(node)
    } else if (continuous) {
      node.scrollTop -=
        (dayNumberOf(firstDay) - dayNumberOf(was.firstDay)) *
        (DAY_MIN / 60) *
        hourPxIn(node.ownerDocument)
    }
  }, [continuous, firstDay, cameWithTheHtml])

  const lineUp = columnIds.join('\n')
  const linedUp = useRef(lineUp)

  useLayoutEffect(() => {
    const before = linedUp.current
    const node = scroller.current

    linedUp.current = lineUp

    if (node === null || !continuous || before === lineUp) {
      return
    }

    node.scrollLeft = keptLeftOf({
      before: before.split('\n'),
      after: lineUp.split('\n'),
      scrollLeft: node.scrollLeft,
      clientWidth: node.clientWidth,
      columnMinPx: (hourPxIn(node.ownerDocument) / HOUR_REM) * COLUMN_MIN_REM,
    })
  }, [continuous, lineUp])

  const nowAnswered = useRef(nowAsked)

  useEffect(() => {
    if (nowAnswered.current !== nowAsked) {
      nowAnswered.current = nowAsked
      backToNow()
    }
  }, [nowAsked])

  useLayoutEffect(() => {
    const node = scroller.current

    if (!shows || node === null) {
      return
    }

    const opens = openingSeamOf({
      nowMin,
      hourPx: hourPxIn(node.ownerDocument),
      scrollTop: node.scrollTop,
      headingPx: headingPxIn(node),
      viewPx: node.clientHeight,
    })

    setSeam({ ...opens, scrolled: node.scrollTop })
  }, [shows, nowMin])

  useEffect(() => {
    if (done) {
      return
    }

    for (const input of MOVED_BY_HAND) {
      window.addEventListener(input, markDone, { capture: true, passive: true })
    }

    return () => {
      for (const input of MOVED_BY_HAND) {
        window.removeEventListener(input, markDone, { capture: true })
      }
    }
  }, [done, markDone])

  const settling = {
    className: cn(!done && 'will-change-transform', opening && 'guide-settles'),
    originFrom: (above: number) =>
      seam === null
        ? undefined
        : { transformOrigin: `50% ${above + seam.top}px` },
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col [container-type:inline-size]">
      {!done && seam !== null && (
        <GuideOpening
          seam={seam.top}
          line={seam.line}
          open={opening}
          onLanded={markLanded}
          onDone={markDone}
        />
      )}
      <div
        ref={openAtNow}
        data-guide-scroll
        data-guide-measured={drawn.measured ? '' : undefined}
        className={cn(
          'min-h-0 flex-1 overflow-auto',
          continuous && settling.className,
        )}
        style={continuous ? settling.originFrom(0) : undefined}
      >
        <div
          key={laidFor}
          className={cn('bg-bg', !continuous && settling.className)}
          style={{
            minWidth: gridMinWidthOf(channels.length),
            ...(!continuous && settling.originFrom(seam?.scrolled ?? 0)),
          }}
        >
          <div className="sticky top-0 z-10 flex bg-bg">
            <div
              data-guide-gutter
              style={{ flex: GUTTER_FLEX }}
              className="sticky left-0 z-[1] bg-bg"
            />
            {groups.flatMap((group) => {
              const shown = groupIsDrawn(
                drawn.columns,
                group.first,
                group.columns.length,
              )
              const joined = group.columns.some((c) => newcomers.has(c.id))

              return group.columns.map((c) => (
                <GuideHeading
                  key={c.id}
                  channel={c}
                  drawn={shown}
                  joined={joined}
                />
              ))
            })}
          </div>

          <div
            className="relative h-(--guide-whole) sideways:h-(--guide-one-day) sideways:overflow-clip"
            style={
              {
                '--guide-whole': remOfMinutes(span),
                '--guide-one-day': remOfMinutes(windowHours * 60),
                '--guide-put-away': leadOf(continuous ? openingDay : 0),
              } as CSSProperties
            }
          >
            <div
              data-guide-days
              className="relative flex sideways:top-[calc(-1*var(--guide-put-away))]"
              style={{ height: remOfMinutes(span) }}
            >
              {cameWithTheHtml && (continuous || nowMin !== undefined) && (
                <script
                  dangerouslySetInnerHTML={{
                    __html: openingScrollScriptOf(
                      opensAt.minute,
                      HOUR_REM,
                      opensAt.centred,
                    ),
                  }}
                />
              )}
              <div
                data-guide-gutter
                style={{ flex: GUTTER_FLEX }}
                className="sticky left-0 z-[4] bg-bg"
              >
                <GuideHours
                  from={drawn.minutes.from}
                  to={drawn.minutes.to}
                  startHour={windowStartHour}
                  days={continuous ? days : undefined}
                  undated={dayUnderNow(nowMin)}
                />
              </div>

              {beside &&
                daysOver(drawn.minutes, days.length).map((nth) => (
                  <GuideDayNote
                    key={days[nth].date}
                    day={nth}
                    label={days[nth].label}
                    {...beside.standingOf(days[nth].date)}
                    onReadAgain={() => beside.onReadAgain(days[nth].date)}
                  />
                ))}

              {groups.map((group) => {
                const pieces =
                  filled &&
                  groupIsDrawn(drawn.columns, group.first, group.columns.length)
                    ? group.pieces
                    : undefined

                return (
                  <GuideGroup
                    key={group.columns[0].id}
                    columns={group.columns.length}
                    joined={group.columns.some((c) => newcomers.has(c.id))}
                    filled={filled}
                    pieces={pieces}
                    from={drawn.minutes.from}
                    to={drawn.minutes.to}
                    nowMin={nowMin}
                    selectedId={
                      pieces?.some((piece) => piece.program.id === selectedId)
                        ? selectedId
                        : undefined
                    }
                    onSelect={onSelect}
                    reserving={reserving}
                  />
                )
              })}

              {filled && nowMin !== undefined && (done || opening) && (
                <div
                  data-now-line
                  className="pointer-events-none absolute right-0 left-0 z-[5] h-0.5 text-rec"
                  style={{
                    ...delayOf(opening ? NOW_LABEL_AFTER_OPENING_MS : 0),
                    top: nowLineTopOf(nowMin, HOUR_REM, span / 60),
                  }}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 2"
                    preserveAspectRatio="none"
                    className="block h-0.5 w-full"
                  >
                    <line
                      x1="0"
                      y1="1"
                      x2="100"
                      y2="1"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  </svg>
                  <span
                    className={cn(
                      'guide-now-pop absolute left-0 bg-bg py-px pr-0.5 font-code text-micro font-bold text-rec-text',
                      nowMin < NOW_LABEL_BELOW_MIN
                        ? 'top-1'
                        : 'top-1/2 -translate-y-1/2',
                    )}
                  >
                    {nowLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rec"
                    style={{ left: GUTTER_WIDTH }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
