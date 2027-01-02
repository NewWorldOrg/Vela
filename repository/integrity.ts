import { couldNot } from '@/lib/try-again'
import { EMPTY_VALUE } from '@/lib/empty-value'
import { formatBytes, formatMoment } from '@/lib/format'
import { shapeFor, wordFor } from '@/lib/not-yet-in-this-build'
import { diskSaid } from '@/lib/storage'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import { toInt } from '@/repository/programmes'
import { grouped } from '@/repository/recordings'
import { whatItSaid } from '@/repository/said'
import { getStorageInTime, type RecordingDisk } from '@/repository/storage'

type FindingResponder = components['schemas']['IntegrityFindingResponder']
type CheckResponder = components['schemas']['IntegrityCheckResponder']
type RootResponder = components['schemas']['StorageRootResponder']

export type IntegrityFault = components['schemas']['IntegrityFault']

export interface IntegrityFinding {
  key: string
  id: string
  fault: IntegrityFault
  reason: string
  root: string
  path: string
  recordingId?: string
  size: string
  sizeNote?: string
  noticedAt: string
}

export interface IntegrityCheck {
  ranAt: string
  rootsWalked: number
  rootsOutOfReach: number
  filesRead: number
  ledgerRowsRead: number
  ledgerRowsJudged: number
  ledgerRowsStillWriting: number
  ledgerRowsInRootsOutOfReach: number
}

export interface StorageRoot {
  name: string
  label: string
  free: string
  total: string
  writable: boolean
  recordingsInFlight: number
}

export interface IntegrityResult {
  check?: IntegrityCheck
  findings: IntegrityFinding[]
  total: number
  roots: StorageRoot[]
  storageProblem?: string
}

export type SweepWrite =
  { state: 'ok'; findings: number } | { state: 'refused'; message: string }

export type FindingDiscarded =
  | { state: 'ok' }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

const UNREADABLE = '整合性チェックの結果を読めませんでした'

const STORAGE_UNREADABLE = '保存先の空き容量を読めませんでした。'

const MOST_PER_PAGE = 200

const REASON: Record<IntegrityFault, string> = {
  sizeDisagrees: '録画の記録とサイズが食い違う',
  noLedgerRow: '録画の記録に対応する行がない',
  fileMissing: '録画の記録に行があるが実ファイルがない',
  fileEmpty: '0 バイト',
  emptyThoughComplete: '0 バイト(録画は完走している)',
  thumbnailMissing: 'サムネイルは作成済みだが画像ファイルがない',
}

export async function getIntegrity(): Promise<IntegrityResult> {
  const client = carinaClient()
  const [listing, storage, held] = await Promise.all([
    client.GET('/api/recordings/integrity', {
      params: { query: { page: 1, perPage: MOST_PER_PAGE } },
    }),
    client.GET('/api/storage'),
    getStorageInTime(),
  ])

  if (listing.error || !listing.data?.data) {
    throw new Error(whatItSaid(listing.error, listing.data) || UNREADABLE)
  }

  const answered = listing.data.data
  const roots = storage.data?.data?.roots
  return {
    check: answered.check ? toCheck(answered.check) : undefined,
    findings: answered.items.map(toFinding(held?.disks)),
    total: toInt(answered.total),
    roots: (roots ?? []).map(toRoot(held?.disks)),
    storageProblem: roots ? undefined : STORAGE_UNREADABLE,
  }
}

export async function runIntegrityCheck(): Promise<SweepWrite> {
  const { data, error, response } = await carinaClient().POST(
    '/api/recordings/integrity/run',
  )

  if (response.ok && data?.data) {
    return { state: 'ok', findings: toInt(data.data.findings) }
  }

  return { state: 'refused', message: refusalOf(response, error?.data) }
}

type SweepRefused = components['schemas']['IntegritySweepRefusedResponder']
type SweepDone = components['schemas']['IntegritySweepResponder']

const ALREADY_RUNNING =
  '別の整合性チェックが実行中のため、実行できませんでした。終わってからもう一度お試しください。'

const TOO_SOON = '直前の整合性チェックから間がないため、実行できませんでした。'

function refusalOf(
  response: Response,
  answered: SweepRefused | SweepDone | null | undefined,
): string {
  if (!answered || !('refusal' in answered)) {
    return couldNot('整合性チェックを実行できませんでした')
  }

  if (answered.refusal === 'oneIsAlreadyRunning') {
    return ALREADY_RUNNING
  }

  if (answered.refusal === 'tooSoonAfterTheLastOne') {
    return answered.notBefore
      ? `${TOO_SOON}次に実行できるのは ${formatMoment(answered.notBefore)} です。`
      : TOO_SOON
  }

  return couldNot('整合性チェックを実行できませんでした')
}

