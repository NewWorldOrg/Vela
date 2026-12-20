import { TRY_AGAIN_LATER, couldNot } from '@/lib/try-again'
import { formatMoment, formatMomentSpan, formatMomentUntil } from '@/lib/format'
import { broadcastDateOf, windowStartOf } from '@/lib/guide'
import type { RuleConditionBeyond, RuleMark, RuleTerms } from '@/lib/rules'
import { RULE_MARK_OPTIONS, ruleMarksInOrder } from '@/lib/rules'
import {
  SEARCH_DAY_OPTIONS,
  SEARCH_DEFAULT_FIELDS,
  SEARCH_GENRE_OPTIONS,
  SEARCH_KIND_OPTIONS,
  namesAChannel,
  readSearchCondition,
  searchDaysInOrder,
  searchTermsOf,
} from '@/lib/search-condition'
import {
  SEARCH_NARROWS_NOTHING,
  SEARCH_PREVIEW_UNREAD,
} from '@/lib/search-preview'
import type { SearchDay } from '@/lib/search-condition'
import { subgenreOfValue } from '@/lib/subgenres'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import type { GuideChannel } from '@/repository/programs'
import { fetchServiceChannels } from '@/repository/programs'
import {
  SEARCH_FIELDS_OF,
  SEARCH_SYSTEM_OF_KIND,
  toInt,
} from '@/repository/programmes'
import type { AllocationVerdict } from '@/repository/reservations'
import { whatItSaid } from '@/repository/said'

type RuleResponder = components['schemas']['RuleResponder']
type RulePreviewResponder = components['schemas']['RulePreviewResponder']
type RulePreviewTakeResponder =
  components['schemas']['RulePreviewTakeResponder']
type RuleImpactResponder = components['schemas']['RuleImpactResponder']
type RuleApplicationResponder =
  components['schemas']['RuleApplicationResponder']
type RuleApplicationRefusedResponder =
  components['schemas']['RuleApplicationRefusedResponder']

export type { RuleTerms }

export interface Rule {
  id: string
  name: string
  terms: RuleTerms
  priority: number
  enabled: boolean
  marginBeforeSeconds: number
  marginAfterSeconds: number
  encodeWhenRecorded: boolean
  createdAt: string
}

export interface RuleDraft {
  name: string
  terms: RuleTerms
  priority: number
  enabled: boolean
  marginBeforeSeconds: number
  marginAfterSeconds: number
  encodeWhenRecorded: boolean
}

export interface RulesResult {
  items: Rule[]
  total: number
}

export interface RuleTake {
  id: string
  whenLabel: string
  channelName: string
  channelNo?: string
  title: string
  alreadyReserved: boolean
  verdict?: AllocationVerdict
  excludedAsShadow: boolean
}

export interface RuleExclusion {
  shadows: number
  moved: number
}

export interface RulePreview {
  takes: RuleTake[]
  matched: number
  making: number
  alreadyReserved: number
  contended: number
  excluded: RuleExclusion
}

export interface RuleImpact {
  making: number
  withdrawing: number
  sweeping: number
  changingHands: number
  excluded: RuleExclusion
}

export interface RuleApplication {
  read: number
  made: number
  refused: number
  withdrawn: number
  turnedOff: number
  faulted: number
  excludedAsMoved: number
}

export interface RuleRetirement {
  withdrawn: number
  swept: number
}

export type RuleWrite<T> =
  | { state: 'ok'; data: T }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

const UNREADABLE = 'ルールを読めませんでした'

const KEYWORD = 'keyword'

const EXCLUDE = 'exclude'

const FIELDS = 'fields'

const GENRE = 'genre'

const TYPE = 'type'

const CHANNEL = 'channel'

const SUBGENRE = 'subgenre'

const DAY = 'day'

const MARK = 'mark'

const EXCLUDE_MARK = 'excludeMark'

const FROM = 'from'

const TO = 'to'

const READ_BY_THE_SCREEN = [
  KEYWORD,
  EXCLUDE,
  FIELDS,
  GENRE,
  TYPE,
  CHANNEL,
  SUBGENRE,
  DAY,
  MARK,
  EXCLUDE_MARK,
  FROM,
  TO,
]

const ONE_OF_A_KIND = [KEYWORD, EXCLUDE, FIELDS, TYPE, FROM, TO]

const A_DAY_MS = 24 * 60 * 60 * 1000

const END_UNDECIDED = '終了未定'

const WRITTEN_WRONG_TO_SAVE =
  'ルール名と条件が揃っていないため、保存できませんでした。ルール名は 1 文字以上、条件は 1 つ以上必要です。'

const GONE = 'このルールは残っていないため、'

const CANNOT_COUNT_TUNERS =
  'チューナーの空きを数えられないため、一致を見られませんでした。時間をおいてからもう一度お試しください。'

