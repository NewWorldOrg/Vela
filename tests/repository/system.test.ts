import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'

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

const store: {
  version: unknown
  throwing: boolean
  driver: unknown
  disks: unknown
} = {
  version: { version: '2.4.1' },
  throwing: false,
  driver: null,
  disks: null,
}

const answer = async (path: string) => {
  if (path === '/api/driver/status') {
    return {
      data: { status: store.driver !== null, message: '', data: store.driver },
      response: { status: 200 },
    }
  }

  if (path === '/api/storage/disks') {
    return { data: { data: store.disks }, response: { status: 200 } }
  }

  if (path !== '/api/version') {
    return { data: { data: null }, response: { status: 200 } }
  }

  if (store.throwing) {
    throw new Error('the API is not there')
  }

  return { data: { data: store.version }, response: { status: 200 } }
}

mock.module('@/repository/client/carina', {
  namedExports: {
    carinaClient: () => ({ GET: answer }),
    revalidatingCarinaClient: () => ({ GET: answer }),
  },
})

const { getSystemStatus } = await import('@/repository/system')

function standing(over: Partial<typeof store> = {}): void {
  store.version = { version: '2.4.1' }
  store.throwing = false
  store.driver = null
  store.disks = null
  Object.assign(store, over)
}

test('the version the API answers with is what the screen is given', async () => {
  standing()

  assert.equal((await getSystemStatus()).carinaVersion, '2.4.1')
})

test('an API that answers without a version leaves the row with nothing to show', async () => {
  standing({ version: null })

  assert.equal((await getSystemStatus()).carinaVersion, null)
})

test('an API that cannot be reached leaves the row with nothing to show', async () => {
  standing({ throwing: true })

  assert.equal((await getSystemStatus()).carinaVersion, null)
})

const DRIVER = {
  connection: 'connected',
  hello: {
    protocolVersion: 1,
    instanceId: 'b7f2c9',
    capabilities: [],
    draining: false,
    version: '0.3.7',
    startedAt: null,
    name: null,
  },
  appProtocolVersion: 1,
  missingCapabilities: [],
  driverUpdateRequired: false,
  observedAt: '2026-08-08T18:00:00Z',
}

test("the driver's own version is what the screen is given beside the app's", async () => {
  standing({ driver: DRIVER })

  const status = await getSystemStatus()

  assert.equal(status.driver.state, 'ok')
  assert.equal(
    status.driver.state === 'ok'
      ? status.driver.status.hello?.version
      : undefined,
    '0.3.7',
  )
})

test('a driver that gives no version leaves it empty', async () => {
  standing({ driver: { ...DRIVER, hello: { ...DRIVER.hello, version: null } } })

  const status = await getSystemStatus()

  assert.equal(
    status.driver.state === 'ok'
      ? status.driver.status.hello?.version
      : 'unread',
    undefined,
  )
})

const GB = 1024 ** 3

const disk = (over: object = {}) => ({
  name: 'primary',
  folder: null,
  inUse: true,
  state: 'inUse',
  reason: null,
  freeBytes: 400 * GB,
  totalBytes: 1000 * GB,
  recordings: 20,
  recordingBytes: 82 * GB,
  recordingsInFlight: 0,
  move: null,
  ...over,
})

async function storageOf(...disks: object[]) {
  standing({ disks: { canFind: true, fixed: null, next: null, disks } })

  const { storage } = await getSystemStatus()

  return storage.state === 'ok' ? storage.value : storage.state
}

test('the room for recordings is added up over every disk that is used, and not over one that is not', async () => {
  assert.deepEqual(
    await storageOf(
      disk({ recordingsInFlight: 1 }),
      disk({ name: 'shelf-00000001', freeBytes: String(600 * GB) }),
      disk({ name: null, inUse: false, state: 'notInUse' }),
    ),
    {
      disks: 2,
      troubled: 0,
      unseen: 0,
      freeBytes: 1000 * GB,
      totalBytes: 2000 * GB,
      inFlight: 1,
      short: false,
    },
  )
})

test('a used disk that cannot be recorded to is counted as troubled and has no room', async () => {
  assert.deepEqual(
    await storageOf(
      disk(),
      disk({ state: 'notWritable', reason: 'notWritable' }),
      disk({ state: 'missing', freeBytes: 0, totalBytes: 0 }),
    ),
    {
      disks: 3,
      troubled: 2,
      unseen: 0,
      freeBytes: 400 * GB,
      totalBytes: 2000 * GB,
      inFlight: 0,
      short: false,
    },
  )
})

test('a used disk Carina cannot see is counted apart from the healthy ones', async () => {
  const storage = await storageOf(disk(), disk({ reason: 'hiddenFromTheApp' }))

  assert.equal(typeof storage === 'object' && storage.unseen, 1)
  assert.equal(typeof storage === 'object' && storage.troubled, 0)
})

test('the disks together run short below a tenth', async () => {
  const short = await storageOf(disk({ freeBytes: 99 * GB }))

  assert.equal(typeof short === 'object' && short.short, true)
})

test('disks that cannot be read leave the part unread', async () => {
  standing()

  assert.deepEqual((await getSystemStatus()).storage, { state: 'unavailable' })
})
