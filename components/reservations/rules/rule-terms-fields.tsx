'use client'

import type { ReactNode } from 'react'
import { useId } from 'react'

import {
  RULE_MARK_OPTIONS,
  ruleMarkLabelOf,
  ruleMarksInOrder,
} from '@/lib/rules'
import type { RuleMark } from '@/lib/rules'
import type { RuleEntryProblem, RuleTermsEntry } from '@/lib/rule-entry'
import { cn } from '@/lib/utils'
import type { Genre, GuideChannel } from '@/repository/programs'
import {
  SEARCH_FIELD_OPTIONS,
  SEARCH_GENRE_OPTIONS,
  SEARCH_KIND_OPTIONS,
  SEARCH_MOST_CHANNELS,
  genreLabelOf,
} from '@/repository/search-options'
import type {
  SearchField,
  SearchGenre,
  SearchKind,
} from '@/repository/search-options'
import {
  SEARCH_DAY_OPTIONS,
  offeredSubgenres,
  searchDaysInOrder,
  subgenreLabelOf,
} from '@/lib/search-condition'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from '@/components/ui/select'
import { Field, FieldError, FieldHint } from '@/components/vela/field'
import { CloseIcon, PlusIcon } from '@/components/vela/icons'
import { SegmentedControl } from '@/components/vela/segmented-control'
import { GenreDot } from '@/components/reservations/genre-dot'
import { RuleLabel } from '@/components/reservations/rules/rule-label'

const EVERY_KIND = 'all'

const EVERY_DAY = SEARCH_DAY_OPTIONS.map((day) => day.value)

