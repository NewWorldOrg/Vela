import { couldNot } from '@/lib/try-again'
import { formatMoment } from '@/lib/format'
import { shapeFor } from '@/lib/not-yet-in-this-build'
import {
  callsOff,
  headwayPercent,
  jobStatusIn,
  pageIn,
  secondsBetween,
} from '@/lib/encode'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import type {
  Deinterlace,
  EncodeCodec,
  EncodeEncoder,
  EncodeEncoderChoice,
  EncodeFailure,
  EncodeJobStatus,
  EncodeQualityReason,
  EncodeFallingBehindReason,
  EncodeQualityState,
  EncodeRemake,
  EncodeRerunOutcome,
  EncodeResolution,
  EncodeSwerve,
  WhereArtefactsGo,
} from '@/repository/encode-terms'
import { toInt } from '@/repository/programmes'
import {
  clockWithSeconds,
  listRecordingNames,
  type RecordingName,
} from '@/repository/recordings'
import { whatItSaid } from '@/repository/said'

type JobResponder = components['schemas']['EncodeJobResponder']
type JobPageResponder = components['schemas']['EncodeJobListResponder']
type DurationsResponder = components['schemas']['EncodeDurationsResponder']
type AutoRunResponder = components['schemas']['EncodeAutoRunResponder']

export interface EncodeHeadway {
  percent?: number
  leftSeconds?: number
  at: string
}

export interface EncodeRoute {
  asked: EncodeEncoder
  ran: EncodeEncoder
  swerved?: EncodeSwerve
}

export interface EncodeFailureDetail {
  failure: EncodeFailure
  noticedAt: string
}

export interface EncodeJob {
  id: string
  recordingId: string
  title?: string
  recordedAt?: string
  codec?: EncodeCodec
  outputRoot: string
  status: EncodeJobStatus
  attempt: number
  queuedAt: string
  startedAt?: string
  endedAt?: string
  elapsedSeconds?: number
  headway?: EncodeHeadway
  quietForSeconds?: number
  stalled: boolean
  waitingForAViewer: boolean
  route?: EncodeRoute
  failure?: EncodeFailureDetail
  artefactName?: string
  replacedAt?: string
  remade?: EncodeRemake
  cancellable: boolean
}

export interface EncodeJobsPage {
  items: EncodeJob[]
  total: number
  page: number
  lastPage: number
  perPage: number
  status?: EncodeJobStatus
}

export interface EncodeSpells {
  jobs: number
  fewestToAverage: number
  averageSeconds?: number
  from?: string
  to?: string
}

export interface EncodeAutoRun {
  automatically: boolean
  mostCores: number
  coresThisMachineHas: number
  stored: boolean
  whereArtefactsGo: WhereArtefactsGo
  codec: EncodeCodec
  encoder: EncodeEncoderChoice
  resolution: EncodeResolution
  deinterlace: Deinterlace
  outputRoot?: string
  rateFactor: number
  quantiser: number
  choices: EncodeSettingsChoices
  resolvedEncoder?: EncodeEncoder
  quality: EncodeQuality
  fallingBehind?: EncodeFallingBehind
}

export interface EncodeFallingBehind {
  reason: EncodeFallingBehindReason
  backlogHours?: number
}

export interface EncodeQuality {
  state: EncodeQualityState
  measuredAt?: string
  reason?: EncodeQualityReason
}

export interface EncodeEncoderOffer {
  encoder: EncodeEncoderChoice
  codecs: EncodeCodec[]
}

export interface EncodeSettingsChoices {
  codecs: EncodeCodec[]
  encoders: EncodeEncoderOffer[]
  outputRoots: string[]
}

export interface EncodeSettingsDraft {
  automatically: boolean
  mostCores: number
  codec?: EncodeCodec
  encoder?: EncodeEncoderChoice
  resolution?: EncodeResolution
  deinterlace?: Deinterlace
  outputRoot?: string
}

