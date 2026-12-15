import type { Genre } from '@/repository/programs'
import type { Recording } from '@/repository/recordings'
import type { SearchHit } from '@/repository/search'
import type { Reservation, ReservationWrite } from '@/repository/reservations'
import type { ReservationActions } from '@/components/reservations/reservation-row'

const HOUR = 60 * 60 * 1000

const WEEK = ['日', '月', '火', '水', '木', '金', '土']

const TOKYO = 9 * HOUR

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function clockOf(ms: number): string {
  const at = new Date(ms + TOKYO)

  return `${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`
}

function dayOf(ms: number): string {
  const at = new Date(ms + TOKYO)

  return `${pad(at.getUTCMonth() + 1)}/${pad(at.getUTCDate())}(${WEEK[at.getUTCDay()]})`
}

function onTheHour(hours: number): number {
  const now = Date.now()

  return Math.floor(now / (HOUR / 2)) * (HOUR / 2) + hours * HOUR
}

const DAY = 24 * HOUR

function midnightOf(ms: number): number {
  const local = ms + TOKYO

  return local - (local % DAY) - TOKYO
}

function onDay(days: number, clock: string): number {
  const [hour, minute] = clock.split(':').map(Number)

  return midnightOf(Date.now()) + days * DAY + (hour * 60 + minute) * 60 * 1000
}

export function bookedFromNow(
  id: string,
  title: string,
  fromHours: number,
  lengthHours: number,
  more: Partial<Reservation> = {},
): Reservation {
  return bookedAt(id, title, onTheHour(fromHours), lengthHours, more)
}

function bookedOn(
  id: string,
  title: string,
  days: number,
  clock: string,
  lengthHours: number,
  more: Partial<Reservation> = {},
): Reservation {
  return bookedAt(id, title, onDay(days, clock), lengthHours, more)
}

function bookedAt(
  id: string,
  title: string,
  start: number,
  lengthHours: number,
  more: Partial<Reservation>,
): Reservation {
  const end = start + lengthHours * HOUR

  return {
    id,
    title,
    channelName: '中央テレビ1',
    channelNo: '131',
    whenLabel: `${dayOf(start)} ${clockOf(start)} – ${clockOf(end)}`,
    span: {
      startAt: new Date(start).toISOString(),
      endAt: new Date(end).toISOString(),
    },
    origin: '手動',
    standing: 'scheduled',
    endAtConfirmed: true,
    receptionUnavailable: false,
    priority: 10,
    marginBeforeSeconds: 0,
    marginAfterSeconds: 0,
    encodeWhenRecorded: true,
    discardable: false,
    restorable: false,
    ...more,
  }
}

function spanOf(reservation: Reservation) {
  return reservation.span!
}

const KITCHEN = bookedOn('r-701', '週末キッチンの手帖', 1, '19:30', 0.5, {
  genre: 'info',
  channelName: '湾岸放送1',
  channelNo: '141',
})

const DRAMA = bookedOn('r-702', '水曜ドラマ「約束の丘」', 1, '19:30', 1, {
  genre: 'drama',
  origin: 'ルール',
  ruleId: 'rule-302',
  ruleName: 'ドラマの最終回だけ',
})

const DOC_CLASH = bookedOn(
  'r-703',
  '土曜ドキュメント「峠を越える人々」',
  1,
  '19:45',
  1,
  {
    genre: 'doc',
    channelName: '第一テレビ1',
    channelNo: '181',
    standing: 'conflict',
  },
)

DOC_CLASH.conflict = {
  headline: '録画が重なっています',
  body: '地上波のチューナー 2 本に 3 番組',
  raiseTo: 11,
  entries: [
    {
      title: KITCHEN.title,
      meta: `湾岸放送1 · ${KITCHEN.whenLabel.slice(-13)}`,
      origin: '手動',
      span: spanOf(KITCHEN),
      genre: 'info',
    },
    {
      title: DRAMA.title,
      meta: `中央テレビ1 · ${DRAMA.whenLabel.slice(-13)}`,
      origin: 'ルール',
      ruleName: 'ドラマの最終回だけ',
      span: spanOf(DRAMA),
      genre: 'drama',
    },
  ],
}