type FindingRefusal = components['schemas']['FindingDisposalFailure']

type FindingRefused = components['schemas']['IntegrityFindingRefusedResponder']

const RUN_AGAIN = '整合性チェックをもう一度実行してください。'

const DISCARD_REFUSAL: Record<FindingRefusal, string> = {
  noSuchFinding: `この検出結果はもう残っていないため、削除できませんでした。${RUN_AGAIN}`,
  namesARecording:
    'このファイルは録画の記録に結び付いているため、削除できませんでした。録画のほうを削除してください。',
  nothingOnTheDisk:
    'このファイルはもう保存先にないため、削除できませんでした。',
  alreadyThrownAway:
    'このファイルはすでに削除されているため、削除できませんでした。',
  noTimeWasTaken: `検出した時刻を記録する前のチェックの結果のため、削除できませんでした。${RUN_AGAIN}`,
  oneIsAlreadyBeingThrownAway:
    '別のファイルを削除中のため、削除できませんでした。終わってからもう一度お試しください。',
  rootOutOfReach: '保存先に到達できないため、削除できませんでした。',
  fileChanged: `検出の後にファイルが変わったため、削除できませんでした。${RUN_AGAIN}`,
  stillBeingWritten: 'このファイルは書き込み中のため、削除できませんでした。',
  filesLeftBehind: 'ファイルを削除しきれませんでした。もう一度お試しください。',
  driverUnreachable: '保存先の一覧を確認できないため、削除できませんでした。',
  driverRefused: '保存先の一覧の確認を断られたため、削除できませんでした。',
  tookTooLong: '保存先の確認に時間がかかりすぎたため、削除できませんでした。',
}

const CANNOT_DISCARD = 'ファイルを削除できませんでした'

export async function discardIntegrityFinding(
  findingId: string,
): Promise<FindingDiscarded> {
  const { error, response } = await carinaClient().POST(
    '/api/recordings/integrity/findings/{findingId}/delete',
    { params: { path: { findingId } } },
  )

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  if (response.ok) {
    return { state: 'ok' }
  }

  const refused = error?.data as FindingRefused | null | undefined
  const refusal = refused
    ? shapeFor(DISCARD_REFUSAL, refused.refusal, undefined)
    : undefined

  return {
    state: 'rejected',
    message: refusal ?? couldNot(CANNOT_DISCARD),
  }
}

function toCheck(check: CheckResponder): IntegrityCheck {
  return {
    ranAt: formatMoment(check.finishedAt),
    rootsWalked: toInt(check.rootsWalked),
    rootsOutOfReach: toInt(check.rootsOutOfReach),
    filesRead: toInt(check.filesRead),
    ledgerRowsRead: toInt(check.ledgerRowsRead),
    ledgerRowsJudged: toInt(check.ledgerRowsJudged),
    ledgerRowsStillWriting: toInt(check.ledgerRowsStillWriting),
    ledgerRowsInRootsOutOfReach: toInt(check.ledgerRowsInRootsOutOfReach),
  }
}

function toFinding(
  disks: readonly RecordingDisk[] | undefined,
): (finding: FindingResponder) => IntegrityFinding {
  return (finding) => {
    const observed = counted(finding.observedSize)
    const ledger = counted(finding.ledgerSize)

    return {
      key: `${finding.outputRoot}/${finding.path}`,
      id: finding.id,
      fault: finding.fault,
      reason: wordFor(REASON, finding.fault),
      root: diskSaid(finding.outputRoot, disks),
      path: finding.path,
      recordingId: finding.recordingId ?? undefined,
      size: observed === undefined ? EMPTY_VALUE : `${grouped(observed)} B`,
      sizeNote:
        ledger === undefined
          ? undefined
          : `録画の記録では ${grouped(ledger)} B`,
      noticedAt: formatMoment(finding.noticedAt),
    }
  }
}

function toRoot(
  disks: readonly RecordingDisk[] | undefined,
): (root: RootResponder) => StorageRoot {
  return (root) => ({
    name: root.name,
    label: diskSaid(root.name, disks),
    free: formatBytes(toInt(root.freeBytes)),
    total: formatBytes(toInt(root.totalBytes)),
    writable: root.writable,
    recordingsInFlight: toInt(root.recordingsInFlight),
  })
}

function counted(value: number | string | null): number | undefined {
  return value == null ? undefined : toInt(value)
}
