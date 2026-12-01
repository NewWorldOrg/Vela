import { formatClock, formatMoment, formatRecentMoment } from '@/lib/format'
import {
  NOT_YET_IN_THIS_BUILD,
  shapeFor,
  wordFor,
} from '@/lib/not-yet-in-this-build'

export type WebhookKind = 'slack' | 'discord'

export type DestinationKind = WebhookKind | 'webPush'

export type CarinaDestinationKind = WebhookKind | 'push'

export type DeliveryFailure =
  | 'timedOut'
  | 'rateLimited'
  | 'serverFailed'
  | 'unreachable'
  | 'rejected'
  | 'destinationDisabled'
  | 'unreadable'
  | 'tooOld'
  | 'tlsFailed'

export interface NotificationDestination {
  id: string
  name: string
  kind: DestinationKind
  tail?: string
  fingerprint?: string
  enabled: boolean
  readable: boolean
  lastResultAt?: string
  lastFailure?: DeliveryFailure
}

export type NotificationEvent =
  | 'recordingStarted'
  | 'recordingCompleted'
  | 'recordingTruncated'
  | 'recordingFailed'
  | 'encodeStarted'
  | 'encodeCompleted'
  | 'encodeFailed'
  | 'reservationCompeting'
  | 'reservationMissed'
  | 'programmeMoved'
  | 'qualityIncidentDetected'
  | 'qualityIncidentResolved'
  | 'deviceDisconnected'

export type NoticeKind =
  | NotificationEvent
  | 'programmeStarting'
  | 'watchedProgrammeMoved'
  | 'watchedProgrammeGone'

export interface NotificationRuleSet {
  id: string
  name: string
  enabled: boolean
  events: NotificationEvent[]
  destinations: string[]
}

export type RuleSetDraft = Omit<NotificationRuleSet, 'id'>

export interface WebhookDraft {
  name: string
  url: string
}

export interface DestinationRevision {
  name: string
  enabled: boolean
  url?: string
}

export type DeliveryState = 'queued' | 'sent' | 'failed' | 'givenUp'

export interface NotificationDelivery {
  id: string
  kind: NoticeKind
  occurredAt: string
  destinationId: string
  state: DeliveryState
  failure?: DeliveryFailure
}

export const LEADS = [0, 1, 3, 5, 10] as const

export type LeadMinutes = (typeof LEADS)[number]

export interface NotificationSettings {
  notifyLeadMinutes: LeadMinutes
  publicOriginKnown: boolean
}

export interface NotificationsScreen {
  settings: NotificationSettings
  destinations: NotificationDestination[]
  ruleSets: NotificationRuleSet[]
  deliveries: NotificationDelivery[]
  nextDeliveries: Record<string, string>
}

export interface DeliveryPage {
  deliveries: NotificationDelivery[]
  next?: string
}

export type DeliveryPageRead =
  | ({ state: 'ok' } & DeliveryPage)
  | { state: 'unauthenticated' }
  | { state: 'unread'; message: string }

export interface DeliveryLog {
  rows: NotificationDelivery[]
  next: Readonly<Record<string, string>>
}

export interface DeliveryPageAsked {
  destinationId: string
  after: string
}

export interface ProgrammeWatch {
  id: string
  leadMinutes: LeadMinutes
}

export interface WatchedProgramme extends ProgrammeWatch {
  title: string
  channelName: string
  startAt: string
  endAt: string
  destinationNames: string[]
}

export interface WatchDraft {
  leadMinutes: LeadMinutes
  destinations: string[]
}

export interface WatchOffer {
  leadMinutes: LeadMinutes
  destinations: Pick<NotificationDestination, 'id' | 'name'>[]
}

export interface WriteRefusal {
  state: 'rejected'
  message: string
  unreached?: true
  gone?: true
}

export type NotificationWrite =
  { state: 'ok' } | { state: 'unauthenticated' } | WriteRefusal

export type WatchWrite =
  | { state: 'ok'; watch: ProgrammeWatch }
  | { state: 'unauthenticated' }
  | WriteRefusal

export function wasAnswered(
  result: NotificationWrite | WatchWrite | TestSending,
): boolean {
  return !(result.state === 'rejected' && result.unreached === true)
}

export function saidOfTheGone(result: NotificationWrite): string | undefined {
  return result.state === 'rejected' && result.gone ? result.message : undefined
}

export type AmongWatches<T> =
  { own: T; watch?: undefined } | { own?: undefined; watch: WatchedProgramme }