export function RuleTermsFields({
  entry,
  amend,
  onLeave,
  channels,
  problem,
  stacked = false,
}: {
  entry: RuleTermsEntry
  amend: (part: Partial<RuleTermsEntry>) => void
  onLeave?: () => void
  channels: GuideChannel[]
  problem?: RuleEntryProblem
  stacked?: boolean
}) {
  const id = useId()
  const twoUp = stacked ? STACKED : TWO_UP
  const everyDay = entry.days.length === EVERY_DAY.length
  const unusedGenres = SEARCH_GENRE_OPTIONS.filter(
    (option) => !entry.genres.includes(option.value),
  )
  const unusedChannels = channels.filter(
    (channel) =>
      (!entry.kind || channel.kind === entry.kind) &&
      !entry.channels.includes(channel.id),
  )
  const unnamedMarks = RULE_MARK_OPTIONS.filter(
    (option) =>
      !entry.marks.includes(option.value) &&
      !entry.excludedMarks.includes(option.value),
  )
  const channelNameOf = (one: string): string =>
    channels.find((channel) => channel.id === one)?.name || one

  return (
    <>
      <div className={twoUp}>
        <Field>
          <RuleLabel htmlFor={`${id}-keyword`}>キーワード</RuleLabel>
          <Input
            id={`${id}-keyword`}
            value={entry.q}
            onChange={(event) => amend({ q: event.target.value })}
            onBlur={onLeave}
            className={ON_THE_PANEL}
          />
        </Field>

        <Field>
          <RuleLabel htmlFor={`${id}-exclude`}>除外キーワード</RuleLabel>
          <Input
            id={`${id}-exclude`}
            value={entry.exclude}
            onChange={(event) => amend({ exclude: event.target.value })}
            onBlur={onLeave}
            className={ON_THE_PANEL}
          />
        </Field>
      </div>

      <div className={twoUp}>
        <Field>
          <RuleLabel>対象範囲</RuleLabel>
          <SegmentedControl
            aria-label="対象範囲"
            options={SEARCH_FIELD_OPTIONS}
            value={entry.fields}
            onValueChange={(value) => amend({ fields: value as SearchField })}
            className={SEGMENTS_ON_THE_PANEL}
          />
        </Field>

        <Field>
          <RuleLabel>種別</RuleLabel>
          <SegmentedControl
            aria-label="種別"
            options={[
              { value: EVERY_KIND, label: 'すべて' },
              ...SEARCH_KIND_OPTIONS,
            ]}
            value={entry.kind ?? EVERY_KIND}
            onValueChange={(value) =>
              amend({
                kind: value === EVERY_KIND ? undefined : (value as SearchKind),
                channels: [],
              })
            }
            className={SEGMENTS_ON_THE_PANEL}
          />
        </Field>
      </div>

      <div className={twoUp}>
        <Field>
          <RuleLabel>ジャンル</RuleLabel>
          <Tags>
            {entry.genres.map((genre) => (
              <RuleTag
                key={genre}
                label={genreLabelOf(genre)}
                dot={DOT_OF[genre]}
                spoken={`ジャンル ${genreLabelOf(genre)} を外す`}
                onRemove={() =>
                  amend({
                    genres: entry.genres.filter((one) => one !== genre),
                  })
                }
              />
            ))}
            {unusedGenres.length > 0 && (
              <AddPick
                label="ジャンルを追加"
                onPick={(value) =>
                  amend({ genres: [...entry.genres, value as SearchGenre] })
                }
              >
                {unusedGenres.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </AddPick>
            )}
          </Tags>
        </Field>

        <Field>
          <RuleLabel>サブジャンル</RuleLabel>
          <Tags>
            {entry.subgenres.map((subgenre) => (
              <RuleTag
                key={subgenre}
                label={subgenreLabelOf(subgenre)}
                spoken={`サブジャンル ${subgenreLabelOf(subgenre)} を外す`}
                onRemove={() =>
                  amend({
                    subgenres: entry.subgenres.filter(
                      (one) => one !== subgenre,
                    ),
                  })
                }
              />
            ))}
            {offeredSubgenres(entry.genres, entry.subgenres).length > 0 && (
              <AddPick
                label="サブジャンルを追加"
                onPick={(value) =>
                  amend({ subgenres: [...entry.subgenres, value] })
                }
              >
                {offeredSubgenres(entry.genres, entry.subgenres).map(
                  (group) => (
                    <SelectGroup key={group.kind}>
                      <SelectLabel>{group.label}</SelectLabel>
                      {group.under.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ),
                )}
              </AddPick>
            )}
          </Tags>
        </Field>
      </div>

      <div className={twoUp}>
        <Field>
          <RuleLabel>チャンネル</RuleLabel>
          <Tags>
            {entry.channels.map((picked) => (
              <RuleTag
                key={picked}
                label={channelNameOf(picked)}
                spoken={`チャンネル ${channelNameOf(picked)} を外す`}
                onRemove={() =>
                  amend({
                    channels: entry.channels.filter((one) => one !== picked),
                  })
                }
              />
            ))}
            {unusedChannels.length > 0 &&
              entry.channels.length < SEARCH_MOST_CHANNELS && (
                <AddPick
                  label="チャンネルを追加"
                  onPick={(value) =>
                    amend({ channels: [...entry.channels, value] })
                  }
                >
                  {unusedChannels.map((channel) => (
                    <SelectItem key={channel.id} value={channel.id}>
                      {channel.name}
                    </SelectItem>
                  ))}
                </AddPick>
              )}
          </Tags>
          {entry.channels.length >= SEARCH_MOST_CHANNELS && (
            <FieldHint>
              チャンネルは {SEARCH_MOST_CHANNELS} 局まで指定できます
            </FieldHint>
          )}
        </Field>

        <Field>
          <div
            className={cn(
              '-mt-2 -mb-0.5 flex min-h-11 items-center justify-between gap-3',
              !stacked && 'min-[800px]:-mt-3',
            )}
          >
            <RuleLabel id={`${id}-days-label`}>曜日</RuleLabel>
            <span className="flex items-center gap-1">
              <button
                type="button"
                aria-label="曜日を全選択"
                disabled={everyDay}
                onClick={() => amend({ days: EVERY_DAY })}
                className={DAYS_AT_ONCE}
              >
                全選択
              </button>
              <button
                type="button"
                aria-label="曜日の選択を解除"
                disabled={entry.days.length === 0}
                onClick={() => amend({ days: [] })}
                className={DAYS_AT_ONCE}
              >
                解除
              </button>
            </span>
          </div>
          <div
            role="group"
            aria-labelledby={`${id}-days-label`}
            className="flex flex-wrap items-center gap-2"
          >
            {SEARCH_DAY_OPTIONS.map((day) => {
              const on = entry.days.includes(day.value)

              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={on}
                  aria-label={day.label}
                  onClick={() =>
                    amend({
                      days: on
                        ? entry.days.filter((one) => one !== day.value)
                        : searchDaysInOrder([...entry.days, day.value]),
                    })
                  }
                  className={cn(
                    'tap-target grid size-9 cursor-pointer place-items-center rounded-sm text-ui font-semibold outline-none',
                    'transition-[background-color,color] duration-[140ms] ease-toy focus-visible:shadow-ring active:scale-[0.98]',
                    on
                      ? 'bg-accent-tint text-acc-text'
                      : 'bg-bg text-ink hover:bg-surface-2',
                  )}
                >
                  {day.short}
                </button>
              )
            })}
          </div>
        </Field>
      </div>

      <div className={twoUp}>
        <MarkField
          label="番組マーク"
          example="新番組・再放送など"
          marks={entry.marks}
          offered={unnamedMarks}
          onChange={(marks) => amend({ marks })}
        />

        <MarkField
          label="除外する番組マーク"
          marks={entry.excludedMarks}
          offered={unnamedMarks}
          onChange={(excludedMarks) => amend({ excludedMarks })}
        />
      </div>

      <Field>
        <RuleLabel>期間</RuleLabel>
        <span className={stacked ? PERIOD_IN_ONE_LINE : PERIOD}>
          <Input
            type="date"
            aria-label="期間の開始日"
            value={entry.from ?? ''}
            aria-invalid={problem?.field === 'period' || undefined}
            aria-describedby={
              problem?.field === 'period' ? `${id}-period-error` : undefined
            }
            onChange={(event) =>
              amend({ from: event.target.value || undefined })
            }
            areaClassName={stacked ? undefined : 'w-[calc(160rem/16)]'}
            className={cn(ON_THE_PANEL, stacked && TIGHT_DAY)}
          />
          <span className="text-sub text-ink-2">〜</span>
          <Input
            type="date"
            aria-label="期間の終了日"
            value={entry.to ?? ''}
            aria-invalid={problem?.field === 'period' || undefined}
            aria-describedby={
              problem?.field === 'period' ? `${id}-period-error` : undefined
            }
            onChange={(event) => amend({ to: event.target.value || undefined })}
            areaClassName={stacked ? undefined : 'w-[calc(160rem/16)]'}
            className={cn(ON_THE_PANEL, stacked && TIGHT_DAY)}
          />
        </span>
        <span aria-live="polite">
          {problem?.field === 'period' && (
            <FieldError id={`${id}-period-error`}>{problem.text}</FieldError>
          )}
        </span>
      </Field>

      <span aria-live="polite" className="empty:hidden">
        {problem?.field === 'terms' && (
          <FieldError id={`${id}-terms-error`}>{problem.text}</FieldError>
        )}
      </span>
    </>
  )
}

const STACKED = 'grid gap-y-[calc(18rem/16)]'

const PERIOD = 'flex flex-wrap items-center gap-2'

const PERIOD_IN_ONE_LINE =
  'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5'

const TIGHT_DAY = 'px-2'

export const ON_THE_PANEL =
  'rounded-md bg-bg enabled:hover:bg-bg focus-visible:bg-bg'

const TWO_UP = 'grid gap-x-5 gap-y-[calc(18rem/16)] min-[800px]:grid-cols-2'

const SEGMENTS_ON_THE_PANEL = 'w-fit bg-bg'

const DOT_OF: Partial<Record<SearchGenre, Genre>> = {
  news: 'news',
  sports: 'sports',
  info: 'info',
  drama: 'drama',
  music: 'music',
  variety: 'variety',
  movie: 'movie',
  anime: 'anime',
  documentary: 'doc',
}

const DAYS_AT_ONCE =
  'h-11 min-w-11 cursor-pointer rounded-sm px-2 text-sub font-semibold text-acc-text outline-none hover:bg-accent-tint focus-visible:shadow-ring disabled:cursor-not-allowed disabled:text-ink-3 disabled:hover:bg-transparent'

function Tags({ children }: { children: ReactNode }) {
  return (
    <span className="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-4 rounded-md bg-bg px-1.5 py-1.5">
      {children}
    </span>
  )
}

function RuleTag({
  label,
  spoken,
  dot,
  onRemove,
}: {
  label: string
  spoken: string
  dot?: Genre
  onRemove: () => void
}) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-sm bg-accent-tint pr-1.5 pl-2.5 text-ui font-medium text-acc-text">
      <GenreDot genre={dot} />
      {label}
      <button
        type="button"
        aria-label={spoken}
        onClick={onRemove}
        className="tap-target grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-acc-text hover:bg-accent-tint-hover [&_svg]:size-3"
      >
        <CloseIcon />
      </button>
    </span>
  )
}

