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

interface Sent {
  method: string
  path: string
  body?: Record<string, unknown>
}

const sent: Sent[] = []

const store: { status: number; throwing: boolean; data: unknown } = {
  status: 200,
  throwing: false,
  data: null,
}

const answered = (status: number) => ({ status, ok: status < 400 })

function answer(data: unknown) {
  if (store.throwing) {
    throw new Error('the API is not there')
  }

  if (store.status >= 400) {
    return {
      error: { status: false, message: 'refused', data: null },
      response: answered(store.status),
    }
  }

  return {
    data: { status: true, message: '', data },
    response: answered(store.status),
  }
}

const client = () => ({
  GET: async (path: string) => {
    sent.push({ method: 'GET', path })

    return answer(store.data)
  },
  PUT: async (path: string, options?: { body?: Record<string, unknown> }) => {
    sent.push({ method: 'PUT', path, body: options?.body })

    return answer({ ...options?.body, changedAt: '2026-10-23T12:00:00Z' })
  },
  PATCH: async (path: string, options?: { body?: Record<string, unknown> }) => {
    sent.push({ method: 'PATCH', path, body: options?.body })

    return answer({ ...options?.body, changedAt: '2026-12-01T12:00:00Z' })
  },
})

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

const {
  carryOverViewing,
  getResidence,
  getViewingSettings,
  settleResidence,
  switchViewing,
} = await import('@/repository/data-broadcast-settings')

const STORED = {
  postalCode: null,
  prefecture: null,
  opensAutomatically: false,
  allowsCommunication: true,
  handsTheReceiverId: true,
  allowsHybridcast: false,
  playsSounds: false,
  changedAt: '2026-12-01T12:00:00Z',
  switchesChangedAt: null,
}

beforeEach(() => {
  sent.length = 0
  store.status = 200
  store.throwing = false
  store.data = null
})

test('the residence registered is read, and one not registered reads as two nulls', async () => {
  store.data = { postalCode: '0000000', prefecture: 48, changedAt: null }

  assert.deepEqual(await getResidence(), {
    state: 'ok',
    value: { postalCode: '0000000', prefecture: 48 },
  })

  store.data = { postalCode: null, prefecture: null, changedAt: null }

  assert.deepEqual(await getResidence(), {
    state: 'ok',
    value: { postalCode: null, prefecture: null },
  })
  assert.deepEqual(
    sent.map(({ method, path }) => `${method} ${path}`),
    ['GET /api/data-broadcast/settings', 'GET /api/data-broadcast/settings'],
  )
})

test('a residence that cannot be read says whether it was the session', async () => {
  store.status = 401

  assert.deepEqual(await getResidence(), { state: 'unauthenticated' })

  store.status = 500

  assert.deepEqual(await getResidence(), { state: 'unavailable' })

  store.status = 200
  store.data = { postalCode: 'somewhere', prefecture: null }

  assert.deepEqual(await getResidence(), { state: 'unavailable' })

  store.throwing = true

  assert.deepEqual(await getResidence(), { state: 'unavailable' })
})

test('the postal code and the prefecture are sent together, a null for one not registered', async () => {
  assert.deepEqual(
    await settleResidence({ postalCode: '0000000', prefecture: null }),
    { state: 'ok' },
  )
  assert.deepEqual(sent, [
    {
      method: 'PUT',
      path: '/api/data-broadcast/settings',
      body: { postalCode: '0000000', prefecture: null },
    },
  ])
})

test('a residence Carina refuses says whether it was the values or the session', async () => {
  const residence = { postalCode: '0000000', prefecture: 13 }

  store.status = 400

  assert.deepEqual(await settleResidence(residence), { state: 'invalid' })

  store.status = 401

  assert.deepEqual(await settleResidence(residence), {
    state: 'unauthenticated',
  })

  store.status = 500

  assert.deepEqual(await settleResidence(residence), { state: 'notSaved' })

  store.status = 200
  store.throwing = true

  assert.deepEqual(await settleResidence(residence), { state: 'notSaved' })
})

test('the switches are read from the same settings as the residence', async () => {
  store.data = STORED

  assert.deepEqual(await getViewingSettings(), {
    state: 'ok',
    value: {
      autoOpensDataBroadcast: false,
      allowsTheLine: true,
      handsTheReceiverId: true,
      allowsHybridcast: false,
      playsSounds: false,
    },
  })
  assert.deepEqual(
    sent.map(({ method, path }) => `${method} ${path}`),
    ['GET /api/data-broadcast/settings'],
  )
})

test('switches that cannot be read say whether it was the session', async () => {
  store.status = 401

  assert.deepEqual(await getViewingSettings(), { state: 'unauthenticated' })

  store.status = 500

  assert.deepEqual(await getViewingSettings(), { state: 'unavailable' })

  store.status = 200
  store.data = { postalCode: null, prefecture: null, changedAt: null }

  assert.deepEqual(await getViewingSettings(), { state: 'unavailable' })

  store.throwing = true

  assert.deepEqual(await getViewingSettings(), { state: 'unavailable' })
})

test('a switch is sent alone under the name Carina takes, and the line turned off takes the others with it in one change', async () => {
  assert.deepEqual(await switchViewing({ autoOpensDataBroadcast: true }), {
    state: 'ok',
  })
  assert.deepEqual(
    await switchViewing({
      allowsTheLine: false,
      handsTheReceiverId: false,
      allowsHybridcast: false,
    }),
    { state: 'ok' },
  )
  assert.deepEqual(sent, [
    {
      method: 'PATCH',
      path: '/api/data-broadcast/settings',
      body: { opensAutomatically: true },
    },
    {
      method: 'PATCH',
      path: '/api/data-broadcast/settings',
      body: {
        allowsCommunication: false,
        handsTheReceiverId: false,
        allowsHybridcast: false,
      },
    },
  ])
})

test('a switch Carina does not keep says whether it was the session', async () => {
  store.status = 401

  assert.deepEqual(await switchViewing({ playsSounds: false }), {
    state: 'unauthenticated',
  })

  store.status = 400

  assert.deepEqual(await switchViewing({ playsSounds: false }), {
    state: 'notSaved',
  })

  store.status = 500

  assert.deepEqual(await switchViewing({ playsSounds: false }), {
    state: 'notSaved',
  })

  store.status = 200
  store.throwing = true

  assert.deepEqual(await switchViewing({ playsSounds: false }), {
    state: 'notSaved',
  })
})

test('what the old cookies held is carried over while nobody has switched on the server', async () => {
  store.data = STORED

  assert.equal(
    await carryOverViewing({ allowsTheLine: true, playsSounds: false }),
    'carried',
  )
  assert.deepEqual(sent, [
    { method: 'GET', path: '/api/data-broadcast/settings' },
    {
      method: 'PATCH',
      path: '/api/data-broadcast/settings',
      body: { allowsCommunication: true, playsSounds: false },
    },
  ])
})

test('what the old cookies held is not carried over a switch already written on the server', async () => {
  store.data = { ...STORED, switchesChangedAt: '2026-12-02T09:00:00Z' }

  assert.equal(
    await carryOverViewing({ allowsTheLine: true }),
    'alreadySwitched',
  )
  assert.deepEqual(
    sent.map(({ method }) => method),
    ['GET'],
  )
})

test('a carry over that cannot read or write the settings says it failed', async () => {
  store.status = 500

  assert.equal(await carryOverViewing({ playsSounds: false }), 'failed')

  store.status = 200
  store.data = STORED
  store.throwing = true

  assert.equal(await carryOverViewing({ playsSounds: false }), 'failed')
})
