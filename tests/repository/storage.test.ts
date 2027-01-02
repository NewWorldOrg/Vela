import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'

const NAVIGATION = 'next/navigation'

const STOOD_IN = 'vela-stand-in:next/navigation'

registerHooks({
  resolve(specifier, context, next) {
    return specifier === NAVIGATION
      ? { url: STOOD_IN, shortCircuit: true }
      : next(specifier, context)
  },
  load(url, context, next) {
    return url === STOOD_IN
      ? {
          format: 'module',
          source:
            'export const unstable_rethrow = (error) => { if (error?.redirects) { throw error } }',
          shortCircuit: true,
        }
      : next(url, context)
  },
})

interface Options {
  signal?: AbortSignal
  body?: unknown
  params?: { path?: Record<string, string> }
}

interface Sent extends Options {
  asked: string
}

const sent: Sent[] = []

const waited: (AbortSignal | undefined)[] = []

const store: { status: number; data: unknown; thrown?: unknown } = {
  status: 200,
  data: null,
}

function answering(method: string) {
  return async (path: string, { signal, ...options }: Options = {}) => {
    sent.push({ asked: `${method} ${path}`, ...options })
    waited.push(signal)

    if (store.thrown !== undefined) {
      throw store.thrown
    }

    const response = { status: store.status, ok: store.status < 400 }
    const body = { status: response.ok, message: '', data: store.data }

    return response.ok ? { data: body, response } : { error: body, response }
  }
}

const client = () => ({
  GET: answering('GET'),
  POST: answering('POST'),
  PUT: answering('PUT'),
})

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

const {
  askMove,
  callOffMove,
  forgetMoves,
  getRecordingStorage,
  getStorageInTime,
  placeRecordings,
  planMove,
  switchDisk,
} = await import('@/repository/storage')

const CONTRACT = JSON.parse(
  readFileSync(
    new URL('../../repository/client/carina.json', import.meta.url),
    'utf8',
  ),
) as { components: { schemas: Record<string, { enum?: string[] }> } }

const REFUSALS = CONTRACT.components.schemas.StorageRefusal.enum ?? []

const GB = 1024 ** 3

const PRIMARY = {
  name: 'primary',
  folder: null,
  inUse: true,
  state: 'inUse',
  reason: null,
  freeBytes: 31 * GB,
  totalBytes: 1024 * GB,
  recordings: 20,
  recordingBytes: 82 * GB,
  recordingsInFlight: 1,
  move: null,
}

const SHELF = {
  ...PRIMARY,
  name: 'shelf-00000001',
  folder: 'shelf',
  freeBytes: `${797 * GB}`,
  totalBytes: `${3700 * GB}`,
  recordings: '22',
  recordingBytes: `${96 * GB}`,
}

const SCREEN = {
  canFind: true,
  fixed: null,
  next: 'shelf-00000001',
  disks: [PRIMARY, SHELF],
}

beforeEach(() => {
  sent.length = 0
  waited.length = 0
  store.status = 200
  store.data = null
  store.thrown = undefined
})

async function read(screen: unknown) {
  store.data = screen

  const answer = await getRecordingStorage()

  assert.equal(answer.state, 'ok')

  return answer.state === 'ok' ? answer.storage : assert.fail()
}

test('a disk is shown by its folder, and asked for by the name the API gave it', async () => {
  const storage = await read(SCREEN)

  assert.deepEqual(
    sent.map(({ asked }) => asked),
    ['GET /api/storage/disks'],
  )
  assert.deepEqual(storage, {
    choosable: true,
    placement: { mode: 'auto' },
    next: 'shelf-00000001',
    disks: [
      {
        name: 'primary',
        folder: undefined,
        label: 'primary',
        inUse: true,
        state: 'inUse',
        reason: undefined,
        freeBytes: 31 * GB,
        totalBytes: 1024 * GB,
        recordings: 20,
        recordingBytes: 82 * GB,
        recordingsInFlight: 1,
        move: undefined,
      },
      {
        name: 'shelf-00000001',
        folder: 'shelf',
        label: 'shelf',
        inUse: true,
        state: 'inUse',
        reason: undefined,
        freeBytes: 797 * GB,
        totalBytes: 3700 * GB,
        recordings: 22,
        recordingBytes: 96 * GB,
        recordingsInFlight: 1,
        move: undefined,
      },
    ],
  })
})

