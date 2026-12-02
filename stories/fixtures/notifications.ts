import type {
  DeliveryPageRead,
  NotificationDelivery,
  NotificationDestination,
  NotificationRuleSet,
  NotificationsScreen,
  WatchedProgramme,
} from '@/lib/notifications'

export const NOTIFICATIONS_NOW = Date.parse('2026-11-09T12:30:00Z')

export const HOME_SLACK: NotificationDestination = {
  id: 'dest-slack',
  name: '家の Slack',
  kind: 'slack',
  tail: 'a1b2',
  enabled: true,
  readable: true,
  lastResultAt: '2026-11-09T12:03:00Z',
}

export const DISCORD_ROOM: NotificationDestination = {
  id: 'dest-discord',
  name: 'Discord の通知部屋',
  kind: 'discord',
  tail: '9f3e',
  enabled: true,
  readable: true,
  lastResultAt: '2026-11-09T11:58:00Z',
  lastFailure: 'timedOut',
}

export const IPAD_FINGERPRINT =
  '3f1a9c0e7b2d4e6f8a1b3c5d7e9f0a2b4c6d8e0f1a3b5c7d9e1f2a4b6c8d0e2f'

export const IPAD_SAFARI: NotificationDestination = {
  id: 'dest-ipad',
  name: 'iPad の Safari',
  kind: 'webPush',
  fingerprint: IPAD_FINGERPRINT,
  enabled: true,
  readable: true,
  lastResultAt: '2026-11-09T12:03:00Z',
}

export const DESTINATIONS: NotificationDestination[] = [
  HOME_SLACK,
  DISCORD_ROOM,
  IPAD_SAFARI,
]

export const ONLY_WHEN_TROUBLED: NotificationRuleSet = {
  id: 'rule-trouble',
  name: '困ったときだけ',
  enabled: true,
  events: [
    'recordingTruncated',
    'recordingFailed',
    'encodeFailed',
    'reservationCompeting',
    'reservationMissed',
    'qualityIncidentDetected',
    'deviceDisconnected',
  ],
  destinations: [HOME_SLACK.id, IPAD_SAFARI.id],
}

export const RULE_SETS: NotificationRuleSet[] = [
  ONLY_WHEN_TROUBLED,
  {
    id: 'rule-record',
    name: '録画の記録',
    enabled: true,
    events: ['recordingStarted', 'recordingCompleted', 'encodeCompleted'],
    destinations: [DISCORD_ROOM.id],
  },
  {
    id: 'rule-away',
    name: '留守の週',
    enabled: false,
    events: [
      'recordingStarted',
      'recordingCompleted',
      'recordingTruncated',
      'recordingFailed',
      'encodeStarted',
      'encodeCompleted',
      'encodeFailed',
      'qualityIncidentDetected',
      'qualityIncidentResolved',
    ],
    destinations: [HOME_SLACK.id, DISCORD_ROOM.id],
  },
]

function delivery(
  id: string,
  occurredAt: string,
  kind: NotificationDelivery['kind'],
  to: NotificationDestination,
  state: NotificationDelivery['state'] = 'sent',
  failure?: NotificationDelivery['failure'],
): NotificationDelivery {
  return { id, kind, occurredAt, destinationId: to.id, state, failure }
}

export const DELIVERIES: NotificationDelivery[] = [
  delivery('del-1', '2026-11-09T12:03:00Z', 'recordingTruncated', HOME_SLACK),
  delivery('del-2', '2026-11-09T12:03:00Z', 'recordingTruncated', IPAD_SAFARI),
  delivery(
    'del-3',
    '2026-11-09T11:58:00Z',
    'encodeCompleted',
    DISCORD_ROOM,
    'failed',
    'timedOut',
  ),
  delivery('del-4', '2026-11-09T11:54:00Z', 'recordingCompleted', DISCORD_ROOM),
  delivery('del-5', '2026-11-09T11:15:00Z', 'recordingStarted', DISCORD_ROOM),
  delivery('del-6', '2026-11-09T10:27:00Z', 'programmeMoved', HOME_SLACK),
  delivery(
    'del-7',
    '2026-11-09T09:40:00Z',
    'reservationCompeting',
    HOME_SLACK,
    'givenUp',
    'rejected',
  ),
  delivery(
    'del-8',
    '2026-11-09T09:12:00Z',
    'qualityIncidentDetected',
    IPAD_SAFARI,
  ),
]

