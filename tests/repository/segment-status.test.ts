import assert from 'node:assert/strict'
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
          source: 'export const unstable_rethrow = () => {}',
          shortCircuit: true,
        }
      : next(url, context)
  },
})

const asked: string[] = []

const store: {
  status: unknown
  httpStatus: number
  throwing: boolean
} = {
  status: null,
  httpStatus: 200,
  throwing: false,
}

const STATUS = {
  skippable: {
    recordings: 40,
    cm: 38,
    opening: { recordings: 7, byLearning: 0 },
    ending: { recordings: 11, byLearning: 6 },
  },
  learning: {
    opening: { use: 'preparing', progress: 0.6 },
    ending: { use: 'inUse', progress: 1 },
  },
  skipThreshold: { current: 0.7 },
  speech: {
    chosen: 'whisperLargeV3Turbo',
    models: [
      {
        id: 'whisperLargeV3Turbo',
        bytes: 574_041_195,
        state: 'inUse',
        received: null,
        failure: null,
        short: null,
      },
    ],
    recordings: 40,
    heard: 40,
  },
}

const SPEECH = {
  chosen: 'whisperLargeV3Turbo',
  models: [
    {
      id: 'whisperLargeV3Turbo',
      bytes: 574_041_195,
      standing: { state: 'inUse', recordings: 40, heard: 40 },
    },
  ],
}

const answered = (status: number) => ({ status, ok: status < 400 })

const client = () => ({
  GET: async (path: string) => {
    asked.push(path)

    if (store.throwing) {
      throw new Error('the API is not there')
    }

    if (store.httpStatus >= 400) {
      return {
        error: { status: false, message: '', data: null },
        response: answered(store.httpStatus),
      }
    }

    return {
      data: { status: true, message: '', data: store.status },
      response: answered(store.httpStatus),
    }
  },
})

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

const { getSegmentStatus } = await import('@/repository/segment-status')

beforeEach(() => {
  asked.length = 0
  store.status = STATUS
  store.httpStatus = 200
  store.throwing = false
})

async function readValue() {
  const read = await getSegmentStatus()

  assert.equal(read.state, 'ok')

  return read.state === 'ok' ? read.value : assert.fail('the status is unread')
}

test('the status is read as the API answers it', async () => {
  assert.deepEqual(await readValue(), {
    skippable: STATUS.skippable,
    learning: STATUS.learning,
    skipThreshold: 0.7,
    speech: SPEECH,
  })
  assert.deepEqual(asked, ['/api/segments/status'])
})

test('a kind that was in use and is no longer is read as paused', async () => {
  const ending = { use: 'paused', progress: 0.95 }

  store.status = { ...STATUS, learning: { ...STATUS.learning, ending } }

  assert.deepEqual((await readValue()).learning, {
    opening: STATUS.learning.opening,
    ending,
  })
})

test('a number the API spells as a string is read as a number', async () => {
  store.status = {
    skippable: {
      recordings: '40',
      cm: '38',
      opening: { recordings: '7', byLearning: '0' },
      ending: { recordings: '11', byLearning: '6' },
    },
    learning: {
      opening: { use: 'preparing', progress: '0.6' },
      ending: { use: 'inUse', progress: '1' },
    },
    skipThreshold: { current: '0.7' },
    speech: {
      ...STATUS.speech,
      models: [{ ...STATUS.speech.models[0], bytes: '574041195' }],
      recordings: '40',
      heard: '40',
    },
  }

  assert.deepEqual(await readValue(), {
    skippable: STATUS.skippable,
    learning: STATUS.learning,
    skipThreshold: 0.7,
    speech: SPEECH,
  })
})

test('a status the API cannot be asked for, or answers without, is unread', async () => {
  store.throwing = true

  assert.deepEqual(await getSegmentStatus(), { state: 'unavailable' })

  store.throwing = false
  store.status = null

  assert.deepEqual(await getSegmentStatus(), { state: 'unavailable' })

  store.status = STATUS
  store.httpStatus = 500

  assert.deepEqual(await getSegmentStatus(), { state: 'unavailable' })
})

test('a status read without a session says so', async () => {
  store.httpStatus = 401

  assert.deepEqual(await getSegmentStatus(), { state: 'unauthenticated' })
})
