import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  VIEWING_DEFAULTS,
  VIEWING_UNREAD,
  lineTurnedTo,
  viewingRefusalOf,
  viewingSettingsIn,
  viewingSettingsOf,
  viewingSwitchSent,
} from '@/lib/viewing'

const STORED = {
  postalCode: null,
  prefecture: null,
  opensAutomatically: true,
  allowsCommunication: true,
  handsTheReceiverId: false,
  allowsHybridcast: true,
  playsSounds: false,
  changedAt: '2026-12-01T12:00:00Z',
}

test('the viewing settings are read from what Carina keeps for the installation', () => {
  assert.deepEqual(viewingSettingsOf(STORED), {
    autoOpensDataBroadcast: true,
    allowsTheLine: true,
    handsTheReceiverId: false,
    allowsHybridcast: true,
    playsSounds: false,
  })
})

test('an answer missing a switch, or giving one as anything but true or false, is not read', () => {
  const { playsSounds: _left, ...withoutTheSounds } = STORED

  assert.equal(viewingSettingsOf(withoutTheSounds), null)
  assert.equal(
    viewingSettingsOf({ ...STORED, allowsCommunication: 'true' }),
    null,
  )
  assert.equal(viewingSettingsOf({ ...STORED, opensAutomatically: 1 }), null)
  assert.equal(viewingSettingsOf(null), null)
  assert.equal(viewingSettingsOf('settings'), null)
})

test('the defaults have the sounds on and the rest off, and settings that cannot be read turn everything off, the sounds included', () => {
  assert.deepEqual(VIEWING_DEFAULTS, {
    autoOpensDataBroadcast: false,
    allowsTheLine: false,
    handsTheReceiverId: false,
    allowsHybridcast: false,
    playsSounds: true,
  })
  assert.deepEqual(VIEWING_UNREAD, {
    autoOpensDataBroadcast: false,
    allowsTheLine: false,
    handsTheReceiverId: false,
    allowsHybridcast: false,
    playsSounds: false,
  })
  assert.deepEqual(viewingSettingsIn({ state: 'unavailable' }), VIEWING_UNREAD)
  assert.deepEqual(
    viewingSettingsIn({ state: 'unauthenticated' }),
    VIEWING_UNREAD,
  )

  const read = { ...VIEWING_DEFAULTS, playsSounds: false }

  assert.equal(viewingSettingsIn({ state: 'ok', value: read }), read)
})

test('a change sends only the switches it names, under the names Carina takes', () => {
  assert.deepEqual(viewingSwitchSent({ autoOpensDataBroadcast: true }), {
    opensAutomatically: true,
  })
  assert.deepEqual(
    viewingSwitchSent({
      allowsTheLine: false,
      handsTheReceiverId: false,
      allowsHybridcast: false,
      playsSounds: true,
    }),
    {
      allowsCommunication: false,
      handsTheReceiverId: false,
      allowsHybridcast: false,
      playsSounds: true,
    },
  )
  assert.deepEqual(viewingSwitchSent({}), {})
})

test('turning the line off turns off the identifier and Hybridcast with it, and turning it on touches nothing else', () => {
  const everything = {
    ...VIEWING_DEFAULTS,
    allowsTheLine: true,
    handsTheReceiverId: true,
    allowsHybridcast: true,
  }

  assert.deepEqual(lineTurnedTo(false, everything), {
    allowsTheLine: false,
    handsTheReceiverId: false,
    allowsHybridcast: false,
  })
  assert.deepEqual(
    lineTurnedTo(false, { ...everything, allowsHybridcast: false }),
    { allowsTheLine: false, handsTheReceiverId: false },
  )
  assert.deepEqual(lineTurnedTo(true, VIEWING_DEFAULTS), {
    allowsTheLine: true,
  })
})

test('a switch that was not kept says whether it was the session', () => {
  assert.equal(
    viewingRefusalOf('unauthenticated'),
    'サインインが切れているため、保存できませんでした。',
  )
  assert.equal(
    viewingRefusalOf('notSaved'),
    '保存できませんでした。時間をおいてからもう一度お試しください。',
  )
})
