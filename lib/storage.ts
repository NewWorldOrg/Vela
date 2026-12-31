import type { Route } from 'next'

import { signedOut } from '@/lib/signed-out'
import type {
  DiskMove,
  LibraryPlaces,
  Placement,
  RecordingDisk,
  StorageWrite,
} from '@/repository/storage'

export const STORAGE = '保存先'

export const NEW_RECORDINGS = '新しい録画の保存先'

export const NEW_RECORDINGS_EXPLAINED =
  '自動では、録画を始めるときに、使うディスクのうち空きがいちばん多いものを選びます。固定したディスクに録れないときは、ほかの使うディスクに録ります。'

export const DISKS = 'ディスク'

export const USED_FOR_RECORDING = '録画に使う'

export const DISKS_EXPLAINED = `録画は、「${USED_FOR_RECORDING}」を入れたほかのディスクへ移動できます。移動を中止すると、済んだ録画は移動先に、まだの録画は元のディスクに残ります。ディスクを追加する手順は README にあります。`

export const MOVE = '移動'

export const CALL_OFF = '中止'

export const MOVE_RECORDINGS = '録画を移動'

export const DESTINATION = '移動先'

export const WAITS_FOR_RECORDINGS =
  '番組の録画中は待ち、終わってから移動します。'

export const WATCH_THE_MOVE = '進み具合を見る'

export const STORAGE_HREF = '/settings/storage' as Route

export const MOVE_CONFIRMED = '移動する'

export const NEW_RECORDINGS_SLOT = 'new-recordings'

export const DISKS_SLOT = 'recording-disks'

export const AUTO = 'auto'

const AUTO_LABEL = '自動（空きがいちばん多いディスク）'

const FIXED = 'fixed:'

const STEP = 1024

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

export type DiskTone = 'ok' | 'mute' | 'err'

export interface DiskMark {
  word: string
  tone: DiskTone
}

export interface Placed {
  disk?: string
  bytes: number
}

export type MoveSubject =
  | { from: string; recordings: number; bytes: number }
  | { bytes: number }
  | { chosen: readonly Placed[] }

export interface Moving {
  recordings: number
  bytes: number
  staying: number
}

export interface PlacementChoice {
  value: string
  label: string
}

export interface MoveAsked {
  name?: string
  rest: string
}

function shown(value: number): string {
  return value < 9.95 ? value.toFixed(1) : `${Math.round(value)}`
}

export function formatDiskSize(bytes: number): string {
  let value = Math.max(0, bytes)
  let unit = 0

  while (unit < UNITS.length - 1 && Number(shown(value)) >= STEP) {
    value /= STEP
    unit += 1
  }

  return `${unit === 0 ? Math.round(value) : shown(value)} ${UNITS[unit]}`
}

export function diskMarkOf({ state, inUse }: RecordingDisk): DiskMark {
  if (state === 'missing') {
    return { word: '未接続', tone: 'err' }
  }

  if (state === 'unwritable') {
    return { word: '書込不可', tone: 'err' }
  }

  return inUse
    ? { word: '録画可', tone: 'ok' }
    : { word: '使わない', tone: 'mute' }
}

export function roomSaid({
  state,
  freeBytes,
  totalBytes,
}: RecordingDisk): string | undefined {
  if (
    state === 'missing' ||
    freeBytes === undefined ||
    totalBytes === undefined
  ) {
    return undefined
  }

  return `空き ${formatDiskSize(freeBytes)} / ${formatDiskSize(totalBytes)}`
}

export function fullnessOf({
  state,
  freeBytes,
  totalBytes,
}: RecordingDisk): number | undefined {
  if (
    state === 'missing' ||
    freeBytes === undefined ||
    totalBytes === undefined ||
    totalBytes <= 0
  ) {
    return undefined
  }

  return Math.min(100, Math.max(0, (1 - freeBytes / totalBytes) * 100))
}

export function recordingsSaid({
  recordings,
  recordingBytes,
}: RecordingDisk): string {
  return recordings === 0
    ? '録画 0 件'
    : `録画 ${recordings} 件・${formatDiskSize(recordingBytes)}`
}

export function destinationsOf(
  from: string | undefined,
  disks: readonly RecordingDisk[],
): RecordingDisk[] {
  return disks
    .filter(
      ({ name, state, inUse }) => name !== from && state === 'found' && inUse,
    )
    .sort((a, b) => (b.freeBytes ?? 0) - (a.freeBytes ?? 0))
}