export interface EncodeScreen {
  jobs: EncodeJobsPage
  running: EncodeJob | null
  waiting: number
  failed: number
  spells: EncodeSpells
  autoRun: EncodeAutoRun
}

export interface EncodeQuery {
  status?: string | string[]
  page?: string | string[]
}

export type EncodeWrite =
  | { state: 'ok' }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

export interface EncodeRerunRow {
  id: string
  outcome: EncodeRerunOutcome
  reason?: string
}

export type EncodeRerun =
  | { state: 'ok'; items: EncodeRerunRow[] }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

const JOBS_PER_PAGE = 20

const UNREADABLE = 'エンコードの台帳を読めませんでした'

export async function getEncodeScreen(
  query: EncodeQuery = {},
  now: Date = new Date(),
): Promise<EncodeScreen> {
  const status = jobStatusIn(query.status)
  const page = pageIn(query.page)
  const [names, jobs, running, waiting, failed, spells, autoRun] =
    await Promise.all([
      listRecordingNames(),
      fetchJobs({ status, page, perPage: JOBS_PER_PAGE }),
      fetchJobs({ status: 'running', page: 1, perPage: 1 }),
      fetchJobs({ status: 'queued', page: 1, perPage: 1 }),
      fetchJobs({ status: 'failed', page: 1, perPage: 1 }),
      fetchDurations(),
      fetchAutoRun(),
    ])
  const toJob = (one: JobResponder) => toEncodeJob(one, names, now)

  return {
    jobs: {
      items: jobs.items.map(toJob),
      total: toInt(jobs.total),
      page: toInt(jobs.currentPage),
      lastPage: toInt(jobs.lastPage),
      perPage: toInt(jobs.perPage),
      status,
    },
    running: running.items[0] ? toJob(running.items[0]) : null,
    waiting: toInt(waiting.total),
    failed: toInt(failed.total),
    spells: toSpells(spells),
    autoRun: toAutoRun(autoRun),
  }
}

export type EncodeMaking = Pick<
  EncodeAutoRun,
  'codec' | 'resolution' | 'deinterlace' | 'whereArtefactsGo' | 'outputRoot'
>

export async function getEncodeMaking(): Promise<EncodeMaking> {
  const { codec, resolution, deinterlace, whereArtefactsGo, outputRoot } =
    toAutoRun(await fetchAutoRun())

  return {
    codec,
    resolution,
    deinterlace,
    whereArtefactsGo,
    outputRoot: whereArtefactsGo === 'settled' ? outputRoot : undefined,
  }
}

const NO_RECORDING_NAMED: ReadonlyMap<string, RecordingName> = new Map()

export async function getLatestEncodeJob(
  recordingId: string,
  now: Date = new Date(),
): Promise<EncodeJob | undefined> {
  const latest = await fetchJobs({ recordingId, page: 1, perPage: 1 })

  return latest.items[0]
    ? toEncodeJob(latest.items[0], NO_RECORDING_NAMED, now)
    : undefined
}

const COMPLETED_LOOKED_THROUGH = 10

export async function getStandingArtefact(
  recordingId: string,
): Promise<string | undefined> {
  const completed = await fetchJobs({
    status: 'completed',
    recordingId,
    page: 1,
    perPage: COMPLETED_LOOKED_THROUGH,
  })

  return completed.items.find(
    (one) => one.artefactName !== null && one.replacedAt === null,
  )?.id
}

export interface EncodeAsking {
  did: string
  fell: string
}

export const WHEN_QUEUEING: EncodeAsking = {
  did: 'エンコード',
  fell: 'エンコードを登録できませんでした',
}

export const WHEN_CALLING_OFF: EncodeAsking = {
  did: '中止',
  fell: 'このジョブを中止できませんでした',
}

export const WHEN_RERUNNING: EncodeAsking = {
  did: '再実行',
  fell: 'このジョブを再実行できませんでした',
}

