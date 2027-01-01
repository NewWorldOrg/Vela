import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'

const NAVIGATION = 'next/navigation'

const STOOD_IN = 'vela-stand-in:next/navigation'

const CACHE = 'next/cache'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === CACHE) {
      return next(`${CACHE}.js`, context)
    }

    return specifier === NAVIGATION
      ? { url: STOOD_IN, shortCircuit: true }
      : next(specifier, context)
  },
  load(url, context, next) {
    return url === STOOD_IN
      ? {
          format: 'module',
          source: 'export const unstable_rethrow = () => {}',
          shortCircuit: true,
        }
      : next(url, context)
  },
})

const store = { status: 200 }

const sent: unknown[] = []

const revalidated: string[] = []

const taken = (path: string) =>
  path.endsWith('/plan')
    ? { asked: 0, targets: [] }
    : { to: 'shelf-00000001', total: 2, alreadyThere: 0 }

const answer = async (path: string, { body }: { body?: unknown } = {}) => {
  sent.push(body)

  return {
    ...(store.status < 400
      ? { data: { data: taken(path) } }
      : { error: { data: null } }),
    response: { status: store.status, ok: store.status < 400 },
  }
}

const client = () => ({ POST: answer, PUT: answer })

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

mock.module(CACHE, {
  namedExports: {
    revalidatePath: (path: string) => {
      revalidated.push(path)
    },
  },
})

const {
  callOffTheMove,
  callOffTheMoveOf,
  closeWhatDidNotMove,
  moveEverything,
  moveRecordings,
  placeNewRecordings,
  planMoveFrom,
  planMoveOf,
  turnDisk,
} = await import('@/app/(app)/settings/storage/actions')

beforeEach(() => {
  revalidated.length = 0
  sent.length = 0
  store.status = 200
})

const WRITES = {
  'where new recordings go': () => placeNewRecordings({ mode: 'auto' }),
  'whether a disk is used': () => turnDisk({ name: 'primary' }, false),
  'a move': () => moveEverything('primary', 'shelf-00000001'),
  'calling a move off': () => callOffTheMove('primary'),
}

for (const [what, run] of Object.entries(WRITES)) {
  test(`the disks are read again after it was asked, taken or not: ${what}`, async () => {
    assert.equal((await run()).state, 'ok')
    store.status = 409
    assert.equal((await run()).state, 'rejected')
    assert.deepEqual(revalidated, ['/settings/storage', '/settings/storage'])
  })
}

test('the library and the screens of the recordings are read again after their move was asked, taken or not', async () => {
  const again = [
    '/settings/storage',
    '/library',
    '/recordings/re-1',
    '/recordings/re-2',
  ]
  const move = () => moveRecordings(['re-1', 're-2'], 'shelf-00000001')

  assert.deepEqual(await move(), {
    state: 'ok',
    recordings: 2,
    alreadyThere: 0,
  })
  assert.deepEqual(revalidated, again)
  store.status = 409
  assert.equal((await move()).state, 'rejected')
  assert.deepEqual(revalidated, [...again, ...again])
})

test('the disks and the library are read again after what did not move was closed, taken or not', async () => {
  const again = ['/settings/storage', '/library']
  const close = () => closeWhatDidNotMove('primary')

  assert.deepEqual(await close(), { state: 'ok' })
  assert.deepEqual(sent, [{ from: 'primary' }])
  assert.deepEqual(revalidated, again)
  store.status = 409
  assert.equal((await close()).state, 'rejected')
  assert.deepEqual(revalidated, [...again, ...again])
})

test('only the recording whose move is called off from its screen is stopped, and it is read again, taken or not', async () => {
  const again = ['/settings/storage', '/library', '/recordings/re-1']
  const callOff = () => callOffTheMoveOf('re-1')

  assert.deepEqual(await callOff(), { state: 'ok' })
  assert.deepEqual(sent, [{ ids: ['re-1'] }])
  assert.deepEqual(revalidated, again)
  store.status = 409
  assert.equal((await callOff()).state, 'rejected')
  assert.deepEqual(revalidated, [...again, ...again])
})

test('a plan changes nothing, so nothing is read again', async () => {
  assert.equal((await planMoveFrom('primary')).state, 'ok')
  assert.equal((await planMoveOf(['re-1'])).state, 'ok')
  assert.deepEqual(revalidated, [])
})
