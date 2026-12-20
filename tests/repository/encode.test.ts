import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'
import { formatMoment, formatMomentSpan } from '@/lib/format'

interface Sent {
  method: string
  path: string
  query?: Record<string, unknown>
  body?: Record<string, unknown>
}

const NAVIGATION = 'next/navigation'

const STOOD_IN = `data:text/javascript,${encodeURIComponent(
  "export const unstable_rethrow = (error) => { if (error && typeof error === 'object' && 'digest' in error) throw error }",
)}`

registerHooks({
  resolve(specifier, context, next) {
    return specifier === NAVIGATION
      ? { url: STOOD_IN, shortCircuit: true }
      : next(specifier, context)
  },
})

const sent: Sent[] = []

const store: {
  recordings: unknown[]
  jobs: unknown[]
  durations: unknown
  autoRun: unknown
  readStatus: number
  readMessage: string
  writeStatus: number
  writeMessage: string
  rerun: unknown[]
} = {
  recordings: [],
  jobs: [],
  durations: null,
  autoRun: null,
  readStatus: 200,
  readMessage: '',
  writeStatus: 201,
  writeMessage: '',
  rerun: [],
}

const answered = (status: number) => ({ status, ok: status < 400 })

const envelope = (data: unknown) => ({
  data: { status: true, message: '', data },
  response: answered(200),
})

const refusal = (status: number, message: string) => ({
  error: { status: false, message, data: null },
  response: answered(status),
})

const PROFILE = { id: '0f1e2d3c-4b5a-4968-8776-655443322110' }

const DESTINATION = { id: '1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d' }

const DURATIONS = {
  jobs: 5,
  fewestToAverage: 3,
  lookedAtAtMost: 20,
  averageSeconds: 1523.4567,
  from: '2026-09-05T11:33:19.921264Z',
  to: '2026-09-09T02:10:44.001122Z',
}

const AUTO_RUN = {
  automatically: true,
  mostCores: 2,
  coresThisMachineHas: 6,
  subject: ['complete', 'truncated'],
  stored: false,
  updatedAt: null,
  whereArtefactsGo: 'settled',
  codec: 'h265',
  encoder: 'auto',
  resolution: 'asSource',
  deinterlace: 'everyField',
  outputRoot: 'encodes',
  rateFactor: '20',
  quantiser: 26,
  choices: {
    codecs: ['h264', 'h265'],
    encoders: [
      { encoder: 'auto', codecs: ['h264', 'h265'] },
      { encoder: 'software', codecs: ['h264'] },
      { encoder: 'nvenc', codecs: ['h264', 'h265'] },
    ],
    outputRoots: ['encodes'],
  },
  resolvedEncoder: 'nvenc',
  quality: {
    state: 'notMeasured',
    measuredAt: null,
    deltas: [],
    sizeRatio: null,
    secondsPerMinute: null,
    reason: null,
  },
  fallingBehind: null,
}

const RECORDING = {
  id: '0123456789abcdef0123456789abcdef',
  programme: { name: '週末キッチンの手帖' },
  startedAt: '2026-09-03T15:45:02Z',
  outputRoot: 'primary',
}

const COMPLETED = {
  id: '9e8d7c6b-5a49-4837-a625-14f3e2d1c0b9',
  recordingId: RECORDING.id,
  profileId: PROFILE.id,
  destinationId: DESTINATION.id,
  outputRoot: 'encodes',
  status: 'completed',
  attempt: 1,
  queuedAt: '2026-09-05T11:33:07.195192Z',
  startedAt: '2026-09-05T11:33:19.921264Z',
  endedAt: '2026-09-05T12:08:14.217838Z',
  codec: 'h264',
  encoder: 'software',
  route: { asked: 'software', ran: 'software', swerved: null },
  headway: { portion: 1, leftSeconds: 0, at: '2026-09-05T12:08:14.191111Z' },
  quietForSeconds: null,
  stalled: false,
  waitingForAViewer: false,
  failure: null,
  artefactName: '0123456789abcdef0123456789abcdef.0f1e2d3c.mp4',
  replacedAt: null,
}

