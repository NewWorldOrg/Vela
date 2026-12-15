'use client'

import type { ReactNode } from 'react'
import { useId, useState, useTransition } from 'react'
import type { Route } from 'next'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { ruleConditionParts, ruleSearchHref } from '@/lib/rules'
import type { ReservationMark } from '@/lib/search-sections'
import { FIRST_FEW, firstFew, reservationMarkOf } from '@/lib/search-sections'
import type { GuideChannel } from '@/repository/programs'
import type { Recording } from '@/repository/recordings'
import type { Reservation, ReservationWrite } from '@/repository/reservations'
import type { Rule, RuleApplication, RuleWrite } from '@/repository/rules'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { RebuildIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import { GenreDot } from '@/components/reservations/genre-dot'
import {
  NOTHING_TO_APPLY,
  RuleApplicationNotice,
} from '@/components/reservations/rules/rule-application-notice'
import { marked } from '@/components/search/hit-parts'
import { CONTINUED } from '@/components/search/search-hits'
import { Unfold } from '@/components/vela/unfold'

const ROW =
  'relative flex min-h-[calc(56rem/16)] items-center gap-4 rounded-md px-2.5 py-2 transition-[background-color] duration-[140ms] ease-toy hover:bg-surface'

const DIVIDED =
  "relative before:absolute before:top-0 before:right-2.5 before:left-2.5 before:h-px before:bg-hair before:content-[''] first:before:hidden"

const TITLE =
  'block truncate text-[calc(14.5rem/16)] leading-5 font-semibold tracking-[-0.008em] text-ink'

const COVERS =
  "after:absolute after:inset-0 after:rounded-md after:content-[''] outline-none focus-visible:after:shadow-ring"

const MARK_WORDS: Record<ReservationMark, string> = {
  booked: '予約',
  recording: '録画中',
  conflict: '競合',
}

const MARK_TEXT: Record<ReservationMark, string> = {
  booked: 'text-acc-text',
  recording: 'text-rec-text',
  conflict: 'text-warn-text',
}

const MARK_DOT: Record<ReservationMark, string> = {
  booked: 'border-accent bg-accent',
  recording: 'border-rec bg-rec',
  conflict: 'border-warn bg-warn',
}

function Listed<T>({
  items,
  all,
  row,
}: {
  items: readonly T[]
  all: boolean
  row: (item: T) => ReactNode
}) {
  const rest = items.slice(FIRST_FEW)

  return (
    <>
      <ul>{firstFew(items, false).map(row)}</ul>
      {all && rest.length > 0 && (
        <Unfold open className="-my-1" bodyClassName="py-1">
          <ul className={CONTINUED}>{rest.map(row)}</ul>
        </Unfold>
      )}
    </>
  )
}

export function SearchSection({
  name,
  title,
  count,
  above,
  children,
  className,
}: {
  name: string
  title: string
  count: number
  above?: ReactNode
  children: (all: boolean) => ReactNode
  className?: string
}) {
  const heading = useId()
  const [all, setAll] = useState(false)

  return (
    <section
      aria-labelledby={heading}
      data-section={name}
      className={cn('max-w-[calc(1180rem/16)]', className)}
    >
      <h2
        id={heading}
        className="mx-2.5 flex items-baseline gap-2 text-title font-bold tracking-[-0.015em] text-ink"
      >
        {title}
        <span className="text-sub font-medium text-ink-2">
          <span className="font-code">{count}</span> 件
        </span>
      </h2>
      {above}
      <div className="mt-2">{children(all)}</div>
      {count > FIRST_FEW && !all && (
        <Button
          variant="tone"
          size="sm"
          aria-expanded={false}
          className="mt-1 ml-1"
          onClick={() => setAll(true)}
        >
          もっと見る
        </Button>
      )}
    </section>
  )
}

function ReservationLine({
  reservation,
  words,
  now,
  onCancel,
  onRestore,
}: {
  reservation: Reservation
  words: readonly string[]
  now: Date
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
}) {
  const say = useToast()
  const [pending, start] = useTransition()
  const [gone, setGone] = useState(false)
  const mark = reservationMarkOf(reservation, now)

  if (gone) {
    return null
  }

  const cancel = () =>
    start(async () => {
      if (!onCancel) {
        return
      }

      const written = await onCancel(reservation.id)

      if (written.state !== 'ok') {
        say({
          text:
            written.state === 'rejected'
              ? written.message
              : 'サインインし直してください',
        })

        return
      }

      setGone(true)
      say({
        text: `予約を取り消しました　${reservation.title}`,
        action: onRestore
          ? {
              label: '元に戻す',
              onPress: () => void onRestore(reservation.id),
            }
          : undefined,
      })
    })

  return (
    <li data-reservation={reservation.id} className={DIVIDED}>
      <div className={ROW}>
        <span className="min-w-0 flex-1">
          <span className={TITLE}>
            <GenreDot genre={reservation.genre} className="mr-1.5" />
            {marked(reservation.title, words)}
          </span>
          <span className="mt-0.5 block truncate text-sub text-ink-2">
            {reservation.channelName}
            {'　'}
            <span className="font-code">{reservation.whenLabel}</span>
          </span>
        </span>
        <span
          data-slot="reservation-mark"
          data-mark={mark}
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 text-sub font-semibold whitespace-nowrap',
            MARK_TEXT[mark],
          )}
        >
          <i
            aria-hidden="true"
            className={cn(
              'size-3 rounded-full border-[1.75px] shadow-[inset_0_0_0_2px_var(--bg)]',
              MARK_DOT[mark],
            )}
          />
          {MARK_WORDS[mark]}
        </span>
        {onCancel && (
          <Button
            variant="tone"
            size="sm"
            disabled={pending}
            onClick={cancel}
            className="not-disabled:not-aria-disabled:hover:bg-rec-soft not-disabled:not-aria-disabled:hover:text-rec-text"
          >
            取消
          </Button>
        )}
      </div>
    </li>
  )
}