test('a disk never used has no name to be asked for by', async () => {
  const { disks } = await read({
    ...SCREEN,
    disks: [
      PRIMARY,
      {
        ...SHELF,
        name: null,
        inUse: false,
        state: 'notInUse',
        reason: 'notWritable',
      },
    ],
  })

  assert.equal(disks[1].name, undefined)
  assert.equal(disks[1].label, 'shelf')
  assert.equal(disks[1].reason, 'notWritable')
})

test('a disk nobody measured has no room to say', async () => {
  const { disks } = await read({
    ...SCREEN,
    disks: [{ ...SHELF, state: 'missing', freeBytes: 0, totalBytes: 0 }],
  })

  assert.equal(disks[0].freeBytes, undefined)
  assert.equal(disks[0].totalBytes, undefined)
})

test('a full disk has no room left, which is not the same as unmeasured', async () => {
  const { disks } = await read({
    ...SCREEN,
    disks: [{ ...SHELF, freeBytes: 0 }],
  })

  assert.equal(disks[0].freeBytes, 0)
  assert.equal(disks[0].totalBytes, 3700 * GB)
})

test('a move says the disk it goes to by its name, how far it is and what was left behind', async () => {
  const { disks } = await read({
    ...SCREEN,
    disks: [
      {
        ...PRIMARY,
        move: {
          to: 'shelf-00000001',
          total: '20',
          done: 3,
          failed: 1,
          state: 'moving',
          stopping: true,
        },
      },
      SHELF,
    ],
  })

  assert.deepEqual(disks[0].move, {
    to: 'shelf-00000001',
    total: 20,
    done: 3,
    failed: 1,
    state: 'moving',
    stopping: true,
  })
})

test('a disk that left the list is still called by the name the API gave it', async () => {
  const storage = await read({
    ...SCREEN,
    next: 'gone-00000002',
    disks: [
      {
        ...PRIMARY,
        move: {
          to: 'gone-00000002',
          total: 1,
          done: 0,
          failed: 0,
          state: 'moving',
          stopping: false,
        },
      },
    ],
  })

  assert.equal(storage.next, 'gone-00000002')
  assert.equal(storage.disks[0].move?.to, 'gone-00000002')
})

test('a disk found in a folder called like a place already set up is told apart from it', async () => {
  const { disks } = await read({
    ...SCREEN,
    disks: [{ ...PRIMARY, name: 'shelf' }, SHELF],
  })

  assert.deepEqual(
    disks.map(({ label }) => label),
    ['shelf', 'shelf（追加したディスク）'],
  )
})

test('two disks last seen in the same folder go by the names they were given', async () => {
  const { disks } = await read({
    ...SCREEN,
    disks: [PRIMARY, SHELF, { ...SHELF, name: 'shelf-00000002' }],
  })

  assert.deepEqual(
    disks.map(({ label }) => label),
    ['primary', 'shelf-00000001', 'shelf-00000002'],
  )
})

test('new recordings fixed on a disk keep the name it is asked for by', async () => {
  const { placement } = await read({ ...SCREEN, fixed: 'shelf-00000001' })

  assert.deepEqual(placement, { mode: 'fixed', disk: 'shelf-00000001' })
})

test('an old driver leaves nothing to choose, and no next disk is no next disk', async () => {
  const { choosable, next } = await read({
    ...SCREEN,
    canFind: false,
    next: null,
  })

  assert.equal(choosable, false)
  assert.equal(next, undefined)
})

test('a reading that was refused says what the driver did', async () => {
  store.status = 503
  store.data = { refusal: 'driverUnreachable' }

  assert.deepEqual(await getRecordingStorage(), {
    state: 'unavailable',
    message: 'driver に接続できないため、ディスクを確認できませんでした。',
  })

  store.status = 502
  store.data = { refusal: 'driverRefused' }

  assert.deepEqual(await getRecordingStorage(), {
    state: 'unavailable',
    message: 'driver でエラーが起きたため、ディスクを確認できませんでした。',
  })
})

const LATER =
  'ディスクを確認できませんでした。時間をおいてからもう一度お試しください。'

test('a reading that failed without saying why asks to try again later', async () => {
  store.status = 500

  assert.deepEqual(await getRecordingStorage(), {
    state: 'unavailable',
    message: LATER,
  })

  store.status = 200
  store.thrown = new Error('the API is not there')

  assert.deepEqual(await getRecordingStorage(), {
    state: 'unavailable',
    message: LATER,
  })
})