const RUNNING = {
  ...COMPLETED,
  id: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
  recordingId: 'fedcba9876543210fedcba9876543210',
  status: 'running',
  endedAt: null,
  route: { asked: 'vaapi', ran: 'software', swerved: 'theCardIsOutOfReach' },
  headway: {
    portion: '0.4249',
    leftSeconds: '623',
    at: '2026-09-05T11:41:00Z',
  },
  quietForSeconds: 754,
  stalled: true,
  artefactName: null,
}

function pageOf(items: unknown[]) {
  return {
    items,
    total: items.length,
    currentPage: 1,
    lastPage: 1,
    perPage: 20,
  }
}

const client = () => ({
  GET: async (
    path: string,
    options?: { params?: { query?: Record<string, unknown> } },
  ) => {
    const query = options?.params?.query
    sent.push({ method: 'GET', path, query })

    if (store.readStatus >= 400) {
      return refusal(store.readStatus, store.readMessage)
    }

    switch (path) {
      case '/api/recordings':
        return envelope({
          items: store.recordings,
          total: store.recordings.length,
          currentPage: 1,
          lastPage: 1,
          perPage: 200,
        })
      case '/api/encoding/jobs/durations':
        return envelope(store.durations)
      case '/api/encoding/settings':
        return envelope(store.autoRun)
      case '/api/encoding/jobs': {
        const asked = query?.status as string[] | undefined
        const of = query?.recordingId as string | undefined
        const kept = store.jobs
          .filter(
            (one) =>
              !asked || asked.includes((one as { status: string }).status),
          )
          .filter(
            (one) => !of || (one as { recordingId: string }).recordingId === of,
          )
          .slice(0, Number(query?.perPage ?? store.jobs.length))

        return envelope(pageOf(kept))
      }
      default:
        throw new Error(`unexpected GET ${path}`)
    }
  },
  POST: async (
    path: string,
    options?: {
      params?: { path?: Record<string, string> }
      body?: Record<string, unknown>
    },
  ) => {
    sent.push({ method: 'POST', path, body: options?.body })

    return path === '/api/encoding/jobs/retry'
      ? written({ items: store.rerun })
      : written()
  },
  PUT: async (path: string, options?: { body?: Record<string, unknown> }) => {
    sent.push({ method: 'PUT', path, body: options?.body })

    return written(store.autoRun)
  },
})

function written(data: unknown = null) {
  return store.writeStatus < 400
    ? {
        data: { status: true, message: store.writeMessage, data },
        response: answered(store.writeStatus),
      }
    : refusal(store.writeStatus, store.writeMessage)
}

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

const {
  WHEN_CALLING_OFF,
  WHEN_QUEUEING,
  WHEN_RERUNNING,
  WHEN_ASKING_TO_MEASURE,
  WHEN_SETTLING,
  askEncodeMeasurement,
  callOffEncode,
  getEncodeMaking,
  getEncodeScreen,
  getLatestEncodeJob,
  getStandingArtefact,
  queueEncode,
  rerunEncodes,
  settleEncodeSettings,
  whyItRefused,
  whyItWasNotRerun,
} = await import('@/repository/encode')

const NOW = new Date('2026-09-05T11:53:34Z')

beforeEach(() => {
  sent.length = 0
  store.recordings = [RECORDING]
  store.jobs = [RUNNING, COMPLETED]
  store.durations = DURATIONS
  store.autoRun = AUTO_RUN
  store.readStatus = 200
  store.readMessage = ''
  store.writeStatus = 201
  store.writeMessage = ''
  store.rerun = []
})

test('a recording asks the ledger for its one latest job and nothing more', async () => {
  store.jobs = [
    { ...COMPLETED, waitingForAViewer: true, status: 'queued', endedAt: null },
    RUNNING,
  ]

  const latest = await getLatestEncodeJob(RECORDING.id, NOW)

  assert.deepEqual(sent.at(-1), {
    method: 'GET',
    path: '/api/encoding/jobs',
    query: { recordingId: RECORDING.id, page: 1, perPage: 1 },
  })
  assert.equal(latest?.recordingId, RECORDING.id)
  assert.equal(latest?.status, 'queued')
  assert.equal(latest?.waitingForAViewer, true)
  assert.equal(latest?.cancellable, true)
})

test('a recording nothing was ever queued for has no latest job', async () => {
  store.jobs = [RUNNING]

  assert.equal(await getLatestEncodeJob(RECORDING.id, NOW), undefined)
})