export const WHEN_RERUNNING_TOGETHER: EncodeAsking = {
  did: '再実行',
  fell: '選んだジョブを再実行できませんでした',
}

export const WHEN_ASKING_TO_MEASURE: EncodeAsking = {
  did: '再測定',
  fell: '再測定を登録できませんでした',
}

export const WHEN_SETTLING: EncodeAsking = {
  did: '保存',
  fell: 'エンコードの設定を保存できませんでした',
}

const DRIVER_OUT_OF_REACH = 'driver に接続できないため、'

const REFUSAL_SAYINGS: [RegExp, string][] = [
  [
    /failed, so there is nothing to encode/i,
    'この録画は失敗しているため、エンコードできませんでした。',
  ],
  [
    /already has job/i,
    'この録画のエンコードはすでに待機中か実行中のため、登録できませんでした。',
  ],
  [
    /already encoded with profile/i,
    'この録画はすでにエンコード済みのため、登録できませんでした。',
  ],
]

const REFUSED_FIELDS: [RegExp, string][] = [
  [
    /\bcodec: one of the codecs the chosen encoder/i,
    '選んだエンコーダではこのコーデックを作れない',
  ],
  [
    /\bcodec: one of the codecs this machine/i,
    'この機械ではこのコーデックを作れない',
  ],
  [/\bcodec: one of (?!the codecs)/i, 'コーデックの指定が正しくない'],
  [
    /\bencoder: one of the encoders this machine/i,
    'この機械にはこのエンコーダがない',
  ],
  [/\bencoder: one of (?!the encoders)/i, 'エンコーダの指定が正しくない'],
  [/\bresolution:/i, '解像度の指定が正しくない'],
  [/\bdeinterlace:/i, 'フレームレートの指定が正しくない'],
  [
    /\boutputRoot: a root this process holds/i,
    'この出力ルートにはエンコードしたファイルを置けない',
  ],
  [/\bautomatically:/i, '自動実行の指定が入っていない'],
  [/\bmostCores: expected how many/i, '使用コア数の上限が入っていない'],
  [
    /\bmostCores: expected a whole number/i,
    '使用コア数の上限がこの機械のコア数の範囲にない',
  ],
]

const REFUSAL_REASONS: [RegExp, string][] = [
  [/holds no recording/i, 'この録画は残っていないため、'],
  [/still being written/i, 'この録画はまだ書き込み中のため、'],
  [/nowhere to put an artefact/i, '保存先が決まっていないため、'],
  [/nothing to measure/i, 'この設定には測定するものがないため、'],
  [/holds no job/i, 'このジョブは残っていないため、'],
  [/already ended as/i, 'このジョブはすでに終わっているため、'],
  [/moved in the ledger/i, 'このジョブは中止の途中で状態が変わったため、'],
  [/the driver does not answer/i, DRIVER_OUT_OF_REACH],
  [
    /is named by a UUID|is named by the thirty-two hexadecimal digits/i,
    '対象を正しく指定できていないため、',
  ],
]

export function whyItRefused(
  asking: EncodeAsking,
  said: string | undefined,
): string {
  const heard = said ?? ''
  const saying = REFUSAL_SAYINGS.find(([reads]) => reads.test(heard))

  if (saying) {
    return saying[1]
  }

  const fields = REFUSED_FIELDS.filter(([reads]) => reads.test(heard))

  if (fields.length > 0) {
    const why = fields.map(([, reason]) => reason).join('、')

    return `${why}ため、${asking.did}できませんでした。`
  }

  const reason = REFUSAL_REASONS.find(([reads]) => reads.test(heard))

  if (reason) {
    return `${reason[1]}${asking.did}できませんでした。`
  }

  return couldNot(asking.fell)
}

const RERUN_REASONS: Record<
  Exclude<EncodeRerunOutcome, 'queued' | 'refused'>,
  string