export const NOTIFICATIONS_SCREEN: NotificationsScreen = {
  settings: { notifyLeadMinutes: 3, publicOriginKnown: false },
  destinations: DESTINATIONS,
  ruleSets: RULE_SETS,
  deliveries: DELIVERIES,
}

export const EMPTY_NOTIFICATIONS_SCREEN: NotificationsScreen = {
  settings: { notifyLeadMinutes: 3, publicOriginKnown: true },
  destinations: [],
  ruleSets: [],
  deliveries: [],
}

const HISTORY_KINDS: NotificationDelivery['kind'][] = [
  'recordingStarted',
  'recordingCompleted',
  'encodeCompleted',
  'programmeMoved',
]

export function historyOf(
  to: NotificationDestination,
  count: number,
  everyMinutes: number,
): NotificationDelivery[] {
  return Array.from({ length: count }, (_, nth) =>
    delivery(
      `${to.id}-${nth + 1}`,
      new Date(
        Date.parse('2026-11-09T12:20:00Z') - nth * everyMinutes * 60_000,
      ).toISOString(),
      HISTORY_KINDS[nth % HISTORY_KINDS.length],
      to,
      nth % 17 === 5 ? 'failed' : 'sent',
      nth % 17 === 5 ? 'timedOut' : undefined,
    ),
  )
}

export const HISTORY_PAGE = 50

export function pageAfter(
  history: readonly NotificationDelivery[],
  after: string | undefined,
): DeliveryPageRead {
  const from =
    after === undefined
      ? 0
      : history.findIndex(({ id }) => `after-${id}` === after) + 1
  const deliveries = history.slice(from, from + HISTORY_PAGE)
  const last = deliveries.at(-1)

  return {
    state: 'ok',
    deliveries,
    next:
      last && from + HISTORY_PAGE < history.length
        ? `after-${last.id}`
        : undefined,
  }
}

function inTheOrderOfTheApi(
  ...histories: NotificationDelivery[][]
): NotificationDelivery[] {
  return histories
    .flat()
    .sort(
      (one, other) =>
        Date.parse(other.occurredAt) - Date.parse(one.occurredAt) ||
        other.id.localeCompare(one.id),
    )
}

export function screenOfHistories(
  ...histories: NotificationDelivery[][]
): NotificationsScreen {
  const first = pageAfter(inTheOrderOfTheApi(...histories), undefined)

  return {
    ...NOTIFICATIONS_SCREEN,
    deliveries: first.state === 'ok' ? first.deliveries : [],
    deliveriesNext: first.state === 'ok' ? first.next : undefined,
  }
}

export function readerOf(...histories: NotificationDelivery[][]) {
  const every = inTheOrderOfTheApi(...histories)

  return async (
    destinationId: string | undefined,
    after: string | undefined,
  ): Promise<DeliveryPageRead> =>
    pageAfter(
      destinationId === undefined
        ? every
        : every.filter((one) => one.destinationId === destinationId),
      after,
    )
}

export const TWENTY_RULE_SETS: NotificationRuleSet[] = Array.from(
  { length: 20 },
  (_, nth) => ({
    ...ONLY_WHEN_TROUBLED,
    id: `rule-${nth + 1}`,
    name: `ルールセット ${nth + 1}`,
  }),
)

export const WATCHED_DOCUMENTARY: WatchedProgramme = {
  id: 'watch-doc',
  title: 'ドキュメント 灯りの仕事「夜の港、最後の便まで」',
  channelName: 'みなと総合1',
  startAt: '2026-11-09T10:30:00Z',
  endAt: '2026-11-09T11:15:00Z',
  leadMinutes: 3,
  destinationNames: [HOME_SLACK.name, IPAD_SAFARI.name],
}

export const WATCHED_FOOTBALL: WatchedProgramme = {
  id: 'watch-football',
  title: 'サッカー中継 湾岸カップ 準決勝',
  channelName: '第一テレビ',
  startAt: '2026-11-09T13:00:00Z',
  endAt: '2026-11-09T14:30:00Z',
  leadMinutes: 5,
  destinationNames: [HOME_SLACK.name],
}