export function ReservationsSection({
  reservations,
  words,
  now,
  onCancel,
  onRestore,
}: {
  reservations: readonly Reservation[]
  words: readonly string[]
  now: Date
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
}) {
  return (
    <SearchSection name="reservations" title="予約" count={reservations.length}>
      {(all) => (
        <Listed
          items={reservations}
          all={all}
          row={(one) => (
            <ReservationLine
              key={one.id}
              reservation={one}
              words={words}
              now={now}
              onCancel={onCancel}
              onRestore={onRestore}
            />
          )}
        />
      )}
    </SearchSection>
  )
}

export function RecordingsSection({
  recordings,
  words,
}: {
  recordings: readonly Recording[]
  words: readonly string[]
}) {
  return (
    <SearchSection name="recordings" title="録画" count={recordings.length}>
      {(all) => (
        <Listed
          items={recordings}
          all={all}
          row={(one) => (
            <li key={one.id} data-recording={one.id} className={DIVIDED}>
              <div className={ROW}>
                <span className="min-w-0 flex-1">
                  <Link
                    href={`/recordings/${one.id}` as Route}
                    className={cn(TITLE, COVERS, 'no-underline')}
                  >
                    {marked(one.title, words)}
                  </Link>
                  <span className="mt-0.5 block truncate text-sub text-ink-2">
                    {one.channel}
                    {'　'}
                    <span className="font-code">{one.recordedAtLabel}</span>
                  </span>
                </span>
              </div>
            </li>
          )}
        />
      )}
    </SearchSection>
  )
}

export function RulesSection({
  rules,
  words,
  channels,
  onApply,
}: {
  rules: readonly Rule[]
  words: readonly string[]
  channels: readonly GuideChannel[]
  onApply?: (id: string) => Promise<RuleWrite<RuleApplication>>
}) {
  const [applied, setApplied] = useState<RuleWrite<RuleApplication>>()
  const [applying, startApplying] = useTransition()
  const anEnabledRule = rules.find((rule) => rule.enabled)
  const channelNameOf = (id: string): string =>
    channels.find((channel) => channel.id === id)?.name || id

  const apply = () => {
    if (!onApply || !anEnabledRule) {
      return
    }

    setApplied(undefined)
    startApplying(async () => setApplied(await onApply(anEnabledRule.id)))
  }

  return (
    <SearchSection
      name="rules"
      title="ルール"
      count={rules.length}
      above={
        onApply && (
          <div className="mx-2.5 mt-3">
            <Button
              variant="tone"
              size="sm"
              disabled={applying || !anEnabledRule}
              title={anEnabledRule ? undefined : NOTHING_TO_APPLY}
              onClick={apply}
            >
              <RebuildIcon />
              ルールを即時適用
            </Button>
            <div aria-live="polite">
              {applied && <RuleApplicationNotice outcome={applied} />}
            </div>
          </div>
        )
      }
    >
      {(all) => (
        <Listed
          items={rules}
          all={all}
          row={(rule) => (
            <li key={rule.id} data-rule={rule.id} className={DIVIDED}>
              <div className={ROW}>
                <span className="min-w-0 flex-1">
                  <Link
                    href={ruleSearchHref(rule.id)}
                    className={cn(TITLE, COVERS, 'no-underline')}
                  >
                    {marked(rule.name, words)}
                  </Link>
                  <span className="mt-0.5 block truncate text-sub text-ink-2">
                    {ruleConditionParts(rule.terms, channelNameOf).join(' · ')}
                  </span>
                </span>
                {!rule.enabled && <Badge variant="mute">無効</Badge>}
              </div>
            </li>
          )}
        />
      )}
    </SearchSection>
  )
}
