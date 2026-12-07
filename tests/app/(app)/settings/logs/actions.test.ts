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

const PAGE = '/settings/logs'

const store: { status: number; down: boolean } = { status: 200, down: false }

const revalidated: string[] = []

const asked: unknown[] = []

async function answer(_path: string, options?: unknown) {
  asked.push(options)

  if (store.down) {
    throw new Error('the API is not there')
  }

  const ok = store.status < 400

  return {
    data: ok
      ? { data: { lines: [], more: false, retentionDays: null } }
      : undefined,
    error: ok ? undefined : { message: '' },
    response: { status: store.status, ok },
  }
}

const client = () => ({ GET: answer, PATCH: answer })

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

const { keepFor, readLines } = await import('@/app/(app)/settings/logs/actions')

const EVERYTHING = { levels: ['information', 'warning', 'error'] as const }

beforeEach(() => {
  revalidated.length = 0
  asked.length = 0
  store.status = 200
  store.down = false
})

test('a retention the API took reads the page again', async () => {
  assert.deepEqual(await keepFor(7), { state: 'ok' })
  assert.deepEqual(revalidated, [PAGE])
})

test('a retention the API refused reads the page again, so the choice shown is the one kept', async () => {
  store.status = 400

  assert.equal((await keepFor(14)).state, 'rejected')
  assert.deepEqual(revalidated, [PAGE])
})

test('a retention that never reached the API leaves the page as it is', async () => {
  store.down = true

  assert.equal((await keepFor(7)).state, 'rejected')
  assert.deepEqual(revalidated, [])
})

test('more lines are read without reading the page again', async () => {
  assert.deepEqual(await readLines(EVERYTHING, { before: 9 }), {
    state: 'ok',
    lines: [],
    more: false,
  })
  assert.deepEqual(asked, [{ params: { query: { limit: 50, before: 9 } } }])
  assert.deepEqual(revalidated, [])
})