export function ruleQueryOf(terms: RuleTerms): string {
  const params = new URLSearchParams()

  if (terms.q) {
    params.set(KEYWORD, terms.q)
  }

  if (terms.exclude) {
    params.set(EXCLUDE, terms.exclude)
  }

  if (terms.fields !== SEARCH_DEFAULT_FIELDS) {
    for (const field of SEARCH_FIELDS_OF[terms.fields]) {
      params.append(FIELDS, field)
    }
  }

  for (const genre of terms.genres) {
    const option = SEARCH_GENRE_OPTIONS.find((one) => one.value === genre)

    if (option) {
      params.append(GENRE, String(option.kind))
    }
  }

  if (terms.kind) {
    params.set(TYPE, SEARCH_SYSTEM_OF_KIND[terms.kind])
  }

  for (const channel of terms.channels) {
    params.append(CHANNEL, channel)
  }

  for (const subgenre of terms.subgenres) {
    params.append(SUBGENRE, subgenre)
  }

  for (const day of terms.days) {
    params.append(DAY, `${day[0].toUpperCase()}${day.slice(1)}`)
  }

  for (const mark of terms.marks) {
    params.append(MARK, mark)
  }

  for (const mark of terms.excludedMarks) {
    params.append(EXCLUDE_MARK, mark)
  }

  if (terms.from) {
    params.set(FROM, windowStartOf(terms.from).toISOString())
  }

  if (terms.to) {
    params.set(
      TO,
      new Date(windowStartOf(terms.to).getTime() + A_DAY_MS).toISOString(),
    )
  }

  for (const [name, value] of terms.beyond) {
    if (!ONE_OF_A_KIND.includes(name) || !params.has(name)) {
      params.append(name, value)
    }
  }

  return params.toString()
}

export function ruleTermsOf(query: string): RuleTerms {
  const params = new URLSearchParams(query)
  const beyond: RuleConditionBeyond[] = [...params].filter(
    ([name]) => !READ_BY_THE_SCREEN.includes(name),
  )
  const every = <T>(name: string, read: (value: string) => T | undefined) =>
    readOrCarried(name, params.getAll(name), read, beyond)
  const first = <T>(name: string, read: (value: string) => T | undefined) =>
    readOrCarried(name, params.getAll(name).slice(0, 1), read, beyond)[0]
  const fields = params.getAll(FIELDS)
  const readable = fields.every((one) => fieldOf(one) !== undefined)

  if (!readable) {
    beyond.push(...fields.map((one): RuleConditionBeyond => [FIELDS, one]))
  }

  return {
    ...searchTermsOf(
      readSearchCondition({
        q: params.get(KEYWORD) ?? undefined,
        exclude: params.get(EXCLUDE) ?? undefined,
        fields: readable ? fieldsOf(fields) : undefined,
        genre: every(GENRE, genreOf),
        type: first(TYPE, kindOf),
        channel: every(CHANNEL, channelOf).join(','),
        from: first(FROM, (value) => broadcastDayAt(value, 0)),
        to: first(TO, (value) => broadcastDayAt(value, A_DAY_MS)),
      }),
    ),
    subgenres: [...new Set(every(SUBGENRE, subgenreOf))],
    days: searchDaysInOrder(every(DAY, dayOf)),
    marks: ruleMarksInOrder(every(MARK, markOf)),
    excludedMarks: ruleMarksInOrder(every(EXCLUDE_MARK, markOf)),
    beyond,
  }
}

function readOrCarried<T>(
  name: string,
  values: string[],
  read: (value: string) => T | undefined,
  beyond: RuleConditionBeyond[],
): T[] {
  const kept: T[] = []

  for (const value of values) {
    const one = read(value)

    if (one === undefined) {
      beyond.push([name, value])
    } else {
      kept.push(one)
    }
  }

  return kept
}

function fieldOf(named: string): 'title' | 'description' | undefined {
  const wanted = named.toLowerCase()

  return wanted === 'title' || wanted === 'description' ? wanted : undefined
}

function fieldsOf(named: string[]): string | undefined {
  const wanted = named.map(fieldOf)
  const title = wanted.includes('title')
  const description = wanted.includes('description')

  if (title && !description) {
    return 'title'
  }

  if (description && !title) {
    return 'description'
  }

  return undefined
}

function genreOf(named: string): string | undefined {
  return SEARCH_GENRE_OPTIONS.find(
    (offered) => String(offered.kind) === named.trim(),
  )?.value
}

function kindOf(named: string): string | undefined {
  return SEARCH_KIND_OPTIONS.find(
    (option) =>
      SEARCH_SYSTEM_OF_KIND[option.value].toLowerCase() ===
      named.trim().toLowerCase(),
  )?.value
}

function channelOf(named: string): string | undefined {
  return namesAChannel(named) ? named.trim() : undefined
}