const WRITES = [
  {
    what: 'where new recordings go',
    run: () => placeRecordings({ mode: 'fixed', disk: 'shelf-00000001' }),
    asked: 'PUT /api/storage/destination',
    could: '変更できませんでした',
  },
  {
    what: 'whether a disk is used',
    run: () => switchDisk({ name: 'shelf-00000001', folder: 'shelf' }, false),
    asked: 'PUT /api/storage/disks/{name}',
    could: '切り替えられませんでした',
  },
  {
    what: 'the plan of a move',
    run: () => planMove({ from: 'primary' }),
    asked: 'POST /api/storage/moves/plan',
    could: '移動できませんでした',
  },
  {
    what: 'a move',
    run: () => askMove({ from: 'primary' }, 'shelf-00000001'),
    asked: 'POST /api/storage/moves',
    could: '移動できませんでした',
  },
  {
    what: 'calling the move of a disk off',
    run: () => callOffMove({ from: 'primary' }),
    asked: 'POST /api/storage/moves/stop',
    could: '中止できませんでした',
  },
  {
    what: 'calling the move of one recording off',
    run: () => callOffMove({ ids: ['re-1'] }),
    asked: 'POST /api/storage/moves/stop',
    could: '中止できませんでした',
  },
  {
    what: 'forgetting what was not moved',
    run: () => forgetMoves({ from: 'primary' }),
    asked: 'POST /api/storage/moves/forget',
    could: '閉じられませんでした',
  },
]

for (const { what, run, asked, could } of WRITES) {
  test(`a session that ended is told apart from a refusal: ${what}`, async () => {
    store.status = 401

    assert.deepEqual(await run(), { state: 'unauthenticated' })
    assert.deepEqual(
      sent.map((one) => one.asked),
      [asked],
    )
  })

  test(`every refusal of the contract has words of its own: ${what}`, async () => {
    const said = new Set<string>()

    for (const refusal of REFUSALS) {
      store.status = 409
      store.data = { refusal }

      const answer = await run()

      assert.equal(answer.state, 'rejected', refusal)

      const message = answer.state === 'rejected' ? answer.message : ''

      assert.match(message, new RegExp(`ため、${could}。$`), refusal)
      said.add(message)
    }

    assert.ok(REFUSALS.length >= 10)
    assert.equal(said.size, REFUSALS.length)
  })

  test(`a refusal of a later version asks to try again: ${what}`, async () => {
    const later = {
      state: 'rejected',
      message: `${could}。時間をおいてからもう一度お試しください。`,
    }

    store.status = 409
    store.data = { refusal: 'somethingNewer' }
    assert.deepEqual(await run(), later)

    store.status = 400
    store.data = null
    assert.deepEqual(await run(), later)

    store.thrown = new Error('the API is not there')
    assert.deepEqual(await run(), later)
  })

  test(`being sent to sign in is not swallowed: ${what}`, async () => {
    store.thrown = { redirects: true }

    await assert.rejects(run, { redirects: true })
  })
}

test('being sent to sign in is not swallowed: reading the disks', async () => {
  store.thrown = { redirects: true }

  await assert.rejects(getRecordingStorage, { redirects: true })
})

test('new recordings are fixed by name and set free with nothing', async () => {
  assert.deepEqual(
    await placeRecordings({ mode: 'fixed', disk: 'shelf-00000001' }),
    { state: 'ok' },
  )
  assert.deepEqual(await placeRecordings({ mode: 'auto' }), { state: 'ok' })
  assert.deepEqual(
    sent.map(({ body }) => body),
    [{ fixed: 'shelf-00000001' }, { fixed: null }],
  )
})

test('a disk that was found is taken into use by its folder', async () => {
  await switchDisk({ folder: 'shelf' }, true)
  await switchDisk({ name: 'shelf-00000001', folder: 'shelf' }, true)

  assert.deepEqual(sent, [
    { asked: 'POST /api/storage/disks', body: { folder: 'shelf' } },
    { asked: 'POST /api/storage/disks', body: { folder: 'shelf' } },
  ])
})

test('a disk without a folder, and every disk that is switched off, goes by its name', async () => {
  await switchDisk({ name: 'primary' }, true)
  await switchDisk({ name: 'shelf-00000001', folder: 'shelf' }, false)

  assert.deepEqual(sent, [
    {
      asked: 'PUT /api/storage/disks/{name}',
      params: { path: { name: 'primary' } },
      body: { inUse: true },
    },
    {
      asked: 'PUT /api/storage/disks/{name}',
      params: { path: { name: 'shelf-00000001' } },
      body: { inUse: false },
    },
  ])
})