export function amongWatches<T>(
  own: readonly T[],
  startOf: (one: T) => string | undefined,
  watches: readonly WatchedProgramme[],
): AmongWatches<T>[] {
  const waiting = [...watches].sort(
    (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
  )
  const among: AmongWatches<T>[] = []
  let next = 0

  for (const one of own) {
    const start = startOf(one)

    while (
      start !== undefined &&
      next < waiting.length &&
      Date.parse(waiting[next].startAt) < Date.parse(start)
    ) {
      among.push({ watch: waiting[next] })
      next += 1
    }

    among.push({ own: one })
  }

  return [...among, ...waiting.slice(next).map((watch) => ({ watch }))]
}

export interface WaitingNotices {
  watches: WatchedProgramme[]
  onCancel: (id: string) => Promise<NotificationWrite>
}

export interface Noticing {
  offer?: WatchOffer
  onWatch: (programmeId: string, draft: WatchDraft) => Promise<WatchWrite>
  onUnwatch: (watchId: string) => Promise<NotificationWrite>
}

export type TestSending =
  | { state: 'ok'; delivered: boolean; failure?: DeliveryFailure }
  | { state: 'unauthenticated' }
  | WriteRefusal

export type BrowserPermission = 'default' | 'granted' | 'denied'

export const RULE_SETS_AT_MOST = 20

export const KIND_LABEL: Record<DestinationKind, string> = {
  slack: 'Slack',
  discord: 'Discord',
  webPush: 'Web Push',
}

const KIND_OF: Record<CarinaDestinationKind, DestinationKind> = {
  slack: 'slack',
  discord: 'discord',
  push: 'webPush',
}

export function destinationKindOf(
  kind: CarinaDestinationKind,
): DestinationKind {
  return shapeFor(KIND_OF, kind, kind as DestinationKind)
}

export const FAILURE_LABEL: Record<DeliveryFailure, string> = {
  timedOut: '時間切れ',
  rateLimited: '回数の上限',
  serverFailed: '送り先の障害',
  unreachable: 'つながらない',
  rejected: '断られた',
  destinationDisabled: '送り先が無効',
  unreadable: '開けない',
  tooOld: '古くなった',
  tlsFailed: '暗号化の失敗',
}

const WORTH_ANOTHER_TRY: ReadonlySet<DeliveryFailure> = new Set([
  'timedOut',
  'rateLimited',
  'serverFailed',
  'unreachable',
  'tlsFailed',
])

const SLACK_HOST = 'hooks.slack.com'

const DISCORD_HOSTS = new Set(['discord.com', 'discordapp.com'])

const DISCORD_PATH = '/api/webhooks/'

export function webhookKindOf(address: string): WebhookKind | undefined {
  let url: URL

  try {
    url = new URL(address.trim())
  } catch {
    return undefined
  }

  if (
    url.protocol !== 'https:' ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== ''
  ) {
    return undefined
  }

  if (url.hostname === SLACK_HOST) {
    return 'slack'
  }

  return DISCORD_HOSTS.has(url.hostname) &&
    url.pathname.startsWith(DISCORD_PATH)
    ? 'discord'
    : undefined
}

export interface AddressReading {
  kind?: WebhookKind
  refused: boolean
}

export function readAddress(address: string): AddressReading {
  if (address.trim() === '') {
    return { refused: false }
  }

  const kind = webhookKindOf(address)

  return { kind, refused: kind === undefined }
}

export function registeringAs(kind: WebhookKind): string {
  return `${KIND_LABEL[kind]} として登録します`
}

export function tailOf(tail: string): string {
  return `…${tail}`
}

export interface EventGroup {
  name: string
  prefix: string
  events: { event: NotificationEvent; label: string }[]
}

export const EVENT_GROUPS: EventGroup[] = [
  {
    name: '録画',
    prefix: '録画の',
    events: [
      { event: 'recordingStarted', label: '開始' },
      { event: 'recordingCompleted', label: '完了' },
      { event: 'recordingTruncated', label: '欠け' },
      { event: 'recordingFailed', label: '失敗' },
    ],
  },
  {
    name: 'エンコード',
    prefix: 'エンコードの',
    events: [
      { event: 'encodeStarted', label: '開始' },
      { event: 'encodeCompleted', label: '完了' },
      { event: 'encodeFailed', label: '失敗' },
    ],
  },
  {
    name: '予約',
    prefix: '',
    events: [
      { event: 'reservationCompeting', label: '競合' },
      { event: 'reservationMissed', label: '取り逃し' },
      { event: 'programmeMoved', label: '番組の移動' },
    ],
  },
  {
    name: '品質',
    prefix: '',
    events: [
      { event: 'qualityIncidentDetected', label: '異常の発生' },
      { event: 'qualityIncidentResolved', label: '解消' },
    ],
  },
  {
    name: '機器',
    prefix: '',
    events: [{ event: 'deviceDisconnected', label: '切断' }],
  },
]

export const NO_EVENTS = 'なし'

export function eventsSummary(events: readonly NotificationEvent[]): string {
  const chosen = new Set(events)
  const said = EVENT_GROUPS.flatMap((group) => {
    const labels = group.events
      .filter(({ event }) => chosen.has(event))
      .map(({ label }) => label)

    return labels.length === 0 ? [] : [`${group.prefix}${labels.join('・')}`]
  })

  return said.length === 0 ? NO_EVENTS : said.join(' · ')
}

export const EVENT_LABEL: Record<NoticeKind, string> = {
  recordingStarted: '録画の開始',
  recordingCompleted: '録画の完了',
  recordingTruncated: '録画の欠け',
  recordingFailed: '録画の失敗',
  encodeStarted: 'エンコードの開始',
  encodeCompleted: 'エンコードの完了',
  encodeFailed: 'エンコードの失敗',
  reservationCompeting: '予約の競合',
  reservationMissed: '予約の取り逃し',
  programmeMoved: '番組の移動',
  qualityIncidentDetected: '品質の異常の発生',
  qualityIncidentResolved: '品質の異常の解消',
  deviceDisconnected: '機器の切断',
  programmeStarting: '放送開始',
  watchedProgrammeMoved: '放送時刻の変更',
  watchedProgrammeGone: '放送の取り消し',
}

export function eventLabelOf(event: NoticeKind): string {
  return wordFor(EVENT_LABEL, event)
}

export function leadLabel(lead: LeadMinutes): string {
  return lead === 0 ? '開始時' : `${lead} 分前`
}

export function leadChipWords(lead: LeadMinutes): string {
  return lead === 0 ? '開始時に通知' : `開始 ${lead} 分前に通知`
}

export function leadToastWords(lead: LeadMinutes): string {
  return lead === 0 ? '開始時に通知します' : `開始の ${lead} 分前に通知します`
}

export function watchLine(
  watch: Pick<
    WatchedProgramme,
    'channelName' | 'leadMinutes' | 'destinationNames'
  >,
): string {
  return [
    watch.channelName,
    leadLabel(watch.leadMinutes),
    watch.destinationNames.join('・'),
  ]
    .filter(Boolean)
    .join(' · ')
}

export function yetToStart(
  program: { startMin: number },
  nowMin: number | undefined,
  day: string,
  today: string | undefined,
): boolean {
  if (nowMin !== undefined) {
    return program.startMin > nowMin
  }

  return today !== undefined && day > today
}

export function isLead(value: number): value is LeadMinutes {
  return (LEADS as readonly number[]).includes(value)
}

export type Verdict = 'ok' | 'warn' | 'err' | 'calm'

export interface Said {
  verdict: Verdict
  words: string
  why?: string
}

export function failureWord(
  failure: DeliveryFailure | undefined,
): string | undefined {
  return failure === undefined ? undefined : wordFor(FAILURE_LABEL, failure)
}

export function lastResultSaid(
  destination: Pick<
    NotificationDestination,
    'readable' | 'lastResultAt' | 'lastFailure'
  >,
  now: number = Date.now(),
): Said | undefined {
  const { readable, lastResultAt, lastFailure } = destination

  if (!readable) {
    return { verdict: 'err', words: FAILURE_LABEL.unreadable }
  }

  if (lastResultAt === undefined) {
    return undefined
  }

  if (lastFailure === undefined) {
    return {
      verdict: 'ok',
      words: `届いた ${formatRecentMoment(lastResultAt, now)}`,
    }
  }

  const retried = WORTH_ANOTHER_TRY.has(lastFailure)

  return {
    verdict: retried ? 'warn' : 'err',
    words: retried ? '届いていない' : '届かなかった',
    why: failureWord(lastFailure),
  }
}

const DELIVERY_SAID: Record<DeliveryState, Said> = {
  queued: { verdict: 'calm', words: '送信待ち' },
  sent: { verdict: 'ok', words: '届いた' },
  failed: { verdict: 'warn', words: '送り直し中' },
  givenUp: { verdict: 'err', words: '届かなかった' },
}

const UNKNOWN_STATE: Said = { verdict: 'calm', words: NOT_YET_IN_THIS_BUILD }

export function deliverySaid(delivery: NotificationDelivery): Said {
  const said = shapeFor(DELIVERY_SAID, delivery.state, UNKNOWN_STATE)

  return said.verdict === 'warn' || said.verdict === 'err'
    ? { ...said, why: failureWord(delivery.failure) }
    : said
}

export function testSaid(sending: Extract<TestSending, { state: 'ok' }>): Said {
  return sending.delivered
    ? { verdict: 'ok', words: '届いた' }
    : {
        verdict: 'err',
        words: '届かなかった',
        why: failureWord(sending.failure),
      }
}

export function withWhy(said: Said): string {
  return said.why === undefined ? said.words : `${said.words} · ${said.why}`
}

export function deliveryMoment(at: string, now: number = Date.now()): string {
  return formatMoment(at, now)
}

export function deliveryClock(at: string): string {
  return formatClock(new Date(at).getTime())
}

export function ruleSetsFull(count: number): boolean {
  return count >= RULE_SETS_AT_MOST
}

export const NAME_LONGEST = 64

export function nameFits(name: string): boolean {
  const trimmed = name.trim()

  return trimmed.length > 0 && [...trimmed].length <= NAME_LONGEST
}

export function ruleSetsGoingWith<
  T extends Pick<NotificationRuleSet, 'destinations'>,
>(destinationId: string, ruleSets: readonly T[]): T[] {
  return ruleSets.filter(
    ({ destinations }) =>
      destinations.length > 0 &&
      destinations.every((one) => one === destinationId),
  )
}

export function goingToo(names: readonly string[]): string | undefined {
  return names.length === 0
    ? undefined
    : `ルールセット${names.map((name) => `「${name}」`).join('')}も削除します。`
}

export const DELIVERIES_SHOWN = 50

export const DELIVERIES_UNREAD = '続きを読めませんでした'

export function newestFirst(
  deliveries: readonly NotificationDelivery[],
): NotificationDelivery[] {
  return [...deliveries].sort(
    (one, other) => Date.parse(other.occurredAt) - Date.parse(one.occurredAt),
  )
}

export function narrowedTo(
  destinations: readonly Pick<NotificationDestination, 'id'>[],
  chosen: string | undefined,
): string | undefined {
  return destinations.some(({ id }) => id === chosen) ? chosen : undefined
}

export function deliveryLogOf(
  screen: Pick<NotificationsScreen, 'deliveries' | 'nextDeliveries'>,
): DeliveryLog {
  return { rows: screen.deliveries, next: screen.nextDeliveries }
}

export function withDeliveryPage(
  log: DeliveryLog,
  destinationId: string,
  page: DeliveryPage,
): DeliveryLog {
  const held = new Set(log.rows.map(({ id }) => id))
  const rest = Object.fromEntries(
    Object.entries(log.next).filter(([id]) => id !== destinationId),
  )

  return {
    rows: newestFirst([
      ...log.rows,
      ...page.deliveries.filter(({ id }) => !held.has(id)),
    ]),
    next:
      page.next === undefined ? rest : { ...rest, [destinationId]: page.next },
  }
}

function oldestReadOf(log: DeliveryLog, destinationId: string): number {
  return log.rows.reduce(
    (oldest, one) =>
      one.destinationId === destinationId
        ? Math.min(oldest, Date.parse(one.occurredAt))
        : oldest,
    Infinity,
  )
}

function edgesOf(log: DeliveryLog): [string, number][] {
  return Object.keys(log.next).map((id) => [id, oldestReadOf(log, id)])
}

export function deliveriesShown(
  log: DeliveryLog,
  destinationId: string | undefined,
): NotificationDelivery[] {
  if (destinationId !== undefined) {
    return log.rows.filter((one) => one.destinationId === destinationId)
  }

  const edges = edgesOf(log)
  const hidden = log.rows.findIndex((one) =>
    edges.some(
      ([id, edge]) =>
        id !== one.destinationId && Date.parse(one.occurredAt) <= edge,
    ),
  )

  return hidden < 0 ? log.rows : log.rows.slice(0, hidden)
}

export function deliveryPageToRead(
  log: DeliveryLog,
  destinationId: string | undefined,
): DeliveryPageAsked | undefined {
  const reading =
    destinationId ??
    edgesOf(log).reduce<[string, number] | undefined>(
      (newest, edge) => (newest && newest[1] >= edge[1] ? newest : edge),
      undefined,
    )?.[0]
  const after = reading === undefined ? undefined : log.next[reading]

  return reading === undefined || after === undefined
    ? undefined
    : { destinationId: reading, after }
}

export function destinationsByDefault(
  destinations: readonly Pick<NotificationDestination, 'id' | 'enabled'>[],
): string[] {
  return destinations.filter(({ enabled }) => enabled).map(({ id }) => id)
}

export function toggled<T>(chosen: readonly T[], one: T): T[] {
  return chosen.includes(one)
    ? chosen.filter((each) => each !== one)
    : [...chosen, one]
}