function subgenreOf(named: string): string | undefined {
  const [kind, sort, ...rest] = named.split('-').map((part) => part.trim())

  if (rest.length > 0 || !/^\d+$/.test(kind) || !/^\d+$/.test(sort ?? '')) {
    return undefined
  }

  return subgenreOfValue(`${Number(kind)}-${Number(sort)}`)?.value
}

function dayOf(named: string): SearchDay | undefined {
  return SEARCH_DAY_OPTIONS.find(
    (option) => option.value === named.trim().toLowerCase(),
  )?.value
}

function markOf(named: string): RuleMark | undefined {
  return RULE_MARK_OPTIONS.find(
    (option) => option.value.toLowerCase() === named.trim().toLowerCase(),
  )?.value
}

function broadcastDayAt(named: string, past: number): string | undefined {
  const at = new Date(named.trim()).getTime()

  if (Number.isNaN(at)) {
    return undefined
  }

  const date = broadcastDateOf(new Date(at - past))

  return windowStartOf(date).getTime() + past === at ? date : undefined
}

export async function listRules(): Promise<RulesResult> {
  const { data, error } = await carinaClient().GET('/api/rules')

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return {
    items: data.data.rules.map(toRule),
    total: toInt(data.data.total),
  }
}

export async function ruleNames(): Promise<Map<string, string>> {
  const { items } = await listRules()

  return new Map(items.map((rule) => [rule.id, rule.name]))
}

export async function createRule(draft: RuleDraft): Promise<RuleWrite<Rule>> {
  const { data, response } = await carinaClient().POST('/api/rules', {
    body: bodyOf(draft),
  })

  return toWrite(
    response,
    () => toRule(data!.data!),
    { 400: WRITTEN_WRONG_TO_SAVE },
    'ルールを保存できませんでした。',
  )
}

export async function replaceRule(
  id: string,
  draft: RuleDraft,
): Promise<RuleWrite<Rule>> {
  const { data, response } = await carinaClient().PUT('/api/rules/{id}', {
    params: { path: { id } },
    body: bodyOf(draft),
  })

  return toWrite(
    response,
    () => toRule(data!.data!),
    { 400: WRITTEN_WRONG_TO_SAVE, 404: `${GONE}保存できませんでした。` },
    'ルールを保存できませんでした。',
  )
}

export async function switchRule(
  id: string,
  enabled: boolean,
): Promise<RuleWrite<number>> {
  const { data, response } = await carinaClient().PATCH(
    '/api/rules/{id}/enabled',
    { params: { path: { id } }, body: { enabled } },
  )

  return toWrite(
    response,
    () => toInt(data!.data!.withdrawn),
    { 404: `${GONE}切り替えられませんでした。` },
    'ルールを切り替えられませんでした。',
  )
}

export async function deleteRule(
  id: string,
): Promise<RuleWrite<RuleRetirement>> {
  const { data, response } = await carinaClient().DELETE('/api/rules/{id}', {
    params: { path: { id } },
  })

  return toWrite(
    response,
    () => ({
      withdrawn: toInt(data!.data!.withdrawn),
      swept: toInt(data!.data!.swept),
    }),
    { 404: `${GONE}削除できませんでした。` },
    'ルールを削除できませんでした。',
  )
}

export async function previewRule(
  draft: RuleDraft,
  id?: string,
): Promise<RuleWrite<RulePreview>> {
  const [{ data, response }, known] = await Promise.all([
    carinaClient().POST('/api/rules/preview', { body: draftBodyOf(draft, id) }),
    fetchServiceChannels(),
  ])

  return toWrite(
    response,
    () => toPreview(data!.data!, known),
    {
      400: SEARCH_NARROWS_NOTHING,
      404: `${GONE}一致を見られませんでした。`,
      503: CANNOT_COUNT_TUNERS,
    },
    SEARCH_PREVIEW_UNREAD,
  )
}

export async function impactOfRule(
  draft: RuleDraft,
  id?: string,
): Promise<RuleWrite<RuleImpact>> {
  const { data, response } = await carinaClient().POST('/api/rules/impact', {
    body: draftBodyOf(draft, id),
  })

  return toWrite(
    response,
    () => toImpact(data!.data!),
    {
      400: '条件が絞り込みになっていないため、影響を数えられませんでした。条件を 1 つ以上指定してください。',
      404: `${GONE}影響を数えられませんでした。`,
      503: 'チューナーの空きを数えられないため、影響を数えられませんでした。時間をおいてからもう一度お試しください。',
    },
    '影響を数えられませんでした。',
  )
}