test('the artefact standing for a recording is the completed job no newer one replaced', async () => {
  const replaced = {
    ...COMPLETED,
    id: '1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b',
    replacedAt: '2026-09-05T12:08:15.004Z',
  }

  store.jobs = [RUNNING, replaced, COMPLETED]

  assert.equal(await getStandingArtefact(RECORDING.id), COMPLETED.id)
  assert.deepEqual(sent.at(-1)?.query, {
    status: ['completed'],
    recordingId: RECORDING.id,
    page: 1,
    perPage: 10,
  })
})

test('a recording whose completed jobs were all replaced, or that has none, has no standing artefact', async () => {
  store.jobs = [
    { ...COMPLETED, replacedAt: '2026-09-05T12:08:15.004Z' },
    RUNNING,
  ]

  assert.equal(await getStandingArtefact(RECORDING.id), undefined)

  store.jobs = []

  assert.equal(await getStandingArtefact(RECORDING.id), undefined)
})

test('the screen reads the ledger into names, values and counts', async () => {
  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.jobs.total, 2)
  assert.equal(screen.jobs.status, undefined)
  assert.equal(screen.waiting, 0)
  assert.equal(screen.failed, 0)

  const completed = screen.jobs.items[1]
  assert.equal(completed.title, '週末キッチンの手帖')
  assert.equal(completed.recordedAt, formatMoment('2026-09-03T15:45:02Z'))
  assert.equal(completed.codec, 'h264')
  assert.equal(completed.headway?.percent, 100)
  assert.equal(completed.headway?.leftSeconds, 0)
  assert.equal(completed.headway?.at, '21:08:14')
  assert.equal(completed.endedAt, formatMoment('2026-09-05T12:08:14.217838Z'))
  assert.equal(completed.quietForSeconds, undefined)
  assert.equal(completed.route?.swerved, undefined)
  assert.equal(completed.cancellable, false)
})

test('a job that made its artefact again says why and what it kept, and one that made it once says nothing', async () => {
  store.jobs = [
    { ...RUNNING, remade: 'largerThanTheSource' },
    { ...COMPLETED, remade: 'noSmallerTheSecondTime' },
    { ...COMPLETED, id: '7b6a5948-3726-4154-a3b2-c1d0e9f8a7b6', remade: null },
  ]

  const screen = await getEncodeScreen({}, NOW)

  assert.deepEqual(
    screen.jobs.items.map((one) => one.remade),
    ['largerThanTheSource', 'noSmallerTheSecondTime', undefined],
  )
})

test('a completed job whose artefact a newer one replaced says when, and the standing one says nothing', async () => {
  store.jobs = [
    COMPLETED,
    {
      ...COMPLETED,
      id: '1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b',
      replacedAt: '2026-09-05T12:08:15.004Z',
    },
  ]

  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.jobs.items[0].replacedAt, undefined)
  assert.equal(
    screen.jobs.items[1].replacedAt,
    formatMoment('2026-09-05T12:08:15.004Z'),
  )
  assert.equal(screen.jobs.items[1].status, 'completed')
})

test('a running job carries where it ran, how far it got and how long it has been quiet', async () => {
  const screen = await getEncodeScreen({}, NOW)
  const running = screen.running

  assert.ok(running)
  assert.equal(running.title, undefined)
  assert.equal(running.recordedAt, undefined)
  assert.equal(running.headway?.percent, 42)
  assert.equal(running.headway?.leftSeconds, 623)
  assert.equal(running.elapsedSeconds, 1214)
  assert.equal(running.quietForSeconds, 754)
  assert.equal(running.stalled, true)
  assert.equal(running.cancellable, true)
  assert.deepEqual(running.route, {
    asked: 'vaapi',
    ran: 'software',
    swerved: 'theCardIsOutOfReach',
  })
})

test('the list is narrowed by a status the address names, and the page it names', async () => {
  const screen = await getEncodeScreen({ status: 'completed', page: '2' }, NOW)
  const list = sent.find(
    (one) =>
      one.path === '/api/encoding/jobs' && Number(one.query?.perPage) === 20,
  )

  assert.deepEqual(list?.query, { status: ['completed'], page: 2, perPage: 20 })
  assert.equal(screen.jobs.status, 'completed')
  assert.equal(screen.jobs.items.length, 1)
  assert.equal(screen.jobs.items[0].status, 'completed')
})

