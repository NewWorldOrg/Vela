'use client'

import { useRef, useState } from 'react'

import { cn } from '@/lib/utils'
import type { LogLine, LogReading } from '@/lib/logs'
import { Button } from '@/components/ui/button'
import { ChevronUpIcon } from '@/components/vela/icons'
import { Spinner } from '@/components/vela/spinner'
import { WAITING_LABEL } from '@/components/vela/waiting-rows'
import { useSeenIn } from '@/hooks/useSeenIn'
import { LOG_ROW_AREAS, LogRow } from '@/components/logs/log-row'

const IDLE: LogReading = { state: 'idle' }

const AHEAD = '0px 0px 120px 0px'

const UNDER_THE_SETTINGS_HEADING =
  'max-h-[calc(100dvh-var(--top-bar)-var(--tab-bar)-var(--safe-bottom)-114rem/16)]'

export function LogList({
  lines,
  more = false,
  reading = IDLE,
  waiting = 0,
  onReadMore,
  onShowWaiting,
  onTopChange,
}: {
  lines: LogLine[]
  more?: boolean
  reading?: LogReading
  waiting?: number
  onReadMore?: () => void
  onShowWaiting?: () => void
  onTopChange?: (atTop: boolean) => void
}) {
  const frame = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set())

  useSeenIn(frame, top, true, (seen) => onTopChange?.(seen))
  useSeenIn(
    frame,
    end,
    more && reading.state === 'idle',
    (seen) => seen && onReadMore?.(),
    AHEAD,
  )

  const toggle = (id: number) =>
    setOpened((was) => {
      const next = new Set(was)

      if (!next.delete(id)) {
        next.add(id)
      }

      return next
    })

  const showWaiting = () => {
    frame.current?.scrollTo({ top: 0 })
    frame.current?.focus({ preventScroll: true })
    onShowWaiting?.()
  }

  return (
    <>
      <div
        ref={frame}
        data-slot="log-frame"
        role="region"
        aria-label="ログ"
        tabIndex={0}
        className={cn(
          UNDER_THE_SETTINGS_HEADING,
          'mt-1 overflow-y-auto overscroll-contain outline-none [scrollbar-gutter:stable] focus-visible:shadow-ring upright:rounded-lg upright:bg-surface',
        )}
      >
        <div ref={top} data-slot="log-top" className="h-px" />
        <div className="sticky top-0 z-10 -mt-px">
          <div
            aria-hidden="true"
            className={cn(
              LOG_ROW_AREAS,
              'h-[calc(34rem/16)] items-center bg-bg text-note font-semibold text-ink-2 upright:hidden',
            )}
          >
            <span className="[grid-area:tm]">時刻</span>
            <span className="[grid-area:lv]">レベル</span>
            <span className="[grid-area:sv]">サービス</span>
            <span className="[grid-area:body]">本文</span>
          </div>
          {waiting > 0 && (
            <div
              className={cn(
                'absolute inset-x-0 top-full bg-bg upright:bg-surface',
                "after:absolute after:right-4 after:bottom-0 after:left-4 after:h-px after:bg-hair after:content-[''] upright:after:right-0 upright:after:left-3.5",
              )}
            >
              <button
                type="button"
                onClick={showWaiting}
                className="flex w-full cursor-pointer items-center gap-1.5 rounded-md px-4 py-3 text-left text-ui font-medium text-acc-text outline-none transition-[background-color] duration-[140ms] ease-toy focus-visible:shadow-ring mouse:hover:bg-surface upright:rounded-none upright:px-3.5 [&_svg]:size-4"
              >
                <ChevronUpIcon />
                <span>
                  新しい行 <span className="tabular-nums">{waiting}</span> 件
                </span>
              </button>
            </div>
          )}
        </div>
        <ul aria-label="ログの行" aria-busy={reading.state === 'reading'}>
          {lines.map((line) => (
            <LogRow
              key={line.id}
              line={line}
              open={opened.has(line.id)}
              onToggle={() => toggle(line.id)}
            />
          ))}
        </ul>
        {more && <div ref={end} data-slot="log-end" className="h-px" />}
        {reading.state === 'reading' && (
          <p className="flex min-h-[calc(46rem/16)] items-center justify-center gap-2 text-note text-ink-2">
            <Spinner size="control" />
            {WAITING_LABEL}
          </p>
        )}
        <div aria-live="polite">
          {reading.state === 'failed' && (
            <p className="flex min-h-[calc(46rem/16)] items-center justify-center gap-3 px-4 text-note text-ink-2">
              {reading.message}
              <Button variant="tone" size="sm" onClick={() => onReadMore?.()}>
                もう一度
              </Button>
            </p>
          )}
        </div>
      </div>
    </>
  )
}