const COMET_NEXT = bookedOn('r-711', 'コメット急行 #104', 2, '19:30', 0.5, {
  genre: 'anime',
  origin: 'ルール',
  ruleId: 'rule-301',
  ruleName: '深夜アニメを追う',
})

const COMET_AFTER = bookedOn('r-712', 'コメット急行 #105', 9, '19:30', 0.5, {
  genre: 'anime',
  origin: 'ルール',
  ruleId: 'rule-301',
  ruleName: '深夜アニメを追う',
})

const MUSIC = bookedOn('r-704', '真夜中の音楽室', 1, '06:00', 1, {
  genre: 'music',
  channelName: '湾岸放送1',
  channelNo: '141',
})

const CANCELLED = bookedOn('r-705', '真昼の博物誌', 3, '12:00', 1, {
  genre: 'doc',
  standing: 'cancelled',
  restorable: true,
})

const MISSED = bookedOn('r-721', '深夜の情報ワイド', -1, '23:00', 0.5, {
  genre: 'info',
  channelName: '第一テレビ1',
  channelNo: '181',
  standing: 'missed',
  discardable: true,
})

MISSED.endedWithout = {
  kind: 'competing',
  recordedInstead: { id: 'r-1274', title: '週末キッチンの手帖' },
  at: spanOf(MISSED).startAt,
}

const TUNE_FAILED = bookedOn('r-722', '灯台守の一日', -1, '11:30', 0.5, {
  genre: 'doc',
  standing: 'failed',
  discardable: true,
})

TUNE_FAILED.endedWithout = {
  kind: 'tuneFailure',
  tuneFailure: 'noLock',
  at: spanOf(TUNE_FAILED).startAt,
}

const GAVE_UP = bookedOn('r-723', '世界の車窓紀行', -2, '13:30', 0.5, {
  genre: 'doc',
  channelName: '湾岸放送1',
  channelNo: '141',
  standing: 'failed',
  discardable: true,
})

GAVE_UP.endedWithout = {
  kind: 'recordingFailure',
  gaveUpBecause: 'attemptsSpent',
  at: spanOf(GAVE_UP).startAt,
}

export const RESERVATIONS_FROM_NOW: Reservation[] = [
  KITCHEN,
  DRAMA,
  DOC_CLASH,
  COMET_NEXT,
  COMET_AFTER,
  MUSIC,
  CANCELLED,
  MISSED,
  TUNE_FAILED,
  GAVE_UP,
]

export const reservationsAsked: string[] = []

async function done(): Promise<ReservationWrite> {
  return { state: 'ok' }
}

export const ASKING_ACTIONS: ReservationActions = {
  onCancel: async (id) => {
    reservationsAsked.push(`cancel:${id}`)

    return done()
  },
  onRestore: async (id) => {
    reservationsAsked.push(`restore:${id}`)

    return done()
  },
  onRaise: async (id, priority) => {
    reservationsAsked.push(`raise:${id}:${priority}`)

    return done()
  },
  onRevise: async () => done(),
  onDiscard: async (id) => {
    reservationsAsked.push(`discard:${id}`)

    return done()
  },
}

const FIXTURES_TODAY = Date.parse('2026-08-10T12:00:00+09:00')

const ON_THE_WAY = 20 * 60 * 1000

function rangeOf(start: number, was: string): string {
  const at = new Date(start + TOKYO)
  const rest = was.split(' — ')[1] ?? ''

  return `${at.getUTCFullYear()}/${dayOf(start)} ${clockOf(start)} — ${rest}`
}

