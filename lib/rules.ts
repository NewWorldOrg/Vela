import type { Route } from 'next'

import { formatCalendarDate } from '@/lib/format'
import type { Moment } from '@/lib/format'
import { mainTitleOf } from '@/lib/program-title'
import type { SearchTerms } from '@/lib/search-condition'
import type { RuleTake } from '@/repository/rules'
import {
  SEARCH_DAY_OPTIONS,
  SEARCH_DEFAULT_FIELDS,
  SEARCH_FIELD_OPTIONS,
  SEARCH_KIND_OPTIONS,
  genreLabelOf,
  narrowsAnything,
  searchTermsQueryOf,
  subgenreLabelOf,
} from '@/lib/search-condition'

export type RuleMark =
  | 'New'
  | 'Premiere'
  | 'Final'
  | 'Rerun'
  | 'FirstPart'
  | 'SecondPart'
  | 'Live'
  | 'Film'
  | 'News'
  | 'Weather'
  | 'Traffic'
  | 'Shopping'
  | 'VoiceCast'
  | 'Dubbed'
  | 'Captioned'
  | 'SignLanguage'
  | 'AudioDescription'
  | 'Bilingual'
  | 'MultipleAudio'
  | 'Stereo'
  | 'SurroundStereo'
  | 'BModeStereo'
  | 'HighDefinition'
  | 'StandardDefinition'
  | 'Progressive'
  | 'Widescreen'
  | 'MultiView'
  | 'DataBroadcast'
  | 'Interactive'
  | 'Free'
  | 'Paid'
  | 'PayPerView'
  | 'ParentalLock'

export type RuleConditionBeyond = [name: string, value: string]

export interface RuleTerms extends SearchTerms {
  marks: RuleMark[]
  excludedMarks: RuleMark[]
  beyond: RuleConditionBeyond[]
}

export const RULE_NAME_LONGEST = 128

export const RULE_PARAM = 'rule'

export const NEW_RULE = 'new'

export const RULE_DEFAULT_PRIORITY = 10

export const RULE_TAKES_SHOWN = 20

export const RULE_MARK_OPTIONS: { value: RuleMark; label: string }[] = [
  { value: 'New', label: '新番組' },
  { value: 'Premiere', label: '初放送' },
  { value: 'Final', label: '最終回' },
  { value: 'Rerun', label: '再放送' },
  { value: 'FirstPart', label: '前編' },
  { value: 'SecondPart', label: '後編' },
  { value: 'Live', label: '生放送' },
  { value: 'Film', label: '映画' },
  { value: 'News', label: 'ニュース' },
  { value: 'Weather', label: '天気予報' },
  { value: 'Traffic', label: '交通情報' },
  { value: 'Shopping', label: '通信販売' },
  { value: 'VoiceCast', label: '声の出演' },
  { value: 'Dubbed', label: '吹替' },
  { value: 'Captioned', label: '字幕' },
  { value: 'SignLanguage', label: '手話' },
  { value: 'AudioDescription', label: '解説放送' },
  { value: 'Bilingual', label: '二カ国語' },
  { value: 'MultipleAudio', label: '多重音声' },
  { value: 'Stereo', label: 'ステレオ' },
  { value: 'SurroundStereo', label: 'サラウンドステレオ' },
  { value: 'BModeStereo', label: '圧縮 B モードステレオ' },
  { value: 'HighDefinition', label: 'ハイビジョン' },
  { value: 'StandardDefinition', label: '標準画質' },
  { value: 'Progressive', label: 'プログレッシブ' },
  { value: 'Widescreen', label: 'ワイド' },
  { value: 'MultiView', label: 'マルチビュー' },
  { value: 'DataBroadcast', label: 'データ放送' },
  { value: 'Interactive', label: '双方向放送' },
  { value: 'Free', label: '無料放送' },
  { value: 'Paid', label: '有料放送' },
  { value: 'PayPerView', label: 'ペイパービュー' },
  { value: 'ParentalLock', label: '視聴制限' },
]

export const RULE_PERIOD_LONGEST_DAYS = 31

const A_DAY_MS = 24 * 60 * 60 * 1000

const PERIOD_TILDE = '〜'

export function ruleSearchHref(id: string): Route {
  return `/search?${RULE_PARAM}=${encodeURIComponent(id)}` as Route
}

export function seriesSearchHref(title: string): Route | undefined {
  const main = mainTitleOf(title)

  if (!main) {
    return undefined
  }

  return `/search?${new URLSearchParams({ q: main })}` as Route
}

export function ruleTermsOfSearch(terms: SearchTerms): RuleTerms {
  return {
    ...terms,
    marks: [],
    excludedMarks: [],
    beyond: [],
  }
}

export function withinRuleName(value: string): boolean {
  const named = value.trim()

  return named.length > 0 && named.length <= RULE_NAME_LONGEST
}

export function ruleNarrowsAnything(terms: RuleTerms): boolean {
  return (
    narrowsAnything(terms) ||
    Boolean(
      terms.marks.length || terms.excludedMarks.length || terms.beyond.length,
    )
  )
}

export function ruleMarksInOrder(marks: RuleMark[]): RuleMark[] {
  return RULE_MARK_OPTIONS.map((option) => option.value).filter((mark) =>
    marks.includes(mark),
  )
}

export function ruleMarkLabelOf(mark: RuleMark): string {
  return (
    RULE_MARK_OPTIONS.find((option) => option.value === mark)?.label ?? mark
  )
}

function markLabelsOf(marks: RuleMark[]): string {
  return ruleMarksInOrder(marks).map(ruleMarkLabelOf).join('・')
}

