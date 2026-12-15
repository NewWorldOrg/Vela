import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { RuleTerms } from '@/lib/rules'
import {
  NOTHING_NARROWS,
  draftedOf,
  entryOf,
  searchDraftOfEntry,
  termsEntryOfSearch,
  termsOfEntry,
} from '@/lib/rule-entry'

const SOME: RuleTerms = {
  q: '星のさまよいびと',
  exclude: undefined,
  fields: 'title',
  genres: [],
  subgenres: [],
  kind: undefined,
  channels: [],
  days: [],
  from: undefined,
  to: undefined,
  marks: ['New'],
  excludedMarks: [],
  beyond: [],
}

test('欄から読み直した条件は、欄に入れた条件と同じ', () => {
  assert.deepEqual(termsOfEntry(entryOf(undefined, SOME)), SOME)
})

test('名前と条件が揃えば、既定の優先度とマージンで下書きになる', () => {
  const read = draftedOf({ ...entryOf(undefined, SOME), name: '星' })

  assert.equal(read.state, 'drafted')
  assert.deepEqual(read.state === 'drafted' && read.draft, {
    name: '星',
    terms: SOME,
    priority: 10,
    enabled: true,
    marginBeforeSeconds: 0,
    marginAfterSeconds: 0,
    encodeWhenRecorded: true,
  })
})

test('何も絞らない条件は、名前があっても下書きにならない', () => {
  const read = draftedOf({
    ...entryOf(undefined, { ...SOME, q: undefined, marks: [] }),
    name: '星',
  })

  assert.deepEqual(read, {
    state: 'wrong',
    problem: { field: 'terms', text: NOTHING_NARROWS },
  })
})

test('検索の条件から作った欄は印を持たず、検索へ戻すと元の条件になる', () => {
  const searched = {
    q: '星',
    exclude: undefined,
    fields: 'title' as const,
    genres: [],
    subgenres: [],
    kind: undefined,
    channels: [],
    days: [],
    from: undefined,
    to: undefined,
  }
  const entry = termsEntryOfSearch(searched)

  assert.deepEqual(entry.marks, [])
  assert.deepEqual(searchDraftOfEntry(entry), { ...searched, exclude: '' })
})
