import type { Route } from 'next'

import { NOT_YET_IN_THIS_BUILD, shapeFor } from '@/lib/not-yet-in-this-build'
import { signedOut } from '@/lib/signed-out'
import type {
  RecordingMove,
  RecordingMoveFailure,
  RecordingMoveState,
} from '@/repository/recordings'
import type {
  DiskMove,
  DiskMoveState,
  DiskReason,
  DiskState,
  MovePlan,
  MovePlanned,
  MoveStarted,
  MoveTarget,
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

export const ADDING_A_DISK = 'ディスクを追加する手順は README にあります。'

export const DISKS_EXPLAINED = `録画は、「${USED_FOR_RECORDING}」を入れたほかのディスクへ移動できます。移動を中止すると、済んだ録画は移動先に、まだの録画は元のディスクに残ります。${ADDING_A_DISK}`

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

export const NO_DISKS = 'ディスクがありません'

export const NO_DESTINATION =
  '移動先のディスクが見つからないため、移動できませんでした。'

export const ALREADY_MOVING =
  'もう移動待ちか移動中のため、移動できませんでした。'

export const MOST_MOVED_AT_ONCE = 100

export const TOO_MANY_TO_MOVE = `一度に移動できるのは ${MOST_MOVED_AT_ONCE} 件までです。`

const AUTO_LABEL = '自動（空きがいちばん多いディスク）'

const FIXED = 'fixed:'

const STEP = 1024

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

const LITTLE_ROOM = 0.1

export type DiskTone = 'ok' | 'mute' | 'err'

export interface DiskMark {
  word: string
  tone: DiskTone
}

const MARKS: Record<DiskState, DiskMark> = {
  inUse: { word: '録画可', tone: 'ok' },
  notInUse: { word: '使わない', tone: 'mute' },
  missing: { word: '未接続', tone: 'err' },
  notWritable: { word: '書込不可', tone: 'err' },
}

const UNKNOWN_MARK: DiskMark = { word: NOT_YET_IN_THIS_BUILD, tone: 'mute' }

const ANOTHER_PLACE = 'ほかの保存先'

const CANNOT_BE_USED = 'driver がこのディスクを使えないと答えています'

const REASONS: Record<DiskReason, (place: string) => string> = {
  noRoomLeft: () => '空きがありません',
  notWritable: () => '読み取り専用か、書き込みに失敗しました',
  unmeasured: () => 'ディスクから応答がありません',
  sharesADisk: (place) => `${place}と同じディスクです`,
  insideAnotherPlace: (place) => `${place}のフォルダの中にあります`,
  nameUsedTwice: () => '同じ中身のディスクがもう 1 台つながっています',
  folderTaken: () => 'carina のフォルダに別のファイルがあります',
  filesUpTo4GB: () => 'FAT32 のため使えません',
  hiddenFromTheApp: () => 'app からこのフォルダが見えません',
  nameReserved: () => 'ディスクの名前がほかの保存場所と同じです',
  other: () => CANNOT_BE_USED,
}

export type ReasonTone = 'err' | 'warn' | 'mute'

export interface DiskReasonSaid {
  text: string
  tone: ReasonTone
}

export interface Placed {
  disk: string
  bytes?: number
}

export type MoveSubject =
  { from: string } | { bytes?: number } | { chosen: readonly Placed[] }

export interface RecordingMoves {
  onPlan: (ids: string[]) => Promise<MovePlanned>
  onMove: (ids: string[], to: string) => Promise<MoveStarted>
}

export interface DiskChoice {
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

export function diskMarkOf({ state }: RecordingDisk): DiskMark {
  return shapeFor(MARKS, state, UNKNOWN_MARK)
}

function placeMeant(disks: readonly RecordingDisk[]): string {
  const places = disks.filter(({ folder }) => folder === undefined)

  return places.length === 1 ? `${places[0].label} ` : ANOTHER_PLACE
}

function reasonToneOf({ state, inUse }: RecordingDisk): ReasonTone {
  if (!inUse) {
    return 'mute'
  }

  return state === 'inUse' ? 'warn' : 'err'
}

export function reasonOf(
  disk: RecordingDisk,
  disks: readonly RecordingDisk[],
): DiskReasonSaid | undefined {
  return disk.reason === undefined
    ? undefined
    : {
        text: shapeFor(REASONS, disk.reason, REASONS.other)(placeMeant(disks)),
        tone: reasonToneOf(disk),
      }
}

export function switchable({ inUse, reason }: RecordingDisk): boolean {
  return inUse || reason === undefined
}

export function runsShort({
  freeBytes,
  totalBytes,
}: Pick<RecordingDisk, 'freeBytes' | 'totalBytes'>): boolean {
  return (
    freeBytes !== undefined &&
    totalBytes !== undefined &&
    freeBytes < totalBytes * LITTLE_ROOM
  )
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

function canReceive({ name, state, reason }: RecordingDisk): boolean {
  return name !== undefined && state === 'inUse' && reason === undefined
}

export function destinationsOf(
  from: string | undefined,
  disks: readonly RecordingDisk[],
): RecordingDisk[] {
  return disks
    .filter((one) => canReceive(one) && one.name !== from)
    .sort((a, b) => (b.freeBytes ?? 0) - (a.freeBytes ?? 0))
}

function canBeReadFrom({
  name,
  state,
  reason,
  totalBytes,
}: RecordingDisk): boolean {
  return (
    name !== undefined &&
    state !== 'missing' &&
    totalBytes !== undefined &&
    (reason === undefined || reason === 'noRoomLeft')
  )
}

export function movesFrom(
  disk: RecordingDisk,
  disks: readonly RecordingDisk[],
): boolean {
  return (
    canBeReadFrom(disk) &&
    disk.recordings > 0 &&
    (disk.move === undefined || disk.move.state === 'ended') &&
    destinationsOf(disk.name, disks).length > 0
  )
}

const MOVES: Record<DiskMoveState, (move: DiskMove) => string> = {
  moving: (move) => `${move.to} へ移動中${progressSaid(move)}`,
  waitingForRecording: (move) =>
    `番組を録画中のため、${move.to} への移動を待っています${progressSaid(move)}`,
  ended: ({ failed }) => `移動できなかった録画が ${failed} 件あります`,
}

function progressSaid({ total, done }: DiskMove): string {
  return `（${total} 件中 ${done} 件が済み）`
}

export function moveSaid(move: DiskMove): string {
  return shapeFor(MOVES, move.state, MOVES.moving)(move)
}

export type MoveTone = 'working' | 'waiting' | 'failed'

const MOVE_TONES: Record<DiskMoveState, MoveTone> = {
  moving: 'working',
  waitingForRecording: 'waiting',
  ended: 'failed',
}

export function moveToneOf({ state }: DiskMove): MoveTone {
  return shapeFor(MOVE_TONES, state, 'working')
}

const COULD_NOT_MOVE: Record<RecordingMoveFailure, string> = {
  noRoomLeft: '移動先の空きが足りないため、',
  sourceMissing: '録画ファイルが見つからないため、',
  targetHoldsAnotherFile: '移動先に同じ名前の別のファイルがあるため、',
  targetNotInPlace: '移動先へコピーしたファイルが見つからないため、',
  mismatch: '移動先へコピーしたファイルが元のファイルと一致しないため、',
  copyFailed: '録画ファイルを移動先へコピーできないため、',
  moveUnderWay: 'ほかの録画を移動していたため、',
  diskIsRecording: '番組を録画していたため、',
  recordingNotOnEitherDisk:
    '録画ファイルがどちらのディスクにも見つからないため、',
  other: '',
}

const RECORDING_MOVES: Record<
  RecordingMoveState,
  (to: string, reason: RecordingMoveFailure) => string
> = {
  waiting: (to) => `${to} への移動を待っています`,
  moving: (to) => `${to} へ移動中`,
  failed: (to, reason) =>
    `${shapeFor(COULD_NOT_MOVE, reason, '')}${to} へ移動できませんでした`,
}

const RECORDING_MOVE_TONES: Record<RecordingMoveState, MoveTone> = {
  waiting: 'waiting',
  moving: 'working',
  failed: 'failed',
}

export function recordingMoveSaid(
  { to, state, reason = 'other' }: RecordingMove,
  disks: readonly RecordingDisk[],
): string {
  return shapeFor(
    RECORDING_MOVES,
    state,
    RECORDING_MOVES.moving,
  )(diskSaid(to, disks), reason)
}

export function recordingMoveToneOf({ state }: RecordingMove): MoveTone {
  return shapeFor(RECORDING_MOVE_TONES, state, 'working')
}

function sizeOf(placed: readonly Placed[]): number | undefined {
  return placed.reduce<number | undefined>(
    (sum, { bytes }) =>
      sum === undefined || bytes === undefined ? undefined : sum + bytes,
    0,
  )
}

function inBrackets(bytes: number | undefined): string {
  return bytes === undefined ? '' : `（${formatDiskSize(bytes)}）`
}

export function moveAsked(
  subject: MoveSubject,
  { recordings, bytes }: Pick<MoveTarget, 'recordings' | 'bytes'>,
): MoveAsked {
  if ('from' in subject) {
    return {
      name: subject.from,
      rest: ` の録画 ${recordings} 件${inBrackets(bytes)}を移動します。`,
    }
  }

  if ('chosen' in subject) {
    const size = inBrackets(sizeOf(subject.chosen))

    return {
      rest: `選んだ録画 ${subject.chosen.length} 件${size}を移動します。`,
    }
  }

  return { rest: `この録画${inBrackets(subject.bytes)}を移動します。` }
}

export function targetsOf({ targets }: MovePlan): MoveTarget[] {
  return targets
    .filter(({ recordings }) => recordings > 0)
    .sort((a, b) => b.freeBytes - a.freeBytes)
}

export function notMovedBecause({ targets }: MovePlan): string {
  return targets.length === 0 ? NO_DESTINATION : ALREADY_MOVING
}

export function stayingSaid(
  subject: MoveSubject,
  { name, label, recordings, bytes }: MoveTarget,
): string | undefined {
  const chosen = 'chosen' in subject ? subject.chosen : []
  const staying = Math.max(0, chosen.length - recordings)
  const there = Math.min(
    staying,
    chosen.filter(({ disk }) => disk === name).length,
  )
  const busy = staying - there

  if (staying === 0) {
    return undefined
  }

  return [
    there > 0 ? `${there} 件は、もう ${label} にあります。` : '',
    busy > 0 ? `${busy} 件は、もう移動待ちか移動中です。` : '',
    `移動するのは ${recordings} 件（${formatDiskSize(bytes)}）です。`,
  ].join('')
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
  const readable = new Set(disks.filter(canBeReadFrom).map(({ name }) => name))

  return (
    chosen.length > 0 &&
    chosen.every(({ disk }) => disk !== undefined && readable.has(disk)) &&
    destinationsOf(onlyDiskOf(chosen), disks).length > 0
  )
}

export function sortsByDisk(
  disks: readonly RecordingDisk[] | undefined,
): disks is readonly RecordingDisk[] {
  return disks !== undefined && diskChoicesOf(disks).length > 1
}

export function diskSaid(
  name: string,
  disks: readonly RecordingDisk[] = [],
): string {
  return disks.find((one) => one.name === name)?.label ?? name
}

export function mayBeMoving(
  name: string,
  disks: readonly RecordingDisk[] = [],
): boolean {
  const move = disks.find((one) => one.name === name)?.move

  return move !== undefined && move.state !== 'ended'
}

export function shelvesOf(
  recordings: readonly { id: string; disk: string }[],
  disks: readonly RecordingDisk[],
): Record<string, string> {
  return Object.fromEntries(
    recordings.map(({ id, disk }) => [id, diskSaid(disk, disks)]),
  )
}

export function destinationSaid({ label, freeBytes }: MoveTarget): string {
  return `${label}（空き ${formatDiskSize(freeBytes)}）`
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

export function diskChoicesOf(disks: readonly RecordingDisk[]): DiskChoice[] {
  return disks.flatMap(({ name, label }) =>
    name === undefined ? [] : [{ value: name, label }],
  )
}

export function placementChoices(
  disks: readonly RecordingDisk[],
  placement: Placement,
): DiskChoice[] {
  const held = placement.mode === 'fixed' ? placement.disk : undefined

  return [
    { value: AUTO, label: AUTO_LABEL },
    ...diskChoicesOf(
      disks.filter(({ name, inUse }) => inUse || name === held),
    ).map(({ value, label }) => ({
      value: `${FIXED}${value}`,
      label: `${label} に固定`,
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