> = {
  noSuchJob: 'このジョブは残っていないため、',
  notFailed: 'このジョブは失敗していないため、',
  alreadyInTheQueue: 'この録画のエンコードはすでに待機中か実行中のため、',
  alreadyEncoded: 'この録画はすでにエンコード済みのため、',
}

export function whyItWasNotRerun(
  outcome: EncodeRerunOutcome,
  said: string,
): string | undefined {
  if (outcome === 'queued') {
    return undefined
  }

  if (outcome === 'refused') {
    return whyItRefused(WHEN_RERUNNING, said)
  }

  const reason = shapeFor(RERUN_REASONS, outcome, undefined)

  return reason === undefined
    ? couldNot(WHEN_RERUNNING.fell)
    : `${reason}${WHEN_RERUNNING.did}できませんでした。`
}

export async function queueEncode(
  recordingId: string,
  makeItAgain = false,
): Promise<EncodeWrite> {
  const { error, response } = await carinaClient().POST('/api/encoding/jobs', {
    body: { recordingId, makeItAgain },
  })

  return toWrite(response, whatItSaid(error), WHEN_QUEUEING)
}

export async function rerunEncodes(ids: string[]): Promise<EncodeRerun> {
  const { data, error, response } = await carinaClient().POST(
    '/api/encoding/jobs/retry',
    { body: { ids } },
  )

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  const items = data?.data?.items

  if (!response.ok || items === undefined) {
    return {
      state: 'rejected',
      message: whyItRefused(WHEN_RERUNNING_TOGETHER, whatItSaid(error, data)),
    }
  }

  return {
    state: 'ok',
    items: items.map((one) => ({
      id: one.id,
      outcome: one.outcome,
      reason: whyItWasNotRerun(one.outcome, one.message),
    })),
  }
}

export async function callOffEncode(id: string): Promise<EncodeWrite> {
  const { error, response } = await carinaClient().POST(
    '/api/encoding/jobs/{id}/cancel',
    { params: { path: { id } } },
  )

  return toWrite(response, whatItSaid(error), WHEN_CALLING_OFF)
}

export async function settleEncodeSettings(
  draft: EncodeSettingsDraft,
): Promise<EncodeWrite> {
  const { error, response } = await carinaClient().PUT(
    '/api/encoding/settings',
    { body: draft },
  )

  return toWrite(response, whatItSaid(error), WHEN_SETTLING)
}

export async function askEncodeMeasurement(): Promise<EncodeWrite> {
  const { error, response } = await carinaClient().POST(
    '/api/encoding/measurement',
  )

  return toWrite(response, whatItSaid(error), WHEN_ASKING_TO_MEASURE)
}

function toWrite(
  response: Response,
  said: string | undefined,
  asking: EncodeAsking,
): EncodeWrite {
  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  if (response.ok) {
    return { state: 'ok' }
  }

  return {
    state: 'rejected',
    message: whyItRefused(asking, said),
  }
}

async function fetchJobs(query: {
  status?: EncodeJobStatus
  recordingId?: string
  page: number
  perPage: number
}): Promise<JobPageResponder> {
  const { data, error } = await carinaClient().GET('/api/encoding/jobs', {
    params: {
      query: {
        ...(query.status ? { status: [query.status] } : {}),
        ...(query.recordingId ? { recordingId: query.recordingId } : {}),
        page: query.page,
        perPage: query.perPage,
      },
    },
  })

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return data.data
}

async function fetchDurations(): Promise<DurationsResponder> {
  const { data, error } = await carinaClient().GET(
    '/api/encoding/jobs/durations',
  )

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return data.data
}

async function fetchAutoRun(): Promise<AutoRunResponder> {
  const { data, error } = await carinaClient().GET('/api/encoding/settings')

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return data.data
}

