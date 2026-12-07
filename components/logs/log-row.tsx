'use client'

import { useId } from 'react'
import Link from 'next/link'
import type { Route } from 'next'

import { cn } from '@/lib/utils'
import {
  SOURCE_WORD,
  SUBJECT_WORD,
  linkedSubjectOf,
  logClock,
  logMoment,
  logStamp,
  withIdsCutShort,
  type LogLine,
} from '@/lib/logs'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { LogLevelBadge } from '@/components/logs/log-level-badge'

export const LOG_ROW_AREAS = cn(
  'grid grid-cols-[calc(150rem/16)_calc(86rem/16)_calc(64rem/16)_minmax(0,1fr)] gap-x-4 px-4',
  "[grid-template-areas:'tm_lv_sv_body'_'._._._more']",
  "upright:grid-cols-[minmax(0,1fr)_auto] upright:gap-x-2.5 upright:gap-y-3.5 upright:px-3.5 upright:[grid-template-areas:'meta_lv'_'body_lv'_'more_more']",
)

const ABOVE_THE_WORDS =
  "after:absolute after:-top-5 after:-bottom-3 after:left-1/2 after:w-full after:min-w-11 after:-translate-x-1/2 after:content-['']"

const SUBJECT_LINK =
  'relative z-[2] inline-flex min-w-0 rounded-xs font-medium whitespace-nowrap text-acc-text no-underline outline-none underline-offset-[3px] hover:underline focus-visible:shadow-ring'

function SubjectLink({
  href,
  className,
  children,
}: {
  href: Route
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link href={href} className={cn(SUBJECT_LINK, className)}>
      <span className="min-w-0 truncate">{children}</span>
      <span aria-hidden="true">&nbsp;›</span>
    </Link>
  )
}

function Opened({ line, id }: { line: LogLine; id: string }) {
  const linked = linkedSubjectOf(line)

  return (
    <div
      id={id}
      className="relative z-[2] flex min-w-0 flex-col items-start gap-1.5 pb-3 [grid-area:more] upright:pb-0.5"
    >
      {linked && (
        <SubjectLink
          href={linked.href}
          className="tap-target max-w-full text-ui upright:hidden"
        >
          {`${wordFor(SUBJECT_WORD, linked.kind)} ${linked.label} を開く`}
        </SubjectLink>
      )}
      <p className="max-w-full text-note break-all text-ink-2 tabular-nums">
        {line.category} ·{' '}
        <span className="whitespace-nowrap">{logStamp(line.at)}</span>
      </p>
      {line.exception && (
        <pre
          role="region"
          tabIndex={0}
          aria-label="例外"
          className="mt-0.5 w-full overflow-x-auto overscroll-x-contain rounded-md bg-surface-2 px-3 py-2.5 font-code text-cap leading-[1.6] text-ink outline-none focus-visible:shadow-ring"
        >
          {line.exception}
        </pre>
      )}
    </div>
  )
}

export function LogRow({
  line,
  open,
  onToggle,
}: {
  line: LogLine
  open: boolean
  onToggle: () => void
}) {
  const id = useId()
  const linked = linkedSubjectOf(line)
  const service = wordFor(SOURCE_WORD, line.source)

  return (
    <li
      data-log-line={line.id}
      data-open={open ? '' : undefined}
      className={cn(
        LOG_ROW_AREAS,
        'relative items-baseline rounded-md py-3 text-ui transition-[background-color] duration-[140ms] ease-toy',
        "before:absolute before:top-0 before:right-4 before:left-4 before:h-px before:bg-hair before:content-[''] first:before:hidden",
        'mouse:hover:bg-surface data-open:bg-surface',
        'upright:rounded-none upright:py-3 upright:before:right-0 upright:before:left-3.5 upright:data-open:bg-transparent mouse:upright:hover:bg-transparent',
      )}
    >
      <span className="text-ink-2 tabular-nums [grid-area:tm] upright:hidden">
        {logMoment(line.at)}
      </span>
      <span className="hidden min-w-0 flex-wrap items-baseline gap-x-1 text-note text-ink-2 tabular-nums [grid-area:meta] upright:flex">
        <span>{logClock(line.at)}</span>
        <span aria-hidden="true">·</span>
        <span>{service}</span>
        {linked && (
          <>
            <span aria-hidden="true">·</span>
            <SubjectLink href={linked.href} className={ABOVE_THE_WORDS}>
              {linked.label}
            </SubjectLink>
          </>
        )}
      </span>
      <span className="self-start [grid-area:lv] upright:pt-0.5">
        <LogLevelBadge level={line.level} />
      </span>
      <span className="text-ink-2 [grid-area:sv] upright:hidden">
        {service}
      </span>
      <span className="flex min-w-0 items-baseline gap-2 [grid-area:body]">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={onToggle}
          className={cn(
            'min-w-0 cursor-pointer text-left text-ink outline-none',
            "after:absolute after:inset-0 after:z-[1] after:rounded-md after:content-[''] focus-visible:after:shadow-ring",
            open
              ? 'break-words whitespace-pre-wrap'
              : 'truncate upright:line-clamp-2 upright:whitespace-normal',
          )}
        >
          {open ? line.message : withIdsCutShort(line.message)}
        </button>
        {linked && !open && (
          <SubjectLink
            href={linked.href}
            className="tap-target max-w-[40%] shrink-0 upright:hidden"
          >
            {linked.label}
          </SubjectLink>
        )}
      </span>
      {open && <Opened line={line} id={id} />}
    </li>
  )
}
