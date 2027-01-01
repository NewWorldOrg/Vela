import type { Route } from 'next'

import { NOT_YET_IN_THIS_BUILD, shapeFor } from '@/lib/not-yet-in-this-build'
import { signedOut } from '@/lib/signed-out'
import type {
  RecordingMove,
  RecordingMoveFailure,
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
  RecordingStorage,
  StorageWrite,
} from '@/repository/storage'

export const STORAGE = '保存先'

export const NEW_RECORDINGS = '新しい録画の保存先'

export const NEW_RECORDINGS_EXPLAINED =
  '自動では、録画を始めるときに、使うディスクのうち空きがいちばん多いものを選びます。1 台に固定していても、そこに録れないときは、ほかのディスクに録ります。'

export const DISKS = 'ディスク'

export const USED_FOR_RECORDING = '録画に使う'

export const ADDING_A_DISK =
  'ディスクを追加する手順は Pyxis の README にあります。'

export const DISKS_EXPLAINED = `録画は、「${USED_FOR_RECORDING}」を入れたほかのディスクへ移動できます。移動を中止すると、済んだ録画は移動先に、まだの録画は元のディスクに残ります。${ADDING_A_DISK}`

export const MOVE = '移動'

export const CALL_OFF = '中止'

export const CLOSE = '閉じる'

export const MOVE_RECORDINGS = '録画を移動'

export const DESTINATION = '移動先'

export const WAITS_FOR_RECORDINGS =
  '番組の録画中は待ち、終わってから移動します。'

export const WATCH_THE_MOVE = '進み具合を見る'

export const SEE_THE_LIST = '一覧を見る'

export const SEE_THE_CHECK = '整合性チェックを見る'

export const STORAGE_HREF = '/settings/storage' as Route

export const INTEGRITY_HREF = '/settings/integrity' as Route

export const MOVE_CONFIRMED = '移動する'

export const NEW_RECORDINGS_SLOT = 'new-recordings'

export const DISKS_SLOT = 'recording-disks'

export const DISK_LINE_SLOT = 'disk-line'

export const DISK_NAME_SLOT = 'disk-name'

export const AUTO = 'auto'

export const NO_DISKS = 'ディスクがありません'

export const NO_DESTINATION =
  '移動先のディスクが見つからないため、移動できませんでした。'

export const ALREADY_MOVING =
  'もう移動待ちか移動中のため、移動できませんでした。'

const ALREADY_THERE_OR_MOVING =
  'もう移動先にあるか移動中のため、移動できませんでした。'

const NOWHERE_TO_RECORD = '録画できるディスクがありません'

export const MOST_MOVED_AT_ONCE = 1000

export const TOO_MANY_TO_MOVE = `一度に移動できるのは ${new Intl.NumberFormat('ja-JP').format(MOST_MOVED_AT_ONCE)} 件までです。`

const AUTO_LABEL = '自動（空きがいちばん多いディスク）'

const FIXED = 'fixed:'

const STEP = 1024

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

const LITTLE_ROOM = 0.1

const MADE_UP_ENDING = /-[0-9a-f]{8}$/

export type DiskTone = 'ok' | 'mute' | 'warn' | 'err'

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

const FULL: DiskMark = { word: '空きなし', tone: 'err' }

const UNSEEN: DiskMark = { word: '要確認', tone: 'warn' }

const UNKNOWN_MARK: DiskMark = { word: NOT_YET_IN_THIS_BUILD, tone: 'mute' }

const ANOTHER_PLACE = 'ほかの保存先'

const UNSEEN_BY_CARINA = 'Carina からこのフォルダが見えません'

