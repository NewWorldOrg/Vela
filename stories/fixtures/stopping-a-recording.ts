import type { RecordingStopped } from '@/repository/recordings'

export const stopsAsked: string[] = []

export async function stopping(id: string): Promise<RecordingStopped> {
  stopsAsked.push(id)

  return { state: 'ok' }
}

export const STILL_GOING = 'driver に接続できないため、停止できませんでした。'

export async function refusingToStop(): Promise<RecordingStopped> {
  return {
    state: 'rejected',
    message: `${STILL_GOING}接続が戻ってからもう一度お試しください。`,
  }
}
