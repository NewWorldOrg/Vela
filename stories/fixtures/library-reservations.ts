import type { Reservation, ReservationWrite } from '@/repository/reservations'
import type { ReservationActions } from '@/components/reservations/reservation-row'
import type { TunerRow } from '@/repository/tuners'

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

export function bookedFromNow(
  id: string,
  title: string,
  fromHours: number,
  lengthHours: number,
  more: Partial<Reservation> = {},
): Reservation {
  const start = onTheHour(fromHours)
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

const KITCHEN = bookedFromNow('r-701', '週末キッチンの手帖', 26, 0.5, {
  genre: 'info',
  channelName: '湾岸放送1',
  channelNo: '141',
})

const DRAMA = bookedFromNow('r-702', '水曜ドラマ「約束の丘」', 26, 1, {
  genre: 'drama',
  origin: 'ルール',
  ruleId: 'rule-302',
  ruleName: 'ドラマの最終回だけ',
})

const DOC_CLASH = bookedFromNow(
  'r-703',
  '土曜ドキュメント「峠を越える人々」',
  26.25,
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

const COMET_NEXT = bookedFromNow('r-711', 'コメット急行 #104', 50, 0.5, {
  genre: 'anime',
  origin: 'ルール',
  ruleId: 'rule-301',
  ruleName: '深夜アニメを追う',
})

const COMET_AFTER = bookedFromNow('r-712', 'コメット急行 #105', 218, 0.5, {
  genre: 'anime',
  origin: 'ルール',
  ruleId: 'rule-301',
  ruleName: '深夜アニメを追う',
})

const MUSIC = bookedFromNow('r-704', '真夜中の音楽室', 5, 1, {
  genre: 'music',
  channelName: '湾岸放送1',
  channelNo: '141',
})

const CANCELLED = bookedFromNow('r-705', '真昼の博物誌', 74, 1, {
  genre: 'doc',
  standing: 'cancelled',
  restorable: true,
})

const MISSED = bookedFromNow('r-721', '夕方の情報ワイド', -20, 1, {
  genre: 'info',
  channelName: '第一テレビ1',
  channelNo: '181',
  standing: 'missed',
  discardable: true,
})

MISSED.endedWithout = {
  kind: 'competing',
  recordedInstead: { id: 'r-720', title: '週末キッチンの手帖' },
  at: spanOf(MISSED).startAt,
}

const TUNE_FAILED = bookedFromNow('r-722', '灯台守の一日', -30, 0.5, {
  genre: 'doc',
  standing: 'failed',
  discardable: true,
})

TUNE_FAILED.endedWithout = {
  kind: 'tuneFailure',
  tuneFailure: 'noLock',
  at: spanOf(TUNE_FAILED).startAt,
}

const GAVE_UP = bookedFromNow('r-723', '世界の車窓紀行', -52, 0.5, {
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

export const LIBRARY_RESERVATIONS: Reservation[] = [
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

export const LIBRARY_TUNERS: TunerRow[] = []

export const reservationsAsked: string[] = []

async function done(): Promise<ReservationWrite> {
  return { state: 'ok' }
}

export const LIBRARY_RESERVATION_ACTIONS: ReservationActions = {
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
