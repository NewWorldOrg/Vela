'use client'

import { formatClock } from '@/lib/format'
import type { Recording } from '@/repository/recordings'

export interface Picking {
  picked: ReadonlySet<string>
  onPick: (id: string, range: boolean) => void
  said?: ReadonlyMap<string, string>
}

export type PickStarting = (id: string) => void

function clockOf(recording: Pick<Recording, 'startedAt'>): string {
  return formatClock(new Date(recording.startedAt).getTime())
}

export function tileMetaOf(
  recording: Pick<Recording, 'channel' | 'startedAt'>,
  disk?: string,
): string {
  const start = `${recording.channel} · ${clockOf(recording)}`

  return disk === undefined ? start : `${start} · ${disk}`
}