test('a status the address misspells narrows nothing', async () => {
  const screen = await getEncodeScreen({ status: 'done' }, NOW)

  assert.equal(screen.jobs.status, undefined)
  assert.equal(screen.jobs.items.length, 2)
})

test('a queue names the recording, and says whether the artefact is made again', async () => {
  assert.deepEqual(await queueEncode(RECORDING.id), { state: 'ok' })
  assert.deepEqual(sent[0].body, {
    recordingId: RECORDING.id,
    makeItAgain: false,
  })

  assert.deepEqual(await queueEncode(RECORDING.id, true), { state: 'ok' })
  assert.deepEqual(sent[1].body, {
    recordingId: RECORDING.id,
    makeItAgain: true,
  })
})

test('a job without a codec, or with a route that ran nowhere, says neither', async () => {
  store.jobs = [{ ...COMPLETED, codec: null, encoder: null, route: null }]

  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.jobs.items[0].codec, undefined)
  assert.equal(screen.jobs.items[0].route, undefined)

  store.jobs = [
    {
      ...COMPLETED,
      route: { asked: null, ran: 'nvenc', swerved: null },
    },
  ]

  const told = await getEncodeScreen({}, NOW)

  assert.deepEqual(told.jobs.items[0].route, {
    asked: 'nvenc',
    ran: 'nvenc',
    swerved: undefined,
  })
})

const REFUSED: [typeof WHEN_QUEUEING, string, string][] = [
  [
    WHEN_QUEUEING,
    'recordingId: A recording is named by the thirty-two hexadecimal digits the ledger holds, without separators.',
    '対象を正しく指定できていないため、エンコードできませんでした。',
  ],
  [
    WHEN_QUEUEING,
    `The ledger holds no recording ${RECORDING.id}.`,
    'この録画は残っていないため、エンコードできませんでした。',
  ],
  [
    WHEN_QUEUEING,
    `Recording ${RECORDING.id} is still being written, and is encoded once it has ended.`,
    'この録画はまだ書き込み中のため、エンコードできませんでした。',
  ],
  [
    WHEN_QUEUEING,
    `Recording ${RECORDING.id} failed, so there is nothing to encode.`,
    'この録画は失敗しているため、エンコードできませんでした。',
  ],
  [
    WHEN_QUEUEING,
    `Recording ${RECORDING.id} already has job ${RUNNING.id} running; it is not queued twice.`,
    'この録画のエンコードはすでに待機中か実行中のため、登録できませんでした。',
  ],
  [
    WHEN_QUEUEING,
    `Recording ${RECORDING.id} already has job ${RUNNING.id} waiting; it is not queued twice.`,
    'この録画のエンコードはすでに待機中か実行中のため、登録できませんでした。',
  ],
  [
    WHEN_QUEUEING,
    `Recording ${RECORDING.id} was already encoded with profile ${PROFILE.id} by job ${COMPLETED.id}, and a recording has one artefact at most unless it is asked for again.`,
    'この録画はすでにエンコード済みのため、登録できませんでした。',
  ],
  [
    WHEN_CALLING_OFF,
    'A job is named by a UUID, and never by one that is all zeroes.',
    '対象を正しく指定できていないため、中止できませんでした。',
  ],
  [
    WHEN_CALLING_OFF,
    `The ledger holds no job ${COMPLETED.id}.`,
    'このジョブは残っていないため、中止できませんでした。',
  ],
  [
    WHEN_CALLING_OFF,
    `Job ${COMPLETED.id} already ended as Completed, and cannot be called off.`,
    'このジョブはすでに終わっているため、中止できませんでした。',
  ],
  [
    WHEN_CALLING_OFF,
    `Job ${RUNNING.id} moved in the ledger while it was being called off; read it again.`,
    'このジョブは中止の途中で状態が変わったため、中止できませんでした。',
  ],
  [
    WHEN_QUEUEING,
    'The encode settings name no output root this process holds for writing, so there is nowhere to put an artefact and nothing is queued.',
    '保存先が決まっていないため、エンコードできませんでした。',
  ],
  [
    WHEN_SETTLING,
    'codec: one of H264, H265.',
    'コーデックの指定が正しくないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'codec: one of the codecs this machine offers.',
    'この機械ではこのコーデックを作れないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'codec: one of the codecs the chosen encoder offers on this machine.',
    '選んだエンコーダではこのコーデックを作れないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'encoder: one of Auto, Software, Vaapi, Nvenc.',
    'エンコーダの指定が正しくないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'encoder: one of the encoders this machine offers.',
    'この機械にはこのエンコーダがないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'resolution: one of AsSource, FullHd, Hd.',
    '解像度の指定が正しくないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'deinterlace: one of Leave, EveryFrame, EveryField.',
    'フレームレートの指定が正しくないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'outputRoot: a root this process holds for writing; the roots the recordings are read from take no artefact.',
    'この出力ルートにはエンコードしたファイルを置けないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'automatically: expected whether a recording that ends is queued for encoding without anyone asking.',
    '自動実行の指定が入っていないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    "mostCores: expected how many of this machine's cores a run may take.",
    '使用コア数の上限が入っていないため、保存できませんでした。',
  ],
  [
    WHEN_SETTLING,
    'mostCores: expected a whole number of cores from 1 to 6, which is how many this machine has.',
    '使用コア数の上限がこの機械のコア数の範囲にないため、保存できませんでした。',
  ],
]