export async function applyRulesNow(
  id: string,
): Promise<RuleWrite<RuleApplication>> {
  const { data, error, response } = await carinaClient().POST(
    '/api/rules/{id}/apply-now',
    { params: { path: { id } } },
  )

  if (response.status === 409) {
    return {
      state: 'rejected',
      message: refusedBecause(
        error?.data as RuleApplicationRefusedResponder | null | undefined,
      ),
    }
  }

  return toWrite(
    response,
    () => toApplication(data!.data as RuleApplicationResponder),
    {},
    'ルールを適用できませんでした。',
  )
}

function refusedBecause(
  refusal: RuleApplicationRefusedResponder | null | undefined,
): string {
  if (refusal?.refusal === 'tooSoonAfterTheLastOne') {
    const again = refusal.notBefore
      ? `${formatMoment(minuteAfter(refusal.notBefore))} 以降にもう一度お試しください。`
      : TRY_AGAIN_LATER

    return `前回の適用から間隔が空いていないため、適用できませんでした。${again}`
  }

  return 'ルールの適用がすでに実行中のため、適用できませんでした。'
}

function minuteAfter(at: string): number {
  const A_MINUTE_MS = 60 * 1000

  return Math.ceil(new Date(at).getTime() / A_MINUTE_MS) * A_MINUTE_MS
}

function bodyOf(draft: RuleDraft) {
  return {
    name: draft.name.trim(),
    query: ruleQueryOf(draft.terms),
    priority: draft.priority,
    enabled: draft.enabled,
    marginBeforeSeconds: draft.marginBeforeSeconds,
    marginAfterSeconds: draft.marginAfterSeconds,
    encodeWhenRecorded: draft.encodeWhenRecorded,
  }
}

function draftBodyOf(draft: RuleDraft, id?: string) {
  return {
    ruleId: id,
    query: ruleQueryOf(draft.terms),
    priority: draft.priority,
    marginBeforeSeconds: draft.marginBeforeSeconds,
    marginAfterSeconds: draft.marginAfterSeconds,
  }
}

function toWrite<T>(
  response: Response,
  read: () => T,
  refusals: Partial<Record<number, string>>,
  fallback: string,
): RuleWrite<T> {
  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  const refusal = refusals[response.status]

  if (refusal !== undefined) {
    return { state: 'rejected', message: refusal }
  }

  if (!response.ok) {
    return { state: 'rejected', message: couldNot(fallback) }
  }

  return { state: 'ok', data: read() }
}

function toRule(rule: RuleResponder): Rule {
  return {
    id: rule.id,
    name: rule.name,
    terms: ruleTermsOf(rule.query),
    priority: toInt(rule.priority),
    enabled: rule.enabled,
    marginBeforeSeconds: toInt(rule.marginBeforeSeconds),
    marginAfterSeconds: toInt(rule.marginAfterSeconds),
    encodeWhenRecorded: rule.encodeWhenRecorded,
    createdAt: rule.createdAt,
  }
}

function toPreview(
  preview: RulePreviewResponder,
  known: GuideChannel[],
): RulePreview {
  const takes = [...preview.takes].sort(
    (left, right) =>
      new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime(),
  )

  return {
    takes: takes.map((take) => toTake(take, known)),
    matched: toInt(preview.matched),
    making: toInt(preview.making),
    alreadyReserved: toInt(preview.alreadyReserved),
    contended: toInt(preview.contended),
    excluded: {
      shadows: toInt(preview.excludedAsShadows),
      moved: toInt(preview.excludedAsMoved),
    },
  }
}

function toTake(
  take: RulePreviewTakeResponder,
  known: GuideChannel[],
): RuleTake {
  const key = `${toInt(take.networkId)}-${toInt(take.serviceId)}`
  const channel = known.find((one) => one.id === key)

  return {
    id: take.programme,
    whenLabel: take.endsAt
      ? formatMomentSpan(take.startsAt, take.endsAt)
      : formatMomentUntil(take.startsAt, END_UNDECIDED),
    channelName: channel?.name || key,
    channelNo: channel?.no,
    title: take.name,
    alreadyReserved: take.alreadyReserved,
    verdict: take.verdict ?? undefined,
    excludedAsShadow: take.excludedAsShadow,
  }
}

function toImpact(impact: RuleImpactResponder): RuleImpact {
  return {
    making: toInt(impact.making),
    withdrawing: toInt(impact.withdrawing),
    sweeping: toInt(impact.sweeping),
    changingHands: toInt(impact.changingHands),
    excluded: {
      shadows: toInt(impact.excludedAsShadows),
      moved: toInt(impact.excludedAsMoved),
    },
  }
}

function toApplication(run: RuleApplicationResponder): RuleApplication {
  return {
    read: toInt(run.read),
    made: toInt(run.made),
    refused: toInt(run.refused),
    withdrawn: toInt(run.withdrawn),
    turnedOff: toInt(run.turnedOff),
    faulted: toInt(run.faulted),
    excludedAsMoved: toInt(run.excludedAsMoved),
  }
}