function AddPick({
  label,
  onPick,
  children,
}: {
  label: string
  onPick: (value: string) => void
  children: ReactNode
}) {
  return (
    <Select value="" onValueChange={onPick}>
      <SelectTrigger
        size="sm"
        aria-label={label}
        className="h-7 w-fit gap-1 rounded-full bg-transparent px-2 text-ui font-semibold text-acc-text enabled:hover:bg-accent-tint data-[placeholder]:text-acc-text [&>svg:last-child]:hidden"
      >
        <PlusIcon className="size-3.5 text-current" />
        {label}
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  )
}

function MarkField({
  label,
  example,
  marks,
  offered,
  onChange,
}: {
  label: string
  example?: string
  marks: RuleMark[]
  offered: { value: RuleMark; label: string }[]
  onChange: (marks: RuleMark[]) => void
}) {
  return (
    <Field>
      <RuleLabel>{example ? `${label}(${example})` : label}</RuleLabel>
      <Tags>
        {marks.map((mark) => (
          <RuleTag
            key={mark}
            label={ruleMarkLabelOf(mark)}
            spoken={`${label} ${ruleMarkLabelOf(mark)} を外す`}
            onRemove={() => onChange(marks.filter((one) => one !== mark))}
          />
        ))}
        {offered.length > 0 && (
          <AddPick
            label={`${label}を追加`}
            onPick={(value) =>
              onChange(ruleMarksInOrder([...marks, value as RuleMark]))
            }
          >
            {offered.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </AddPick>
        )}
      </Tags>
    </Field>
  )
}