const REASONS: Record<DiskReason, (place: string) => string> = {
  noRoomLeft: () => '空きがないため録画できません',
  notWritable: () => '読み取り専用か、書き込みに失敗しました',
  unmeasured: () => 'ディスクから応答がありません',
  sharesADisk: (place) => `${place}と同じディスクのため使えません`,
  insideAnotherPlace: (place) => `${place}のフォルダの中にあるため使えません`,
  nameUsedTwice: () => '同じディスクの複製がもう 1 台つながっています',
  folderTaken: () => 'carina フォルダにほかのファイルがあるため使えません',
  filesUpTo4GB: () => 'FAT32 は 4 GB を超える録画を置けません',
  hiddenFromTheApp: () => UNSEEN_BY_CARINA,
  nameReserved: () => 'ほかの保存先と同じ名前が付いているため使えません',
  other: () => 'このディスクは使えません',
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
  | { from: string; bytes: number }
  | { bytes?: number }
  | { chosen: readonly Placed[] }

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

export function unseenByCarina({
  state,
  reason,
}: {
  state: DiskState
  reason?: DiskReason | null
}): boolean {
  return state === 'inUse' && reason === 'hiddenFromTheApp'
}

export function diskMarkOf(disk: RecordingDisk): DiskMark {
  if (unseenByCarina(disk)) {
    return UNSEEN
  }

  return disk.state === 'notWritable' && disk.reason === 'noRoomLeft'
    ? FULL
    : shapeFor(MARKS, disk.state, UNKNOWN_MARK)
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
  if (disk.reason === undefined) {
    return undefined
  }

  const text = unseenByCarina(disk)
    ? `${UNSEEN_BY_CARINA}。ほかに使えるディスクがあれば、そちらに録ります。`
    : shapeFor(REASONS, disk.reason, REASONS.other)(placeMeant(disks))

  return { text, tone: reasonToneOf(disk) }
}

export function switchable({ inUse, state, reason }: RecordingDisk): boolean {
  return inUse || (state !== 'missing' && reason === undefined)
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

function beingRecordedSaid({
  recordings,
  recordingsInFlight,
}: RecordingDisk): string {
  if (recordingsInFlight === 0) {
    return ''
  }

  return recordings === recordingsInFlight
    ? '（録画中）'
    : `（録画中 ${recordingsInFlight} 件）`
}

export function recordingsSaid(disk: RecordingDisk): string {
  const size =
    disk.recordingBytes > 0 ? `・${formatDiskSize(disk.recordingBytes)}` : ''

  return `録画 ${disk.recordings} 件${beingRecordedSaid(disk)}${size}`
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

export type MoveTone = 'working' | 'waiting' | 'failed'

export interface MoveSaid {
  text: string
  tone: MoveTone
}

function progressSaid({ total, done }: DiskMove): string {
  return `（${total} 件中 ${done} 件が済み）`
}

function isAway(name: string, disks: readonly RecordingDisk[]): boolean {
  const disk = disks.find((one) => one.name === name)

  return disk === undefined || disk.state === 'missing'
}

function awayDiskOf(
  { to }: DiskMove,
  from: RecordingDisk,
  disks: readonly RecordingDisk[],
): string | undefined {
  if (from.state === 'missing') {
    return from.label
  }

  return isAway(to, disks) ? diskSaid(to, disks) : undefined
}

const HELD_UP_BY: Record<
  Exclude<DiskMoveState, 'moving' | 'ended' | 'waitingForDisk'>,
  string
> = {
  waitingForRecording: '番組を録画中のため、',
  waitingForAStart: 'まもなく番組の録画が始まるため、',
  waitingForUse: '移動する録画のエンコードか解析が終わっていないため、',
  waitingForCheck: '整合性チェック中のため、',
  waitingForAnotherMove: 'ほかのディスクの録画を移動中のため、',
}

function diskHeldUpSaid(
  move: DiskMove,
  from: RecordingDisk,
  disks: readonly RecordingDisk[],
): string {
  const away = awayDiskOf(move, from, disks)
  const why =
    away === undefined ? 'ディスクを読み書きできない' : `${away} が未接続の`

  return `${why}ため、移動を待っています`
}

function heldUpSaid(
  state: Exclude<DiskMoveState, 'moving' | 'ended'>,
  move: DiskMove,
  from: RecordingDisk,
  disks: readonly RecordingDisk[],
): string {
  return state === 'waitingForDisk'
    ? diskHeldUpSaid(move, from, disks)
    : `${shapeFor(HELD_UP_BY, state, '')}${diskSaid(move.to, disks)} への移動を待っています`
}

export function moveSaid(
  move: DiskMove,
  from: RecordingDisk,
  disks: readonly RecordingDisk[],
): MoveSaid {
  const { state, stopping, failed } = move

  if (state === 'ended') {
    return {
      text: `移動できなかった録画が ${failed} 件あります`,
      tone: 'failed',
    }
  }

  const tone = state === 'moving' ? 'working' : 'waiting'

  if (stopping) {
    return { text: '移動を中止しています', tone }
  }

  const text =
    state === 'moving'
      ? `${diskSaid(move.to, disks)} へ移動中`
      : heldUpSaid(state, move, from, disks)

  return { text: `${text}${progressSaid(move)}`, tone }
}

const COULD_NOT_MOVE: Record<RecordingMoveFailure, string> = {
  noRoomLeft: '移動先の空きが足りないため、',
  sourceMissing: '録画ファイルが見つからないため、',
  targetHoldsAnotherFile: '',
  targetNotInPlace: '移動先へコピーしたファイルが見つからないため、',
  mismatch: '移動先へコピーしたファイルが元のファイルと一致しないため、',
  copyFailed: '録画ファイルを移動先へコピーできないため、',
  moveUnderWay: 'ほかの録画を移動していたため、',
  diskIsRecording: '番組を録画していたため、',
  recordingNotOnEitherDisk: '録画がもうほかのディスクにあるため、',
  other: '',
}

function notMovedSaid(reason: RecordingMoveFailure, label: string): string {
  return reason === 'targetHoldsAnotherFile'
    ? `${label} に、どの録画のものでもない同じ名前のファイルがあるため、移動できませんでした`
    : `${shapeFor(COULD_NOT_MOVE, reason, '')}${label} へ移動できませんでした`
}

function notFinishedSaid(reason: RecordingMoveFailure, label: string): string {
  return `${shapeFor(COULD_NOT_MOVE, reason, '')}${label} への移動を終えられませんでした`
}

export function blockedByAFileOfNoRecording(
  move: RecordingMove | undefined,
  disk: string,
): boolean {
  return (
    move?.state === 'failed' &&
    move.reason === 'targetHoldsAnotherFile' &&
    move.to !== disk
  )
}

export function recordingMoveSaid(
  { to, state, reason = 'other', stopping }: RecordingMove,
  disk: string,
  disks: readonly RecordingDisk[] | undefined,
): MoveSaid {
  const label = diskSaid(to, disks)

  if (state === 'failed') {
    const failed = disk === to ? notFinishedSaid : notMovedSaid

    return { text: failed(reason, label), tone: 'failed' }
  }

  const tone = state === 'waiting' ? 'waiting' : 'working'

  if (stopping) {
    return { text: 'この録画の移動を中止しています', tone }
  }

  return {
    text:
      tone === 'waiting'
        ? `この録画は ${label} への移動を待っています`
        : `この録画を ${label} へ移動中`,
    tone,
  }
}

export function hasArrived(
  shown: RecordingMove | undefined,
  { disk, move }: { disk: string; move?: RecordingMove },
): boolean {
  return (
    shown !== undefined &&
    shown.state !== 'failed' &&
    move === undefined &&
    disk === shown.to
  )
}

export function movedSaid(label: string): string {
  return `${label} へ移動しました`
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
    const size =
      bytes > subject.bytes
        ? `（最大 ${formatDiskSize(bytes)}）`
        : inBrackets(bytes)

    return {
      name: subject.from,
      rest: ` の録画 ${recordings} 件${size}を移動します。`,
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

export function targetsOf(
  { targets }: MovePlan,
  disks: readonly RecordingDisk[] = [],
): MoveTarget[] {
  return targets
    .filter(({ recordings }) => recordings > 0)
    .map((one) => ({
      ...one,
      label: disks.find(({ name }) => name === one.name)?.label ?? one.label,
    }))
    .sort((a, b) => b.freeBytes - a.freeBytes)
}

export function notMovedBecause({ targets }: MovePlan): string {
  return targets.length === 0 ? NO_DESTINATION : ALREADY_MOVING
}

export function nothingMovedSaid(alreadyThere: number): string {
  return alreadyThere > 0 ? ALREADY_THERE_OR_MOVING : ALREADY_MOVING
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

export interface Chosen {
  disk: string
  recording: boolean
}

export function notMovableBecause(
  chosen: readonly Chosen[],
  disks: readonly RecordingDisk[],
): string | undefined {
  if (chosen.length === 0) {
    return undefined
  }

  if (chosen.some(({ recording }) => recording)) {
    return '録画中のものを選んでいるため、移動できません。'
  }

  const readable = new Set(disks.filter(canBeReadFrom).map(({ name }) => name))
  const unread = chosen.find(({ disk }) => !readable.has(disk))

  if (unread !== undefined) {
    const label = diskSaid(unread.disk, disks)

    return isAway(unread.disk, disks)
      ? `${label} が未接続のため、移動できません。`
      : `${label} の録画を読み取れないため、移動できません。`
  }

  return movesChosen(chosen, disks)
    ? undefined
    : 'ほかに移動できるディスクがないため、移動できません。'
}

export function sortsByDisk(
  disks: readonly RecordingDisk[] | undefined,
): disks is readonly RecordingDisk[] {
  return disks !== undefined && diskChoicesOf(disks).length > 1
}

function calledPlainly(name: string, disks: readonly RecordingDisk[]): string {
  const plain = name.replace(MADE_UP_ENDING, '')

  return disks.some(({ label }) => label === plain) ? name : plain
}

export function rowKeyOf(
  disk: RecordingDisk,
  disks: readonly RecordingDisk[],
): string {
  const sharing = disks.filter(
    ({ folder }) => folder !== undefined && folder === disk.folder,
  )
  const holder =
    sharing.find(({ state }) => state !== 'missing') ?? sharing.at(0)

  return disk === holder ? `folder/${disk.folder}` : `name/${disk.name}`
}

function isNeededByAMove(
  disk: RecordingDisk,
  disks: readonly RecordingDisk[],
): boolean {
  return [disk, ...disks].some(
    (one) =>
      one.move !== undefined &&
      one.move.state !== 'ended' &&
      (one.name === disk.name || one.move.to === disk.name),
  )
}

export function leavesTheList(
  disk: RecordingDisk,
  disks: readonly RecordingDisk[],
): boolean {
  return disk.state === 'missing' && !isNeededByAMove(disk, disks)
}

export function leftTheListSaid(label: string): string {
  return `${label} を録画に使うのをやめました。つなぐと、また一覧に出ます。`
}

export function diskSaid(
  name: string,
  disks: readonly RecordingDisk[] = [],
): string {
  return (
    disks.find((one) => one.name === name)?.label ?? calledPlainly(name, disks)
  )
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

export function narrowingOf(
  disks: readonly RecordingDisk[] | undefined,
  held: readonly string[],
  narrowed: string | undefined,
): DiskChoice[] | undefined {
  const listed = diskChoicesOf(disks ?? [])
  const named = [...(disks ? held : []), narrowed].filter(
    (one) => one !== undefined,
  )
  const unlisted = [...new Set(named)].filter(
    (name) => !listed.some(({ value }) => value === name),
  )
  const choices = [
    ...listed,
    ...unlisted.map((value) => ({ value, label: diskSaid(value, disks) })),
  ]

  return choices.length > 1 || narrowed !== undefined ? choices : undefined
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

export interface NextSaid {
  text: string
  recordable: boolean
}

export function nextSaid({
  next,
  disks,
}: Pick<RecordingStorage, 'next' | 'disks'>): NextSaid | undefined {
  if (disks.length === 0) {
    return undefined
  }

  const state = disks.find(({ name }) => name === next)?.state

  if (next === undefined || state === 'missing' || state === 'notWritable') {
    return { text: NOWHERE_TO_RECORD, recordable: false }
  }

  return {
    text: `次の録画は ${diskSaid(next, disks)} に録ります`,
    recordable: true,
  }
}

export function oldDriverSaid(disk: string): string {
  return `driver を更新するまで、保存先は ${disk} だけです`
}

export function storageWriteRefusalOf(
  refusal: Exclude<StorageWrite, { state: 'ok' }>,
  action: string,
): string {
  return refusal.state === 'unauthenticated'
    ? signedOut(action)
    : refusal.message
}