function toSpells(one: DurationsResponder): EncodeSpells {
  return {
    jobs: toInt(one.jobs),
    fewestToAverage: toInt(one.fewestToAverage),
    averageSeconds:
      one.averageSeconds === null
        ? undefined
        : Math.round(Number(one.averageSeconds)),
    from: one.from ? formatMoment(one.from) : undefined,
    to: one.to ? formatMoment(one.to) : undefined,
  }
}

function toAutoRun(one: AutoRunResponder): EncodeAutoRun {
  return {
    automatically: one.automatically,
    mostCores: toInt(one.mostCores),
    coresThisMachineHas: toInt(one.coresThisMachineHas),
    stored: one.stored,
    whereArtefactsGo: one.whereArtefactsGo,
    codec: one.codec,
    encoder: one.encoder,
    resolution: one.resolution,
    deinterlace: one.deinterlace,
    outputRoot: one.outputRoot ?? undefined,
    rateFactor: toInt(one.rateFactor),
    quantiser: toInt(one.quantiser),
    choices: {
      codecs: one.choices.codecs,
      encoders: one.choices.encoders.map((each) => ({
        encoder: each.encoder,
        codecs: each.codecs,
      })),
      outputRoots: one.choices.outputRoots,
    },
    resolvedEncoder: one.resolvedEncoder ?? undefined,
    quality: {
      state: one.quality.state,
      measuredAt: one.quality.measuredAt
        ? formatMoment(one.quality.measuredAt)
        : undefined,
      reason: one.quality.reason ?? undefined,
    },
    fallingBehind: toFallingBehind(one.fallingBehind),
  }
}

function toFallingBehind(
  one: AutoRunResponder['fallingBehind'],
): EncodeFallingBehind | undefined {
  if (!one) {
    return undefined
  }

  return {
    reason: one.reason,
    backlogHours:
      one.backlogHours === null || one.backlogHours === undefined
        ? undefined
        : Number(one.backlogHours),
  }
}

export function toEncodeJob(
  one: JobResponder,
  names: ReadonlyMap<string, RecordingName>,
  now: Date,
): EncodeJob {
  const recording = names.get(one.recordingId)

  return {
    id: one.id,
    recordingId: one.recordingId,
    title: recording?.title,
    recordedAt: recording ? formatMoment(recording.startedAt) : undefined,
    codec: one.codec ?? undefined,
    outputRoot: one.outputRoot,
    status: one.status,
    attempt: toInt(one.attempt),
    queuedAt: formatMoment(one.queuedAt),
    startedAt: one.startedAt ? formatMoment(one.startedAt) : undefined,
    endedAt: one.endedAt ? formatMoment(one.endedAt) : undefined,
    elapsedSeconds:
      one.status === 'running' && one.startedAt
        ? secondsBetween(one.startedAt, now)
        : undefined,
    headway: one.headway
      ? {
          percent: headwayPercent(one.headway.portion),
          leftSeconds:
            one.headway.leftSeconds === null
              ? undefined
              : toInt(one.headway.leftSeconds),
          at: clockWithSeconds(new Date(one.headway.at)),
        }
      : undefined,
    quietForSeconds:
      one.quietForSeconds === null ? undefined : toInt(one.quietForSeconds),
    stalled: one.stalled,
    waitingForAViewer: one.waitingForAViewer,
    route: toRoute(one.route),
    failure: one.failure
      ? {
          failure: one.failure.failure,
          noticedAt: formatMoment(one.failure.noticedAt),
        }
      : undefined,
    artefactName: one.artefactName ?? undefined,
    replacedAt: one.replacedAt ? formatMoment(one.replacedAt) : undefined,
    remade: one.remade ?? undefined,
    cancellable: callsOff(one.status),
  }
}

function toRoute(one: JobResponder['route']): EncodeRoute | undefined {
  if (!one?.ran) {
    return undefined
  }

  return {
    asked: one.asked ?? one.ran,
    ran: one.ran,
    swerved: one.swerved ?? undefined,
  }
}
