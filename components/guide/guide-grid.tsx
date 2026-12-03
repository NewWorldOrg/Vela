'use client'

import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { MOVED_BY_HAND, delayOf } from '@/lib/arrival'
import { halfWidthOf } from '@/lib/guide-cell'
import {
  GUTTER_WIDTH,
  type GuideGroup as GuideGroupOf,
  gridMinWidthOf,
  groupIsDrawn,
  nowLineTopOf,
  type OpeningSeam,
  openingSeamOf,
  openingScrollScriptOf,
  openingScrollTopOf,
} from '@/lib/guide'
import { cn } from '@/lib/utils'
import { scrollBehaviorNow } from '@/lib/motion'
import type { Channel } from '@/repository/channels'
import type { Program } from '@/repository/programs'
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
  dayKey,
  windowStartHour,
  windowHours,
  nowMin,
  nowLabel,
  nowAsked = 0,
  selectedId,
  onSelect,
  glyphLoads,
  reserving,
}: {
  channels: Channel[]
  groups: GuideGroupOf<Channel, Program>[]
  dayKey: string
  windowStartHour: number
  windowHours: number
  nowMin?: number
  nowLabel?: string
  nowAsked?: number
  selectedId?: string
  onSelect: (program: Program) => void
  glyphLoads: ReadonlyArray<readonly [string, string]>
  reserving?: GridReserving
}) {
  const hours = Array.from(
    { length: windowHours },
    (_, i) => windowStartHour + i,
  )
  const cameWithTheHtml = useCameWithTheHtml()
  const filled = useFilledSoon()
  const shows = useOpensWithAShow()
  const painted = usePaintedAfter(filled)
  const [landed, setLanded] = useState(false)
  const [done, setDone] = useState(!shows)
  const [seam, setSeam] = useState<(OpeningSeam & { origin: number }) | null>(
    null,
  )
  const opening = shows && painted && seam !== null && (landed || !seam.line)
  const markLanded = useCallback(() => setLanded(true), [])
  const markDone = useCallback(() => setDone(true), [])
  const newcomers = useNewcomers(channels.map((c) => c.id))
  const nowAtOpening = useRef(nowMin)
  const opened = useRef(false)
  const scroller = useRef<HTMLDivElement | null>(null)
  const drawn = useDrawnRange(scroller, {
    columns: channels.length,
    windowMin: windowHours * 60,
    filled,
    settled: done,
    day: dayKey,
    nowMin,
  })

  useGlyphsAhead(glyphLoads, filled)

  const openAtNow = useCallback((node: HTMLDivElement | null) => {
    scroller.current = node

    if (!node || opened.current) {
      return
    }

    opened.current = true

    const heading =
      node.querySelector<HTMLElement>('[data-guide-heading]')?.parentElement
        ?.offsetHeight ?? 0

    node.scrollTop = openingScrollTopOf(
      nowAtOpening.current,
      hourPxIn(node.ownerDocument),
      node.clientHeight - heading,
    )
  }, [])

  const backToNow = useEffectEvent(() => {
    const node = scroller.current

    if (node === null) {
      return
    }

    const heading =
      node.querySelector<HTMLElement>('[data-guide-heading]')?.parentElement
        ?.offsetHeight ?? 0

    node.scrollTo({
      top: openingScrollTopOf(
        nowMin,
        hourPxIn(node.ownerDocument),
        node.clientHeight - heading,
      ),
      behavior: scrollBehaviorNow(),
    })
  })

  useEffect(() => {
    if (nowAsked > 0) {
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
      headingPx:
        node.querySelector<HTMLElement>('[data-guide-heading]')?.parentElement
          ?.offsetHeight ?? 0,
      viewPx: node.clientHeight,
    })

    setSeam({ ...opens, origin: node.scrollTop + opens.top })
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

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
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
        data-guide-measured={
          drawn.minutes.from === 0 && drawn.minutes.to === windowHours * 60
            ? ''
            : undefined
        }
        className="min-h-0 flex-1 overflow-auto"
      >
        <div
          key={dayKey}
          className={cn(
            'bg-bg',
            !done && 'will-change-transform',
            opening && 'guide-settles',
          )}
          style={{
            minWidth: gridMinWidthOf(channels.length),
            ...(seam !== null && {
              transformOrigin: `50% ${seam.origin}px`,
            }),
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
            className="relative flex"
            style={{ height: remOfMinutes(windowHours * 60) }}
          >
            {cameWithTheHtml && nowMin !== undefined && (
              <script
                dangerouslySetInnerHTML={{
                  __html: openingScrollScriptOf(nowMin, HOUR_REM),
                }}
              />
            )}
            <div
              data-guide-gutter
              style={{ flex: GUTTER_FLEX }}
              className="sticky left-0 z-[4] bg-bg"
            >
              {hours.map((h) => (
                <div
                  key={h}
                  className="flex items-start justify-start pt-1 pl-1 font-code text-title font-bold text-ink-2"
                  style={{ height: remOfMinutes(60) }}
                >
                  {h % 24}
                  <span className="sr-only">時</span>
                </div>
              ))}
            </div>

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

            {filled &&
              nowMin !== undefined &&
              (done || opening) &&
              (() => {
                return (
                  <div
                    data-now-line
                    className="pointer-events-none absolute right-0 left-0 z-[5] h-0.5 text-rec"
                    style={{
                      ...delayOf(opening ? NOW_LABEL_AFTER_OPENING_MS : 0),
                      top: nowLineTopOf(nowMin, HOUR_REM, windowHours),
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
                )
              })()}
          </div>
        </div>
      </div>
    </div>
  )
}
