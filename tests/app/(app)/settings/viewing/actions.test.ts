import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'

import type { ViewingCarry, ViewingSwitch } from '@/lib/viewing'

const CACHE = 'next/cache'

const HEADERS = 'next/headers'

const NAVIGATION = 'next/navigation'

const STOOD_IN = 'vela-stand-in:next/navigation'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === CACHE || specifier === HEADERS) {
      return next(`${specifier}.js`, context)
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

const jar = new Map<string, string>()

const deleted: string[] = []

const revalidated: string[] = []

const carried: ViewingSwitch[] = []

const store: { answer: ViewingCarry } = { answer: 'carried' }

mock.module(HEADERS, {
  namedExports: {
    cookies: async () => ({
      get: (name: string) =>
        jar.has(name) ? { name, value: jar.get(name) } : undefined,
      delete: (name: string) => {
        deleted.push(name)
        jar.delete(name)
      },
    }),
  },
})

mock.module(CACHE, {
  namedExports: {
    revalidatePath: (path: string, type?: string) => {
      revalidated.push(`${path} ${type ?? ''}`.trim())
    },
  },
})

mock.module('@/repository/data-broadcast-settings', {
  namedExports: {
    carryOverViewing: async (held: ViewingSwitch) => {
      carried.push(held)

      return store.answer
    },
    settleResidence: async () => ({ state: 'ok' }),
    switchViewing: async () => ({ state: 'ok' }),
  },
})

const { carryOverViewingCookies } =
  await import('@/app/(app)/settings/viewing/actions')

beforeEach(() => {
  jar.clear()
  deleted.length = 0
  revalidated.length = 0
  carried.length = 0
  store.answer = 'carried'
})

test('the old cookies are carried over in one change, then removed, and the pages are drawn again', async () => {
  jar.set('vela-data-broadcast-network', 'allows')
  jar.set('vela-data-broadcast-sounds', 'silent')
  jar.set('vela-theme-mode', 'dark')

  assert.equal(await carryOverViewingCookies(), 'carried')
  assert.deepEqual(carried, [{ allowsTheLine: true, playsSounds: false }])
  assert.deepEqual(deleted, [
    'vela-data-broadcast-network',
    'vela-data-broadcast-sounds',
  ])
  assert.deepEqual(revalidated, ['/ layout'])
  assert.deepEqual([...jar.keys()], ['vela-theme-mode'])
})

test('a carry over that failed keeps the cookies for the next page to try again', async () => {
  jar.set('vela-data-broadcast-auto-open', 'opens')
  store.answer = 'failed'

  assert.equal(await carryOverViewingCookies(), 'failed')
  assert.deepEqual(deleted, [])
  assert.deepEqual(revalidated, [])
})

test('cookies the server has already switched past are removed without being sent again', async () => {
  jar.set('vela-data-broadcast-hybridcast', 'allows')
  store.answer = 'alreadySwitched'

  assert.equal(await carryOverViewingCookies(), 'alreadySwitched')
  assert.deepEqual(deleted, ['vela-data-broadcast-hybridcast'])
  assert.deepEqual(revalidated, [])
})

test('cookies saying neither word are removed and nothing is sent', async () => {
  jar.set('vela-data-broadcast-sounds', 'Plays')

  assert.equal(await carryOverViewingCookies(), 'nothingHeld')
  assert.deepEqual(carried, [])
  assert.deepEqual(deleted, ['vela-data-broadcast-sounds'])
})

test('a browser holding none of the old cookies sends and removes nothing', async () => {
  jar.set('vela-theme-mode', 'dark')

  assert.equal(await carryOverViewingCookies(), 'nothingHeld')
  assert.deepEqual(carried, [])
  assert.deepEqual(deleted, [])
})