test('every sentence the encode endpoints refuse with, as Carina writes it, is read into one Japanese one', () => {
  for (const [asking, said, message] of REFUSED) {
    assert.equal(whyItRefused(asking, said), message)
    assert.doesNotMatch(whyItRefused(asking, said), /\(\d{3}\)。$/)
  }
})

test('a refusal that names several fields at once names them in one sentence', () => {
  assert.equal(
    whyItRefused(
      WHEN_SETTLING,
      'codec: one of H264, H265. encoder: one of the encoders this machine offers. resolution: one of AsSource, FullHd, Hd.',
    ),
    'コーデックの指定が正しくない、この機械にはこのエンコーダがない、解像度の指定が正しくないため、保存できませんでした。',
  )
})

test('a refusal nothing accounts for is a number, and never the sentence the API sent', () => {
  assert.equal(
    whyItRefused(WHEN_SETTLING, 'The ledger would not take the settings.'),
    'エンコードの設定を保存できませんでした。時間をおいてからもう一度お試しください。',
  )
  assert.equal(
    whyItRefused(WHEN_QUEUEING, undefined),
    'エンコードを登録できませんでした。時間をおいてからもう一度お試しください。',
  )
})

test('each refusal of a queue is read from the sentence the API answers with', async () => {
  for (const [asking, said, message] of REFUSED) {
    if (asking !== WHEN_QUEUEING) {
      continue
    }

    store.writeStatus = 409
    store.writeMessage = said

    assert.deepEqual(await queueEncode(RECORDING.id), {
      state: 'rejected',
      message,
    })
  }

  store.writeStatus = 401
  assert.deepEqual(await queueEncode(RECORDING.id), {
    state: 'unauthenticated',
  })
})

test('each refusal of the settings is read from the sentence the API answers with', async () => {
  for (const [asking, said, message] of REFUSED) {
    if (asking !== WHEN_SETTLING) {
      continue
    }

    store.writeStatus = 400
    store.writeMessage = said

    assert.deepEqual(await settleEncodeSettings(DRAFT), {
      state: 'rejected',
      message,
    })
  }

  store.writeStatus = 401
  assert.deepEqual(await settleEncodeSettings(DRAFT), {
    state: 'unauthenticated',
  })
})

test('calling a job off is refused once it has ended', async () => {
  store.writeStatus = 200
  assert.deepEqual(await callOffEncode(RUNNING.id), { state: 'ok' })
  assert.equal(sent[0].path, '/api/encoding/jobs/{id}/cancel')

  store.writeStatus = 409
  store.writeMessage = `Job ${COMPLETED.id} already ended as Completed, and cannot be called off.`
  assert.deepEqual(await callOffEncode(COMPLETED.id), {
    state: 'rejected',
    message: 'このジョブはすでに終わっているため、中止できませんでした。',
  })
})

test('a job the ledger no longer holds cannot be called off, and says so', async () => {
  store.writeStatus = 404
  store.writeMessage = 'The ledger holds no job x.'
  assert.deepEqual(await callOffEncode(COMPLETED.id), {
    state: 'rejected',
    message: 'このジョブは残っていないため、中止できませんでした。',
  })

  store.writeStatus = 500
  store.writeMessage = 'The ledger would not take the cancellation.'
  assert.deepEqual(await callOffEncode(RUNNING.id), {
    state: 'rejected',
    message:
      'このジョブを中止できませんでした。時間をおいてからもう一度お試しください。',
  })

  store.writeStatus = 401
  assert.deepEqual(await callOffEncode(RUNNING.id), {
    state: 'unauthenticated',
  })
})

