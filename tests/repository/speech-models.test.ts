import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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

interface Sent {
  method: string
  path: string
  ids?: Record<string, string>
  body?: Record<string, unknown>
}

const sent: Sent[] = []

const store: { status: number; throwing: boolean; refusal?: string } = {
  status: 200,
  throwing: false,
}

const SETTINGS = {
  skipThreshold: 0.7,
  skipThresholdChangedAt: null,
  speechModel: 'whisperLargeV3Turbo',
}

const answered = (status: number) => ({ status, ok: status < 400 })

function answer(data: unknown) {
  if (store.throwing) {
    throw new Error('the API is not there')
  }

  if (store.status >= 400) {
    return {
      error: {
        status: false,
        message: 'refused',
        data: store.refusal ? { refusal: store.refusal } : null,
      },
      response: answered(store.status),
    }
  }

  return {
    data: { status: true, message: '', data },
    response: answered(store.status),
  }
}

interface Options {
  params?: { path: Record<string, string> }
  body?: Record<string, unknown>
}

const asked =
  (method: string) =>
  async (path: string, { params }: Options = {}) => {
    sent.push({ method, path, ids: params?.path })

    return answer(null)
  }

const client = () => ({
  POST: asked('POST'),
  DELETE: asked('DELETE'),
  PATCH: async (path: string, options?: Options) => {
    sent.push({ method: 'PATCH', path, body: options?.body })

    return answer({ ...SETTINGS, ...options?.body })
  },
})

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

const {
  callOffSpeechModel,
  chooseSpeechModel,
  downloadSpeechModel,
  removeSpeechModel,
  speechModelsOf,
} = await import('@/repository/speech-models')

beforeEach(() => {
  sent.length = 0
  store.status = 200
  store.throwing = false
  store.refusal = undefined
})

type Speech = Parameters<typeof speechModelsOf>[0]

const MISSING = {
  id: 'whisperLargeV3Turbo',
  bytes: 100,
  state: 'missing',
  received: null,
  failure: null,
  short: null,
} satisfies Speech['models'][number]

function speech(...models: Partial<Speech['models'][number]>[]): Speech {
  return {
    chosen: 'kanaria',
    models: models.map((model) => ({ ...MISSING, ...model })),
    recordings: 40,
    heard: 12,
  }
}

function standingsOf(...models: Partial<Speech['models'][number]>[]) {
  return speechModelsOf(speech(...models))?.models.map(
    ({ standing }) => standing,
  )
}

test('the model is sent alone, by its id', async () => {
  assert.deepEqual(await chooseSpeechModel('kanaria'), { state: 'ok' })
  assert.deepEqual(sent, [
    {
      method: 'PATCH',
      path: '/api/segments/settings',
      body: { speechModel: 'kanaria' },
    },
  ])
})

test('a model that was not kept says whether it was for the session', async () => {
  store.status = 400
  assert.deepEqual(await chooseSpeechModel('kanaria'), { state: 'notSaved' })

  store.status = 401
  assert.deepEqual(await chooseSpeechModel('kanaria'), {
    state: 'unauthenticated',
  })

  store.status = 200
  store.throwing = true
  assert.deepEqual(await chooseSpeechModel('kanaria'), { state: 'notSaved' })
})

test('a download is asked for, called off and removed by the id of its model', async () => {
  const ids = { id: 'kanaria' }

  assert.deepEqual(await downloadSpeechModel('kanaria'), { state: 'ok' })
  assert.deepEqual(await callOffSpeechModel('kanaria'), { state: 'ok' })
  assert.deepEqual(await removeSpeechModel('kanaria'), { state: 'ok' })
  assert.deepEqual(sent, [
    {
      method: 'POST',
      path: '/api/segments/speech-models/{id}/download',
      ids,
    },
    {
      method: 'DELETE',
      path: '/api/segments/speech-models/{id}/download',
      ids,
    },
    { method: 'DELETE', path: '/api/segments/speech-models/{id}', ids },
  ])
})

test('every press tells a model that is not there and one that is held back from the rest', async () => {
  for (const press of [
    chooseSpeechModel,
    downloadSpeechModel,
    callOffSpeechModel,
    removeSpeechModel,
  ]) {
    store.throwing = false

    for (const [status, state] of [
      [401, 'unauthenticated'],
      [404, 'notFound'],
      [409, 'conflict'],
      [500, 'notSaved'],
    ] as const) {
      store.status = status
      assert.deepEqual(await press('kanaria'), { state })
    }

    store.throwing = true
    assert.deepEqual(await press('kanaria'), { state: 'notSaved' })
  }
})

test('what each model is doing is read, and only the one in use carries how far it has heard', () => {
  assert.deepEqual(
    standingsOf(
      { state: 'inUse' },
      { state: 'downloading', received: 42 },
      { state: 'missing' },
      { state: 'waiting' },
      { state: 'checking' },
      { state: 'ready' },
    ),
    [
      { state: 'inUse', recordings: 40, heard: 12 },
      { state: 'downloading', received: 42 },
      { state: 'missing' },
      { state: 'waiting' },
      { state: 'checking' },
      { state: 'ready' },
    ],
  )
})

test('a failure says why, and how much room was short', () => {
  assert.deepEqual(
    standingsOf(
      { state: 'failed', failure: 'noSpace', short: 7 },
      { state: 'failed', failure: 'unreachable' },
      { state: 'failed', failure: 'notWritable' },
      { state: 'failed', failure: 'damaged' },
    ),
    [
      { state: 'failed', reason: 'noSpace', short: 7 },
      { state: 'failed', reason: 'unreachable' },
      { state: 'failed', reason: 'notWritable' },
      { state: 'failed', reason: 'damaged' },
    ],
  )
})

test('a model this build has no words for is left out', () => {
  assert.deepEqual(
    speechModelsOf(speech({ id: 'kanaria' }, { id: 'laterModel' }))?.models.map(
      ({ id }) => id,
    ),
    ['kanaria'],
  )
})

test('without a model that can listen there is nothing to choose', () => {
  assert.equal(speechModelsOf(speech()), undefined)
  assert.equal(speechModelsOf(speech({ id: 'laterModel' })), undefined)
})

const THE_CONTRACT = '../../repository/client/carina.json'

test('every press that is held back answers with the reason, the choice included', async () => {
  const { paths } = JSON.parse(
    await readFile(new URL(THE_CONTRACT, import.meta.url), 'utf8'),
  )

  for (const { responses } of [
    paths['/api/segments/settings'].patch,
    paths['/api/segments/speech-models/{id}'].delete,
  ]) {
    assert.deepEqual(responses['409'].content['application/json'].schema, {
      $ref: '#/components/schemas/BaseResponderOfSpeechModelRefusedResponder',
    })
  }
})

test('a file the server could not delete is told apart from a model that is still wanted', async () => {
  store.status = 409

  for (const [refusal, state] of [
    ['notDeleted', 'notDeleted'],
    ['chosen', 'conflict'],
    ['inUse', 'conflict'],
    ['downloading', 'conflict'],
    ['waiting', 'conflict'],
    ['somethingNewer', 'conflict'],
  ] as const) {
    store.refusal = refusal
    assert.deepEqual(await removeSpeechModel('kanaria'), { state })
  }
})
