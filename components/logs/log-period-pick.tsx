'use client'

import { cn } from '@/lib/utils'
import { BAND_CONTROL } from '@/lib/band'
import {
  PERIOD_CHOICES,
  PERIOD_WORD,
  type LogPeriod,
  type LogPeriodChoice,
} from '@/lib/logs'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { Input } from '@/components/ui/input'
import { ChoiceLabel } from '@/components/vela/choice-label'
import { FilterSelect } from '@/components/vela/filter-select'

export const PERIOD = '期間'

export const PERIOD_FROM = '期間の開始'

export const PERIOD_TO = '期間の終了'

const FROM = '開始'

const TO = '終了'

const OPTIONS = PERIOD_CHOICES.map((choice) => ({
  value: choice,
  label: wordFor(PERIOD_WORD, choice),
}))

function isChoice(value: string): value is LogPeriodChoice {
  return PERIOD_CHOICES.some((choice) => choice === value)
}

export function LogPeriodSelect({
  period,
  onChange,
  quiet = false,
}: {
  period?: LogPeriod
  onChange: (next: LogPeriod | undefined) => void
  quiet?: boolean
}) {
  return (
    <FilterSelect
      quiet={quiet}
      label={PERIOD}
      value={period?.choice}
      options={OPTIONS}
      onChange={(next) =>
        onChange(next && isChoice(next) ? { choice: next } : undefined)
      }
    />
  )
}

function Moment({
  label,
  value,
  bound,
  onSettle,
}: {
  label: string
  value?: string
  bound: { min?: string; max?: string }
  onSettle: (next: string | undefined) => void
}) {
  const settle = (said: string) => {
    if (said !== (value ?? '')) {
      onSettle(said === '' ? undefined : said)
    }
  }

  return (
    <Input
      key={value ?? ''}
      type="datetime-local"
      aria-label={label}
      defaultValue={value ?? ''}
      {...bound}
      onBlur={(event) => settle(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          settle(event.currentTarget.value)
        }
      }}
      areaClassName="min-w-0 flex-1"
      className={cn(BAND_CONTROL, 'rounded-full px-3.5 tabular-nums')}
    />
  )
}

export function LogPeriodBetween({
  period,
  onChange,
  stacked = false,
  className,
}: {
  period?: LogPeriod
  onChange: (next: LogPeriod) => void
  stacked?: boolean
  className?: string
}) {
  if (period?.choice !== 'between') {
    return null
  }

  if (stacked) {
    return (
      <div
        className={cn(
          'grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-3',
          className,
        )}
      >
        <ChoiceLabel aria-hidden="true">{FROM}</ChoiceLabel>
        <Moment
          label={PERIOD_FROM}
          value={period.from}
          bound={{ max: period.to }}
          onSettle={(from) => onChange({ ...period, from })}
        />
        <ChoiceLabel aria-hidden="true">{TO}</ChoiceLabel>
        <Moment
          label={PERIOD_TO}
          value={period.to}
          bound={{ min: period.from }}
          onSettle={(to) => onChange({ ...period, to })}
        />
      </div>
    )
  }

  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <Moment
        label={PERIOD_FROM}
        value={period.from}
        bound={{ max: period.to }}
        onSettle={(from) => onChange({ ...period, from })}
      />
      <span aria-hidden="true" className="text-ink-2">
        〜
      </span>
      <Moment
        label={PERIOD_TO}
        value={period.to}
        bound={{ min: period.from }}
        onSettle={(to) => onChange({ ...period, to })}
      />
    </div>
  )
}