export function movesFrom(
  disk: RecordingDisk,
  disks: readonly RecordingDisk[],
): boolean {
  return (
    disk.state === 'found' &&
    disk.recordings > 0 &&
    disk.move === undefined &&
    destinationsOf(disk.name, disks).length > 0
  )
}

function progressSaid({ total, done }: DiskMove): string {
  return `（${total} 件中 ${done} 件が済み）`
}

export function moveSaid(move: DiskMove): string {
  return move.waiting
    ? `番組を録画中のため、${move.to} への移動を待っています${progressSaid(move)}`
    : `${move.to} へ移動中${progressSaid(move)}`
}

function sizeOf(placed: readonly Placed[]): number {
  return placed.reduce((sum, { bytes }) => sum + bytes, 0)
}

export function moveAsked(subject: MoveSubject): MoveAsked {
  if ('chosen' in subject) {
    const size = formatDiskSize(sizeOf(subject.chosen))

    return {
      rest: `選んだ録画 ${subject.chosen.length} 件（${size}）を移動します。`,
    }
  }

  const size = formatDiskSize(subject.bytes)

  return 'from' in subject
    ? {
        name: subject.from,
        rest: ` の録画 ${subject.recordings} 件（${size}）を移動します。`,
      }
    : { rest: `この録画（${size}）を移動します。` }
}

export function movingTo(subject: MoveSubject, to: string): Moving {
  if ('chosen' in subject) {
    const going = subject.chosen.filter(({ disk }) => disk !== to)

    return {
      recordings: going.length,
      bytes: sizeOf(going),
      staying: subject.chosen.length - going.length,
    }
  }

  return {
    recordings: 'from' in subject ? subject.recordings : 1,
    bytes: subject.bytes,
    staying: 0,
  }
}

export function stayingSaid(
  { staying, recordings, bytes }: Moving,
  disk: string,
): string {
  return `${staying} 件は、もう ${disk} にあります。移動するのは ${recordings} 件（${formatDiskSize(bytes)}）です。`
}

export function moveStartedSaid(count: number, to: string): string {
  return `${count} 件を ${to} へ移動します。`
}

export function onlyDiskOf(chosen: readonly Placed[]): string | undefined {
  const held = new Set(chosen.map(({ disk }) => disk))

  return held.size === 1 ? chosen[0].disk : undefined
}

export function movesChosen(
  chosen: readonly Placed[],
  disks: readonly RecordingDisk[],
): boolean {
  const found = new Set(
    disks.filter(({ state }) => state === 'found').map(({ name }) => name),
  )

  return (
    chosen.length > 0 &&
    chosen.every(({ disk }) => disk !== undefined && found.has(disk)) &&
    destinationsOf(onlyDiskOf(chosen), disks).length > 0
  )
}

export function sortsByDisk(
  places: LibraryPlaces | undefined,
): places is LibraryPlaces {
  return places !== undefined && places.disks.length > 1
}

export function destinationSaid({ name, freeBytes }: RecordingDisk): string {
  return freeBytes === undefined
    ? name
    : `${name}（空き ${formatDiskSize(freeBytes)}）`
}

export function shortageOf(
  bytes: number,
  { freeBytes }: RecordingDisk,
): number | undefined {
  return freeBytes === undefined || freeBytes >= bytes
    ? undefined
    : bytes - freeBytes
}

export function shortageSaid(bytes: number): string {
  return `空きが ${formatDiskSize(bytes)} 足りません`
}

export function placementValueOf(placement: Placement): string {
  return placement.mode === 'auto' ? AUTO : `${FIXED}${placement.disk}`
}

export function placementOf(value: string): Placement {
  return value.startsWith(FIXED)
    ? { mode: 'fixed', disk: value.slice(FIXED.length) }
    : { mode: 'auto' }
}

export function placementChoices(
  disks: readonly RecordingDisk[],
  placement: Placement,
): PlacementChoice[] {
  const held = placement.mode === 'fixed' ? placement.disk : undefined

  return [
    { value: AUTO, label: AUTO_LABEL },
    ...disks
      .filter(({ name, inUse }) => inUse || name === held)
      .map(({ name }) => ({
        value: `${FIXED}${name}`,
        label: `${name} に固定`,
      })),
  ]
}

export function nextSaid(disk: string): string {
  return `次の録画は ${disk} に録ります`
}

export function oldDriverSaid(disk: string): string {
  return `driver が古いため、保存先は ${disk} だけです`
}

export function storageWriteRefusalOf(
  refusal: Exclude<StorageWrite, { state: 'ok' }>,
  action: string,
): string {
  return refusal.state === 'unauthenticated'
    ? signedOut(action)
    : refusal.message
}