test('a ledger that cannot be read throws what the API said about it', async () => {
  store.readStatus = 503
  store.readMessage = 'The encoding ledger is out of reach.'

  await assert.rejects(
    () => getEncodeMaking(),
    /The encoding ledger is out of reach\./,
  )

  store.readMessage = ''
  await assert.rejects(
    () => getEncodeMaking(),
    /エンコードの台帳を読めませんでした/,
  )
})

test('the screen says how long the jobs that finished took, and over what window', async () => {
  const screen = await getEncodeScreen({}, NOW)

  assert.deepEqual(screen.spells, {
    jobs: 5,
    fewestToAverage: 3,
    averageSeconds: 1523,
    from: formatMoment('2026-09-05T11:33:19.921264Z'),
    to: formatMoment('2026-09-09T02:10:44.001122Z'),
  })
})

test('an average is not made of fewer jobs than it takes, and an empty ledger is not nought seconds', async () => {
  store.durations = { ...DURATIONS, jobs: 2, averageSeconds: null }

  const few = await getEncodeScreen({}, NOW)

  assert.equal(few.spells.jobs, 2)
  assert.equal(few.spells.averageSeconds, undefined)
  assert.equal(few.spells.fewestToAverage, 3)
  assert.equal(few.spells.from, formatMoment('2026-09-05T11:33:19.921264Z'))

  store.durations = {
    ...DURATIONS,
    jobs: 0,
    averageSeconds: null,
    from: null,
    to: null,
  }

  const none = await getEncodeScreen({}, NOW)

  assert.equal(none.spells.jobs, 0)
  assert.equal(none.spells.averageSeconds, undefined)
  assert.equal(none.spells.from, undefined)
  assert.equal(none.spells.to, undefined)
})

test('how the queue runs when nobody asked comes back with what the machine has', async () => {
  const screen = await getEncodeScreen({}, NOW)

  assert.deepEqual(screen.autoRun, {
    automatically: true,
    mostCores: 2,
    coresThisMachineHas: 6,
    stored: false,
    whereArtefactsGo: 'settled',
    codec: 'h265',
    encoder: 'auto',
    resolution: 'asSource',
    deinterlace: 'everyField',
    outputRoot: 'encodes',
    rateFactor: 20,
    quantiser: 26,
    choices: AUTO_RUN.choices,
    resolvedEncoder: 'nvenc',
    quality: { state: 'notMeasured', measuredAt: undefined, reason: undefined },
    fallingBehind: undefined,
  })
})

test('a quality that was measured says when, and one being measured again keeps the time of the last', async () => {
  store.autoRun = {
    ...AUTO_RUN,
    quality: {
      state: 'measured',
      measuredAt: '2026-09-09T02:11:07.552314Z',
      deltas: ['-0.05', -0.05],
      sizeRatio: 0.49,
      secondsPerMinute: '12.5',
      reason: null,
    },
  }

  const measured = await getEncodeScreen({}, NOW)

  assert.deepEqual(measured.autoRun.quality, {
    state: 'measured',
    measuredAt: formatMoment('2026-09-09T02:11:07.552314Z'),
    reason: undefined,
  })

  store.autoRun = {
    ...AUTO_RUN,
    quality: {
      ...AUTO_RUN.quality,
      state: 'waiting',
      measuredAt: '2026-09-09T02:11:07.552314Z',
    },
  }

  const waiting = await getEncodeScreen({}, NOW)

  assert.deepEqual(waiting.autoRun.quality, {
    state: 'waiting',
    measuredAt: formatMoment('2026-09-09T02:11:07.552314Z'),
    reason: undefined,
  })

  store.autoRun = {
    ...AUTO_RUN,
    quality: {
      ...AUTO_RUN.quality,
      state: 'failed',
      reason: 'nothingMade',
    },
  }

  const failed = await getEncodeScreen({}, NOW)

  assert.deepEqual(failed.autoRun.quality, {
    state: 'failed',
    measuredAt: undefined,
    reason: 'nothingMade',
  })
})

