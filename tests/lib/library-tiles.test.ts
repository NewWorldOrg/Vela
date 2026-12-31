import assert from 'node:assert/strict'
import { test } from 'node:test'

import { tileMetaOf } from '@/lib/library-tiles'

const RECORDING = {
  channel: '第一テレビ1',
  startedAt: '2026-10-29T14:15:00Z',
}

test('a tile says its station and its start, and its disk only when one is given', () => {
  assert.equal(tileMetaOf(RECORDING), '第一テレビ1 · 23:15')
  assert.equal(tileMetaOf(RECORDING, 'hdd'), '第一テレビ1 · 23:15 · hdd')
})
