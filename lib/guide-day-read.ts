import { type PackedRows, rowsOf } from '@/lib/packed-rows'
import { signedOut } from '@/lib/signed-out'
import { couldNot } from '@/lib/try-again'
import type { GridProgram } from '@/repository/programs'

export const GUIDE_DAY_UNREAD = '番組情報を読み込めませんでした。'

export type GuideDayRead =
  | { state: 'ok'; programs: PackedRows<GridProgram> }
  | { state: 'unread'; message: string }

export type GuideDayPrograms =
  | { state: 'ok'; programs: GridProgram[] }
  | { state: 'unread'; message: string }

export type ReadGuideDay = (
  kind: string,
  date: string,
  signal: AbortSignal,
) => Promise<GuideDayPrograms>

export const GUIDE_DAY_PATH = '/guide/day'

const SIGNED_OUT = signedOut('番組情報を表示')

function guideDayHref(kind: string, date: string): string {
  return `${GUIDE_DAY_PATH}?${new URLSearchParams({ kind, date })}`
}

export async function guideDayOver(
  kind: string,
  date: string,
  signal: AbortSignal,
  send: typeof fetch = fetch,
): Promise<GuideDayPrograms> {
  try {
    const answer = await send(guideDayHref(kind, date), {
      cache: 'no-store',
      headers: { accept: 'application/json' },
      redirect: 'manual',
      signal,
    })

    if (answer.type === 'opaqueredirect') {
      return { state: 'unread', message: SIGNED_OUT }
    }

    const read = (await answer.json()) as GuideDayRead

    return read.state === 'ok'
      ? { state: 'ok', programs: rowsOf(read.programs) }
      : read
  } catch {
    return { state: 'unread', message: couldNot(GUIDE_DAY_UNREAD) }
  }
}

export const readGuideDayFromHere: ReadGuideDay = (kind, date, signal) =>
  guideDayOver(kind, date, signal)
