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

const revalidated: string[] = []

const answer = async () => ({
  data: { data: { asked: 0, targets: [] } },
  response: { status: store.status, ok: store.status < 400 },
})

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
  moveEverything,
  placeNewRecordings,
  planMoveFrom,
  turnDisk,
} = await import('@/app/(app)/settings/storage/actions')

beforeEach(() => {
  revalidated.length = 0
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
    assert.deepEqual(await run(), { state: 'ok' })
    store.status = 409
    assert.equal((await run()).state, 'rejected')
    assert.deepEqual(revalidated, ['/settings/storage', '/settings/storage'])
  })
}

test('a plan changes nothing, so nothing is read again', async () => {
  assert.equal((await planMoveFrom('primary')).state, 'ok')
  assert.deepEqual(revalidated, [])
})