export function recordingsFromNow(
  recordings: readonly Recording[],
): Recording[] {
  const now = Date.now()
  const shift = midnightOf(now) - midnightOf(FIXTURES_TODAY)

  return recordings.map((one) => {
    const recording = one.outcome === 'recording'
    const start = recording
      ? now - ON_THE_WAY
      : Date.parse(one.startedAt) + shift

    return {
      ...one,
      startedAt: new Date(start).toISOString(),
      year: new Date(start + TOKYO).getUTCFullYear(),
      recordedAtLabel: `${dayOf(start)} ${clockOf(start)}`,
      recordedAtNote: recording ? one.recordedAtNote : undefined,
      expectedEndAt: recording
        ? new Date(start + HOUR).toISOString()
        : undefined,
      recordedRange: rangeOf(start, one.recordedRange),
    }
  })
}

const KEPT_BY_RULE: Record<string, Partial<Reservation>> = {
  '1270': {
    origin: 'ルール',
    ruleId: 'rule-301',
    ruleName: '深夜アニメを追う',
  },
  '1247': { origin: 'ルール', ruleId: 'rule-304', ruleName: '街歩きの番組' },
}

const GENRE_OF: Record<string, Genre> = {
  バラエティ: 'variety',
  アニメ: 'anime',
  スポーツ: 'sports',
  ドキュメンタリー: 'doc',
  映画: 'movie',
  音楽: 'music',
}

const STANDING_OF: Record<Recording['outcome'], Reservation['standing']> = {
  recording: 'recording',
  complete: 'complete',
  truncated: 'truncated',
  failed: 'failed',
}

export function reservationsKeeping(
  recordings: readonly Recording[],
): Reservation[] {
  return recordings.map((recording) => {
    const start = Date.parse(recording.startedAt)
    const end = recording.expectedEndAt
      ? Date.parse(recording.expectedEndAt)
      : start +
        (recording.expectedLengthSec ?? recording.lengthSec ?? 30 * 60) * 1000

    return bookedAt(
      `r-${recording.id}`,
      recording.title,
      start,
      (end - start) / HOUR,
      {
        channelName: recording.channel,
        channelNo: recording.channelNo,
        genre: recording.genre ? GENRE_OF[recording.genre] : undefined,
        standing: STANDING_OF[recording.outcome],
        recordingId: recording.id,
        ...KEPT_BY_RULE[recording.id],
      },
    )
  })
}

const SETTLED_ON: Record<string, [number, string, number]> = {
  'r-311': [3, '21:00', 1],
  'r-306': [1, '09:00', 1],
  'r-309': [-1, '23:00', 0.5],
  'r-305': [-2, '06:00', 2],
  'r-308': [-3, '13:00', 2],
  'r-307': [-3, '02:00', 1],
  'r-310': [-4, '14:00', 1],
}

export function settledFromNow(
  reservations: readonly Reservation[],
): Reservation[] {
  return reservations.map((one) => {
    const on = SETTLED_ON[one.id]

    if (!on) {
      return one
    }

    const [days, clock, lengthHours] = on
    const start = onDay(days, clock)
    const end = start + lengthHours * HOUR

    return {
      ...one,
      whenLabel: `${dayOf(start)} ${clockOf(start)} – ${clockOf(end)}`,
      span: {
        startAt: new Date(start).toISOString(),
        endAt: new Date(end).toISOString(),
      },
    }
  })
}

const HITS_TODAY = Date.parse('2026-08-09T12:00:00+09:00')

function daysSinceHitsToday(): number {
  return Math.round((midnightOf(Date.now()) - midnightOf(HITS_TODAY)) / DAY)
}

export function dateFromNow(days: number): string {
  const at = new Date(midnightOf(Date.now()) + days * DAY + TOKYO)

  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`
}

export function hitsFromNow(hits: readonly SearchHit[]): SearchHit[] {
  const shift = daysSinceHitsToday() * DAY

  return hits.map((hit) => {
    const [month, date] = hit.dayLabel.split(/[/(]/).map(Number)
    const at = new Date(Date.UTC(2026, month - 1, date, 12) + shift)

    return {
      ...hit,
      dayLabel: `${at.getUTCMonth() + 1}/${at.getUTCDate()}(${WEEK[at.getUTCDay()]})`,
    }
  })
}