test('a disk with neither a name nor a folder is not asked about', async () => {
  assert.deepEqual(await switchDisk({}, false), {
    state: 'rejected',
    message: 'ディスクが見つからないため、切り替えられませんでした。',
  })
  assert.deepEqual(sent, [])
})

test('a plan says for each disk how much would go there and what is short', async () => {
  store.data = {
    asked: 20,
    targets: [
      {
        name: 'shelf-00000001',
        folder: 'shelf',
        freeBytes: `${797 * GB}`,
        count: '20',
        bytes: 82 * GB,
        shortBytes: 0,
      },
      {
        name: 'spare',
        folder: null,
        freeBytes: 70 * GB,
        count: 20,
        bytes: 82 * GB,
        shortBytes: 12 * GB,
      },
    ],
  }

  assert.deepEqual(await planMove({ from: 'primary' }), {
    state: 'ok',
    plan: {
      asked: 20,
      targets: [
        {
          name: 'shelf-00000001',
          label: 'shelf',
          freeBytes: 797 * GB,
          recordings: 20,
          bytes: 82 * GB,
          shortBytes: 0,
        },
        {
          name: 'spare',
          label: 'spare',
          freeBytes: 70 * GB,
          recordings: 20,
          bytes: 82 * GB,
          shortBytes: 12 * GB,
        },
      ],
    },
  })
  assert.deepEqual(sent, [
    { asked: 'POST /api/storage/moves/plan', body: { from: 'primary' } },
  ])
})

test('a whole disk or chosen recordings are moved to a disk, and called off the same way', async () => {
  store.data = { to: 'shelf-00000001', total: '20', alreadyThere: 0 }
  assert.deepEqual(await askMove({ from: 'primary' }, 'shelf-00000001'), {
    state: 'ok',
    recordings: 20,
    alreadyThere: 0,
  })
  store.data = { to: 'primary', total: 1, alreadyThere: 1 }
  assert.deepEqual(await askMove({ ids: ['re-1', 're-2'] }, 'primary'), {
    state: 'ok',
    recordings: 1,
    alreadyThere: 1,
  })
  assert.deepEqual(await callOffMove({ from: 'primary' }), { state: 'ok' })
  assert.deepEqual(await callOffMove({ ids: ['re-1'] }), { state: 'ok' })
  assert.deepEqual(sent, [
    {
      asked: 'POST /api/storage/moves',
      body: { from: 'primary', to: 'shelf-00000001' },
    },
    {
      asked: 'POST /api/storage/moves',
      body: { ids: ['re-1', 're-2'], to: 'primary' },
    },
    { asked: 'POST /api/storage/moves/stop', body: { from: 'primary' } },
    { asked: 'POST /api/storage/moves/stop', body: { ids: ['re-1'] } },
  ])
})

test('what was not moved from a disk is forgotten by the name of that disk', async () => {
  store.data = { from: 'primary', forgotten: '2' }
  assert.deepEqual(await forgetMoves({ from: 'primary' }), { state: 'ok' })
  assert.deepEqual(sent, [
    { asked: 'POST /api/storage/moves/forget', body: { from: 'primary' } },
  ])
})

test('chosen recordings one of which is gone are refused with what to do next', async () => {
  store.status = 404
  store.data = { refusal: 'noSuchRecording' }

  const gone = {
    state: 'rejected',
    message:
      '選んだ録画の中に、もうないものがあるため、移動できませんでした。選び直してください。',
  }

  assert.deepEqual(await askMove({ ids: ['re-1', 're-2'] }, 'primary'), gone)
  assert.deepEqual(await planMove({ ids: ['re-1', 're-2'] }), gone)
  assert.deepEqual(await planMove({ ids: ['re-1'] }), {
    state: 'rejected',
    message: '録画が見つからないため、移動できませんでした。',
  })
})

test('a screen about recordings waits only so long for the disks, and goes on without them', async () => {
  store.data = SCREEN

  const storage = await getStorageInTime()

  assert.deepEqual(
    storage?.disks.map(({ label }) => label),
    ['primary', 'shelf'],
  )
  assert.ok(waited[0] instanceof AbortSignal)

  store.status = 503
  store.data = null
  assert.equal(await getStorageInTime(), undefined)

  store.thrown = new DOMException('the wait is over', 'TimeoutError')
  assert.equal(await getStorageInTime(), undefined)
})

test('the screen of the disks waits for them as long as they take', async () => {
  await read(SCREEN)

  assert.equal(waited[0], undefined)
})
