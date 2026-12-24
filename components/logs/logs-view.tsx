'use client'

import { useId, useState } from 'react'

import { cn } from '@/lib/utils'
import { BAND_CONTROL } from '@/lib/band'
import {
  RETENTION_DAYS,
  SOURCES,
  SOURCE_WORD,
  narrowedCount,
  retentionLabel,
  type LogExportReading,
  type LogFilter,
  type LogPage,
  type LogReading,
  type LogSource,
} from '@/lib/logs'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Banner } from '@/components/vela/banner'
import { FilterSelect } from '@/components/vela/filter-select'
import {
  FilterFoldButton,
  foldedFiltersOf,
} from '@/components/vela/filter-fold-button'
import { SearchIcon } from '@/components/vela/icons'
import { PageHeading } from '@/components/vela/page-heading'
import {
  SETTINGS_GROUP_TITLE,
  SettingsGroup,
  SettingsRow,
} from '@/components/vela/settings-group'
import { Pick } from '@/components/search/subgenre-picks'
import { LogExportMenu } from '@/components/logs/log-export-menu'
import { LogLevelMenu } from '@/components/logs/log-level-menu'
import {
  LogPeriodBetween,
  LogPeriodSelect,
} from '@/components/logs/log-period-pick'
import { LogList } from '@/components/logs/log-list'
import { Sentences } from '@/components/vela/sentences'

export interface LogsActions {
  onFilterChange: (next: LogFilter) => void
  onRetentionChange: (days: number | null) => void
  onReadMore?: () => void
  onShowWaiting?: () => void
  onTopChange?: (atTop: boolean) => void
  onExportOpen?: () => void
}

export const DRIVER_UNREAD = 'driver の行を読めません'

const RETENTION = '保存期間'

const NO_LIMIT = 'none'

const SEARCH = '本文とカテゴリで検索'

function daysOf(value: string): number | null {
  return value === NO_LIMIT ? null : Number(value)
}

function SearchForm({
  filter,
  onFilterChange,
  className,
  children,
}: {
  filter: LogFilter
  onFilterChange: (next: LogFilter) => void
  className?: string
  children: (q: string) => React.ReactNode
}) {
  return (
    <form
      role="search"
      className={cn('relative min-w-0', className)}
      onSubmit={(event) => {
        event.preventDefault()
        const q = new FormData(event.currentTarget).get('q')
        const said = typeof q === 'string' ? q.trim() : ''

        onFilterChange({ ...filter, q: said === '' ? undefined : said })
      }}
    >
      {children(filter.q ?? '')}
    </form>
  )
}

function RecordingPick({
  filter,
  onFilterChange,
}: {
  filter: LogFilter
  onFilterChange: (next: LogFilter) => void
}) {
  if (!filter.recording) {
    return null
  }

  const { label } = filter.recording

  return (
    <span className="flex max-w-[min(100%,calc(260rem/16))] min-w-0">
      <Pick
        label={`録画: ${label}`}
        spoken={`録画 ${label} の絞り込みを外す`}
        onRemove={() => onFilterChange({ ...filter, recording: undefined })}
      />
    </span>
  )
}

function Nothing({ children }: { children: string }) {
  return (
    <SettingsGroup className="mt-1">
      <p className="flex min-h-14 items-center px-4 text-body text-ink-2">
        {children}
      </p>
    </SettingsGroup>
  )
}