export function withinRulePeriod(
  from: string | undefined,
  to: string | undefined,
): boolean {
  if (!from || !to) {
    return true
  }

  const days =
    (new Date(`${to}T00:00:00Z`).getTime() -
      new Date(`${from}T00:00:00Z`).getTime()) /
      A_DAY_MS +
    1

  return days >= 1 && days <= RULE_PERIOD_LONGEST_DAYS
}

export function rulePeriodLabelOf(
  from: string | undefined,
  to: string | undefined,
  now: Moment = Date.now(),
): string {
  return [
    from ? formatCalendarDate(from, now) : undefined,
    PERIOD_TILDE,
    to ? formatCalendarDate(to, now) : undefined,
  ]
    .filter((part) => part !== undefined)
    .join(' ')
}

export function ruleConditionParts(
  terms: RuleTerms,
  channelNameOf: (id: string) => string,
  now: Moment = Date.now(),
): string[] {
  const parts: string[] = []

  if (terms.q) {
    parts.push(`「${terms.q}」`)
  }

  if (terms.exclude) {
    parts.push(`除外「${terms.exclude}」`)
  }

  if (terms.fields !== SEARCH_DEFAULT_FIELDS) {
    parts.push(
      SEARCH_FIELD_OPTIONS.find((option) => option.value === terms.fields)
        ?.label ?? terms.fields,
    )
  }

  const genres = [
    ...terms.genres.map(genreLabelOf),
    ...terms.subgenres.map(subgenreLabelOf),
  ]

  if (genres.length > 0) {
    parts.push(`ジャンル: ${genres.join('・')}`)
  }

  if (terms.kind) {
    parts.push(
      SEARCH_KIND_OPTIONS.find((option) => option.value === terms.kind)
        ?.label ?? terms.kind,
    )
  }

  if (terms.days.length > 0) {
    const days = SEARCH_DAY_OPTIONS.filter((option) =>
      terms.days.includes(option.value),
    ).map((option) => option.short)

    parts.push(`曜日: ${days.join('・')}`)
  }

  if (terms.marks.length > 0) {
    parts.push(`番組マーク: ${markLabelsOf(terms.marks)}`)
  }

  if (terms.excludedMarks.length > 0) {
    parts.push(`除外する番組マーク: ${markLabelsOf(terms.excludedMarks)}`)
  }

  if (terms.from || terms.to) {
    parts.push(`期間: ${rulePeriodLabelOf(terms.from, terms.to, now)}`)
  }

  parts.push(
    terms.channels.length === 0
      ? 'すべてのチャンネル'
      : terms.channels.length === 1
        ? channelNameOf(terms.channels[0])
        : `${terms.channels.length} チャンネル`,
  )

  return parts
}

export interface ExclusionPart {
  label: string
  count: number
}

export function exclusionPartsOf(excluded: {
  shadows: number
  moved: number
}): ExclusionPart[] {
  return [
    { label: '同時放送', count: excluded.shadows },
    { label: '移動', count: excluded.moved },
  ].filter((part) => part.count > 0)
}

export interface RuleApplicationPart {
  label: string
  count: number
}

interface RuleApplicationCounts {
  made: number
  withdrawn: number
  refused: number
  turnedOff: number
  faulted: number
}

export function ruleApplicationPartsOf(
  applied: RuleApplicationCounts,
): RuleApplicationPart[] {
  return [
    { label: '新しく作られた予約', count: applied.made },
    ...[
      { label: '引っ込んだ予約', count: applied.withdrawn },
      { label: '作成できなかった予約', count: applied.refused },
      { label: '条件を読めず無効にしたルール', count: applied.turnedOff },
      { label: '調べられなかったルール', count: applied.faulted },
    ].filter((part) => part.count > 0),
  ]
}

export function ruleApplicationFellShort(
  applied: RuleApplicationCounts,
): boolean {
  return applied.refused + applied.turnedOff + applied.faulted > 0
}

export type HitVerdict = 'take' | 'contended' | 'reserved' | 'shadow'

export type SaidVerdict = Exclude<HitVerdict, 'reserved'>

export const HIT_VERDICT_WORDS: Record<SaidVerdict, string> = {
  take: '録る',
  contended: '録る・競合',
  shadow: '録らない(同じ放送の別の局)',
}

export type HitJudging =
  | { state: 'waiting' }
  | { state: 'unread' }
  | { state: 'ok'; verdicts: Readonly<Record<string, HitVerdict>> }

export const HIT_VERDICT_UNREAD = '判定できません'

export function verdictsOfTakes(
  takes: readonly RuleTake[],
): Record<string, HitVerdict> {
  return Object.fromEntries(
    takes.map((take): [string, HitVerdict] => [take.id, verdictOfTake(take)]),
  )
}

function verdictOfTake(take: RuleTake): HitVerdict {
  if (take.alreadyReserved) {
    return 'reserved'
  }

  if (take.excludedAsShadow) {
    return 'shadow'
  }

  return take.verdict === 'contended' ? 'contended' : 'take'
}

export type AskedRule<R> =
  { state: 'new' } | { state: 'editing'; rule: R } | { state: 'unread' }

export const RULE_UNREAD =
  'ルールを読めなかったため、このルールは保存できません。開き直してください。'

export function ruleOfAsked<R extends { id: string }>(
  asked: string | undefined,
  read: readonly R[] | undefined,
): AskedRule<R> {
  if (asked === undefined) {
    return { state: 'new' }
  }

  if (read === undefined) {
    return { state: 'unread' }
  }

  const rule = read.find((one) => one.id === asked)

  return rule ? { state: 'editing', rule } : { state: 'new' }
}