test('settings that keep up answer no falling behind, and ones that fall behind say why and the hours as a number', async () => {
  store.autoRun = { ...AUTO_RUN, fallingBehind: null }

  assert.equal(
    (await getEncodeScreen({}, NOW)).autoRun.fallingBehind,
    undefined,
  )

  store.autoRun = {
    ...AUTO_RUN,
    fallingBehind: { reason: 'slowerThanRealTime', backlogHours: null },
  }

  assert.deepEqual((await getEncodeScreen({}, NOW)).autoRun.fallingBehind, {
    reason: 'slowerThanRealTime',
    backlogHours: undefined,
  })

  store.autoRun = {
    ...AUTO_RUN,
    fallingBehind: { reason: 'backlog', backlogHours: '30.4' },
  }

  assert.deepEqual((await getEncodeScreen({}, NOW)).autoRun.fallingBehind, {
    reason: 'backlog',
    backlogHours: 30.4,
  })
})

test('settings nothing here can encode say no encoder is in use', async () => {
  store.autoRun = { ...AUTO_RUN, resolvedEncoder: null }

  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.autoRun.resolvedEncoder, undefined)
})

test('asking to measure again posts nothing but the asking', async () => {
  store.writeStatus = 202

  assert.deepEqual(await askEncodeMeasurement(), { state: 'ok' })
  assert.equal(sent[0].method, 'POST')
  assert.equal(sent[0].path, '/api/encoding/measurement')
  assert.equal(sent[0].body, undefined)

  store.writeStatus = 409
  store.writeMessage =
    "The encoder these settings run on is the baseline's own kind, or nothing here can encode them, so there is nothing to measure."
  assert.deepEqual(await askEncodeMeasurement(), {
    state: 'rejected',
    message: 'この設定には測定するものがないため、再測定できませんでした。',
  })

  store.writeStatus = 500
  store.writeMessage = 'Something else entirely.'
  assert.deepEqual(await askEncodeMeasurement(), {
    state: 'rejected',
    message: `${WHEN_ASKING_TO_MEASURE.fell}。時間をおいてからもう一度お試しください。`,
  })

  store.writeStatus = 401
  assert.deepEqual(await askEncodeMeasurement(), { state: 'unauthenticated' })
})

test('settings that name no output root say so, and a recording is told the same', async () => {
  store.autoRun = {
    ...AUTO_RUN,
    whereArtefactsGo: 'nothingIsDefined',
    outputRoot: null,
  }

  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.autoRun.whereArtefactsGo, 'nothingIsDefined')
  assert.equal(screen.autoRun.outputRoot, undefined)
  assert.deepEqual(await getEncodeMaking(), {
    codec: 'h265',
    resolution: 'asSource',
    deinterlace: 'everyField',
    whereArtefactsGo: 'nothingIsDefined',
    outputRoot: undefined,
  })
})

test('a root the settings still name but nothing can be put in is not told to a recording', async () => {
  store.autoRun = {
    ...AUTO_RUN,
    whereArtefactsGo: 'nothingIsDefined',
    outputRoot: 'gone',
  }

  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.autoRun.outputRoot, 'gone')

  const making = await getEncodeMaking()

  assert.equal(making.whereArtefactsGo, 'nothingIsDefined')
  assert.equal(making.outputRoot, undefined)
})

test('what a recording is encoded with is read from the settings', async () => {
  assert.deepEqual(await getEncodeMaking(), {
    codec: 'h265',
    resolution: 'asSource',
    deinterlace: 'everyField',
    whereArtefactsGo: 'settled',
    outputRoot: 'encodes',
  })
  assert.deepEqual(
    sent.map((one) => one.path),
    ['/api/encoding/settings'],
  )
})

const DRAFT = {
  automatically: false,
  mostCores: 4,
  codec: 'h264' as const,
  encoder: 'software' as const,
  resolution: 'hd' as const,
  deinterlace: 'everyFrame' as const,
  outputRoot: 'encodes',
}