export function LogsView({
  page,
  filter,
  retentionDays,
  driverReadable,
  exporting,
  actions,
  waiting = 0,
  reading,
}: {
  page: LogPage
  filter: LogFilter
  retentionDays: number | null
  driverReadable: boolean
  exporting: LogExportReading
  actions: LogsActions
  waiting?: number
  reading?: LogReading
}) {
  const filtersId = useId()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const change = actions.onFilterChange
  const narrowed =
    narrowedCount(filter) > 0 || filter.q !== undefined || !!filter.recording
  const services = SOURCES.map((source) => ({
    value: source,
    label: wordFor(SOURCE_WORD, source),
  }))
  const chooseService = (next: string | null) =>
    change({ ...filter, source: (next ?? undefined) as LogSource | undefined })
  const choosePeriod = (period: LogFilter['period']) =>
    change({ ...filter, period })
  const exportMenu = (className: string) => (
    <LogExportMenu
      reading={exporting}
      onOpen={actions.onExportOpen}
      className={className}
    />
  )

  return (
    <>
      <PageHeading
        description={
          <span className="upright:hidden">
            <Sentences>Carina と driver のログを新しい順に並べます。</Sentences>
          </span>
        }
        action={exportMenu('upright:hidden')}
      >
        ログ
      </PageHeading>

      <section aria-labelledby={`${filtersId}-keep`}>
        <h2 id={`${filtersId}-keep`} className={SETTINGS_GROUP_TITLE}>
          保存
        </h2>
        <SettingsGroup>
          <SettingsRow name={RETENTION}>
            <Select
              value={retentionDays === null ? NO_LIMIT : String(retentionDays)}
              onValueChange={(next) => actions.onRetentionChange(daysOf(next))}
            >
              <SelectTrigger
                size="sm"
                aria-label={RETENTION}
                className="w-fit gap-1.5 font-medium text-ink"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {RETENTION_DAYS.map((days) => (
                  <SelectItem
                    key={days ?? NO_LIMIT}
                    value={days === null ? NO_LIMIT : String(days)}
                  >
                    {retentionLabel(days)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingsRow>
        </SettingsGroup>
      </section>

      <div className="mt-[calc(22rem/16)] flex flex-wrap items-center gap-2 pl-4 upright:hidden">
        {!filter.recording && (
          <LogPeriodSelect
            quiet
            period={filter.period}
            onChange={choosePeriod}
          />
        )}
        <LogLevelMenu
          quiet
          levels={filter.levels}
          onChange={(levels) => change({ ...filter, levels })}
        />
        <FilterSelect
          quiet
          label="サービス"
          value={filter.source}
          options={services}
          onChange={chooseService}
        />
        <RecordingPick filter={filter} onFilterChange={change} />
        <SearchForm
          filter={filter}
          onFilterChange={change}
          className="ml-auto w-[calc(320rem/16)] max-[999px]:w-[calc(240rem/16)]"
        >
          {(q) => (
            <>
              <SearchIcon className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-ink-3" />
              <Input
                key={q}
                name="q"
                aria-label="ログを検索"
                defaultValue={q}
                placeholder={SEARCH}
                className="h-10 rounded-full border-0 pl-10 text-body text-ellipsis"
              />
            </>
          )}
        </SearchForm>
      </div>

      {!filter.recording && (
        <LogPeriodBetween
          period={filter.period}
          onChange={choosePeriod}
          className="mt-2.5 w-[calc(420rem/16)] pl-4 upright:hidden"
        />
      )}

      <div className="mt-[calc(22rem/16)] hidden flex-col gap-3 upright:flex">
        <div className="flex items-center gap-2.5">
          <SearchForm
            filter={filter}
            onFilterChange={change}
            className="flex-1"
          >
            {(q) => (
              <>
                <SearchIcon className="pointer-events-none absolute top-1/2 left-[calc(13rem/16)] z-10 size-[calc(15rem/16)] -translate-y-1/2 text-ink-2" />
                <Input
                  key={q}
                  name="q"
                  aria-label="ログを検索"
                  defaultValue={q}
                  placeholder={SEARCH}
                  className={cn(
                    BAND_CONTROL,
                    'rounded-full pl-[calc(34rem/16)] text-ellipsis',
                  )}
                />
              </>
            )}
          </SearchForm>
          <FilterFoldButton
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            controls={filtersId}
            narrowed={narrowedCount(filter)}
          />
        </div>
        <div
          id={filtersId}
          className={cn(
            'flex flex-wrap items-center gap-x-3.5 gap-y-3',
            foldedFiltersOf(filtersOpen),
          )}
        >
          {!filter.recording && (
            <LogPeriodSelect period={filter.period} onChange={choosePeriod} />
          )}
          <LogLevelMenu
            levels={filter.levels}
            onChange={(levels) => change({ ...filter, levels })}
          />
          <FilterSelect
            label="サービス"
            value={filter.source}
            options={services}
            onChange={chooseService}
          />
          {!filter.recording && (
            <LogPeriodBetween
              stacked
              period={filter.period}
              onChange={choosePeriod}
              className="w-full"
            />
          )}
        </div>
        <div className="flex items-center gap-2">
          <RecordingPick filter={filter} onFilterChange={change} />
          {exportMenu('ml-auto shrink-0')}
        </div>
      </div>

      {filter.source === 'driver' && !driverReadable && (
        <Banner className="mt-3 items-center py-3">{DRIVER_UNREAD}</Banner>
      )}

      <div className="mt-3">
        {page.lines.length > 0 || page.more ? (
          <LogList
            key={JSON.stringify(filter)}
            lines={page.lines}
            more={page.more}
            reading={reading}
            waiting={waiting}
            onReadMore={actions.onReadMore}
            onShowWaiting={actions.onShowWaiting}
            onTopChange={actions.onTopChange}
          />
        ) : (
          <Nothing>
            {narrowed ? '条件に合う行はありません' : 'ログはありません'}
          </Nothing>
        )}
      </div>
    </>
  )
}
