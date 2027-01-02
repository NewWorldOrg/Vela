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

const store: { status: number; throwing: boolean; refusal?: string } = {
  status: 200,
  throwing: false,
}

const revalidated: string[] = []

const answer = async () => {
  if (store.throwing) {
    throw new Error('the API is not there')
  }

  return {
    error: store.refusal && { data: { refusal: store.refusal } },
    response: { status: store.status, ok: store.status < 400 },
  }
}

const client = () => ({ PATCH: answer, POST: answer, DELETE: answer })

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
  callOffTheSpeechModel,
  chooseTheSpeechModel,
  downloadTheSpeechModel,
  removeTheSpeechModel,
  settleTheSkipThreshold,
} = await import('@/app/(app)/settings/segments/actions')

const PRESSES_ON_A_MODEL = [
  chooseTheSpeechModel,
  downloadTheSpeechModel,
  callOffTheSpeechModel,
  removeTheSpeechModel,
]

beforeEach(() => {
  revalidated.length = 0
  store.status = 200
  store.throwing = false
  store.refusal = undefined
})

test('a change the API took reads the page again', async () => {
  assert.deepEqual(await settleTheSkipThreshold(0.65), { state: 'ok' })
  assert.deepEqual(revalidated, ['/settings/segments'])
})

test('a change that was refused leaves the page as it was drawn', async () => {
  store.status = 401

  assert.deepEqual(await settleTheSkipThreshold(0.65), {
    state: 'unauthenticated',
  })

  store.status = 400

  assert.deepEqual(await settleTheSkipThreshold(0.5), { state: 'notSaved' })

  store.status = 200
  store.throwing = true

  assert.deepEqual(await settleTheSkipThreshold(0.65), { state: 'notSaved' })
  assert.deepEqual(revalidated, [])
})

test('a press on a speech model that Carina answered reads the page again, refusals included', async () => {
  for (const press of PRESSES_ON_A_MODEL) {
    for (const [status, state] of [
      [202, 'ok'],
      [404, 'notFound'],
      [409, 'conflict'],
    ] as const) {
      revalidated.length = 0
      store.status = status
      assert.deepEqual(await press('kanaria'), { state })
      assert.deepEqual(revalidated, ['/settings/segments'])
    }
  }
})

test('a press that never reached Carina, or the session, leaves the page and its reason as drawn', async () => {
  for (const press of PRESSES_ON_A_MODEL) {
    store.throwing = false
    store.status = 401
    assert.deepEqual(await press('kanaria'), { state: 'unauthenticated' })

    store.throwing = true
    assert.deepEqual(await press('kanaria'), { state: 'notSaved' })
  }

  assert.deepEqual(revalidated, [])
})

test('a file the server could not delete reads the page again as well', async () => {
  store.status = 409
  store.refusal = 'notDeleted'

  assert.deepEqual(await removeTheSpeechModel('kanaria'), {
    state: 'notDeleted',
  })
  assert.deepEqual(revalidated, ['/settings/segments'])
})