test('settling the settings sends the two values always asked for and only what else was changed', async () => {
  store.writeStatus = 200

  assert.deepEqual(
    await settleEncodeSettings({ automatically: false, mostCores: 4 }),
    { state: 'ok' },
  )
  assert.equal(sent[0].method, 'PUT')
  assert.equal(sent[0].path, '/api/encoding/settings')
  assert.deepEqual(sent[0].body, { automatically: false, mostCores: 4 })

  await settleEncodeSettings({
    automatically: true,
    mostCores: 2,
    encoder: 'software',
    codec: 'h264',
  })
  assert.deepEqual(sent[1].body, {
    automatically: true,
    mostCores: 2,
    encoder: 'software',
    codec: 'h264',
  })

  await settleEncodeSettings(DRAFT)
  assert.deepEqual(sent[2].body, DRAFT)
})

test('a settled row says it was settled', async () => {
  store.autoRun = {
    ...AUTO_RUN,
    automatically: false,
    mostCores: 4,
    stored: true,
    updatedAt: '2026-09-09T02:11:07.552314Z',
  }

  const screen = await getEncodeScreen({}, NOW)

  assert.equal(screen.autoRun.automatically, false)
  assert.equal(screen.autoRun.mostCores, 4)
  assert.equal(screen.autoRun.stored, true)
})

test('running failed jobs again sends their ids together and says, row by row, what became of each', async () => {
  const asked = [
    COMPLETED.id,
    RUNNING.id,
    '7c6b5a49-3827-4615-a403-f2e1d0c9b8a7',
  ]

  store.writeStatus = 200
  store.rerun = [
    { id: asked[0], outcome: 'queued', message: '', job: COMPLETED },
    {
      id: asked[1],
      outcome: 'notFailed',
      message: 'The job stands at Running, and only a failed job is run again.',
      job: null,
    },
    {
      id: asked[2],
      outcome: 'refused',
      message: `The ledger holds no recording ${RECORDING.id}.`,
      job: null,
    },
  ]

  assert.deepEqual(await rerunEncodes(asked), {
    state: 'ok',
    items: [
      { id: asked[0], outcome: 'queued', reason: undefined },
      {
        id: asked[1],
        outcome: 'notFailed',
        reason: 'このジョブは失敗していないため、再実行できませんでした。',
      },
      {
        id: asked[2],
        outcome: 'refused',
        reason: 'この録画は残っていないため、再実行できませんでした。',
      },
    ],
  })
  assert.deepEqual(sent[0], {
    method: 'POST',
    path: '/api/encoding/jobs/retry',
    body: { ids: asked },
  })
})

test('every reason a job is not run again is one Japanese sentence', () => {
  assert.equal(whyItWasNotRerun('queued', ''), undefined)
  assert.equal(
    whyItWasNotRerun('noSuchJob', 'The ledger holds no such job.'),
    'このジョブは残っていないため、再実行できませんでした。',
  )
  assert.equal(
    whyItWasNotRerun(
      'alreadyInTheQueue',
      `Recording ${RECORDING.id} already has job x queued.`,
    ),
    'この録画のエンコードはすでに待機中か実行中のため、再実行できませんでした。',
  )
  assert.equal(
    whyItWasNotRerun(
      'alreadyEncoded',
      `Recording ${RECORDING.id} is already encoded with profile x.`,
    ),
    'この録画はすでにエンコード済みのため、再実行できませんでした。',
  )
  assert.equal(
    whyItWasNotRerun(
      'refused',
      'The recording failed, so there is nothing to encode.',
    ),
    'この録画は失敗しているため、エンコードできませんでした。',
  )
  assert.equal(
    whyItWasNotRerun('refused', 'Something this build has never heard of.'),
    couldNotSaying(WHEN_RERUNNING.fell),
  )
  assert.equal(
    whyItWasNotRerun('aLaterOutcome' as never, ''),
    couldNotSaying(WHEN_RERUNNING.fell),
  )
})

test('running failed jobs again is refused as a whole with one sentence, and says when the sign-in is gone', async () => {
  store.writeStatus = 400
  store.writeMessage = 'ids: between one and 100 job ids.'
  assert.deepEqual(await rerunEncodes([]), {
    state: 'rejected',
    message:
      '選んだジョブを再実行できませんでした。時間をおいてからもう一度お試しください。',
  })

  store.writeStatus = 401
  assert.deepEqual(await rerunEncodes([COMPLETED.id]), {
    state: 'unauthenticated',
  })
})

function couldNotSaying(fell: string): string {
  return `${fell}。時間をおいてからもう一度お試しください。`
}
