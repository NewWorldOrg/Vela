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
      <div
        aria-hidden="true"
        className={cn(
          LOG_ROW_AREAS,
          'sticky top-0 z-10 -mt-px h-[calc(34rem/16)] items-center bg-bg text-note font-semibold text-ink-2 upright:hidden',
        )}
      >
        <span className="[grid-area:tm]">時刻</span>
        <span className="[grid-area:lv]">レベル</span>
        <span className="[grid-area:sv]">サービス</span>
        <span className="[grid-area:body]">本文</span>
      </div>
      {waiting > 0 && (
        <div className="sticky top-[calc(42rem/16)] z-20 flex h-0 justify-center upright:top-2.5">
          <Button
            variant="tone"
            size="sm"
            onClick={showWaiting}
            className="shadow-lift"
          >
            <ChevronUpIcon />
            新しい行 <span className="tabular-nums">{waiting}</span> 件
          </Button>
        </div>
      )}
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
  )
}
