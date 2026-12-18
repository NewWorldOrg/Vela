import type { GuideDayPrograms } from '@/lib/guide-day-read'
import type { GuideDay, GuideResult, Program } from '@/repository/programs'
import {
  A_FULL_DAY_CHANNELS,
  A_FULL_DAY_PROGRAMS,
} from '@/stories/fixtures/a-full-day'
import { daysFromNow } from '@/stories/fixtures/reservations-from-now'

const DAY_MS = 24 * 60 * 60 * 1000

const DAY_MIN = 24 * 60

const WEEK = '日月火水木金土'

const DAYS_EITHER_SIDE = 7

export function daysAround(todayFromNow = 0): GuideDay[] {
  return Array.from({ length: 2 * DAYS_EITHER_SIDE + 1 }, (_, nth) => {
    const away = nth - DAYS_EITHER_SIDE
    const at = new Date(
      Date.UTC(2026, 7, 8, 3) + daysFromNow(0) + (away + todayFromNow) * DAY_MS,
    )

    return {
      date: at.toISOString().slice(0, 10),
      label: `${at.getUTCMonth() + 1}/${at.getUTCDate()}(${WEEK[at.getUTCDay()]})`,
      isToday: away === 0,
    }
  })
}

export const FIFTEEN_DAYS = daysAround()

export const TODAY = DAYS_EITHER_SIDE

export const CHANNELS_IN_A_ROW = A_FULL_DAY_CHANNELS.slice(0, 24)

const MAIN = new Set(
  CHANNELS_IN_A_ROW.filter((channel) => !channel.sub).map(({ id }) => id),
)

export const OVERNIGHT = {
  channelId: CHANNELS_IN_A_ROW[0].id,
  title: '夜通し生中継 港の灯り',
  startsMin: DAY_MIN - 75,
  endsMin: 45,
}

const LATE = {
  title: OVERNIGHT.title,
  description: '日の出までの港を追う',
  genre: 'doc' as const,
  genreLabel: 'ドキュメンタリー/教養',
  startLabel: '02:45',
  endLabel: '04:45',
  channelId: OVERNIGHT.channelId,
}

export function overnightId(date: string): string {
  return `overnight-${date}`
}

function dayBefore(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS)
    .toISOString()
    .slice(0, 10)
}

function cutTo(program: Program, from: number, to: number): Program[] {
  const startMin = Math.max(from, program.startMin)
  const endMin = Math.min(to, program.startMin + program.durationMin)

  return endMin <= startMin
    ? []
    : [{ ...program, startMin, durationMin: endMin - startMin }]
}

export function programsOn(date: string): Program[] {
  const shift = Number(date.slice(-2)) % 5

  return [
    {
      ...LATE,
      id: overnightId(dayBefore(date)),
      startMin: 0,
      durationMin: OVERNIGHT.endsMin,
    },
    ...A_FULL_DAY_PROGRAMS.filter(({ channelId }) => MAIN.has(channelId))
      .map((program, nth) => ({
        ...program,
        id: `${date}-${program.id}`,
        genre: A_FULL_DAY_PROGRAMS[(nth + shift) % 40].genre,
      }))
      .flatMap((program) =>
        program.channelId === OVERNIGHT.channelId
          ? cutTo(program, OVERNIGHT.endsMin, OVERNIGHT.startsMin).map((cut) =>
              cut.startMin === OVERNIGHT.endsMin
                ? { ...cut, startLabel: LATE.endLabel }
                : cut,
            )
          : [program],
      ),
    {
      ...LATE,
      id: overnightId(date),
      startMin: OVERNIGHT.startsMin,
      durationMin: DAY_MIN - OVERNIGHT.startsMin,
    },
  ]
}

export async function readOn(
  _kind: string,
  date: string,
): Promise<GuideDayPrograms> {
  return { state: 'ok', programs: programsOn(date) }
}

const NOW_TODAY = { min: 16 * 60 + 4, label: '20:04' }

export function guideOpenedOn(nth: number, days = FIFTEEN_DAYS): GuideResult {
  const day = days[nth]

  return {
    kind: 'terrestrial',
    day,
    days,
    windowStartHour: 4,
    windowHours: 24,
    ...(day.isToday && {
      nowMin: NOW_TODAY.min,
      nowLabel: NOW_TODAY.label,
    }),
    nowToday: NOW_TODAY,
    channels: CHANNELS_IN_A_ROW,
    programs: programsOn(day.date),
  }
}
