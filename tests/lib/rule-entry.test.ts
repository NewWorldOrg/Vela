import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { RuleTerms } from '@/lib/rules'
import type { SearchTerms } from '@/lib/search-condition'
import {
  NOTHING_NARROWS,
  draftedOf,
  entryOf,
  searchDraftOfEntry,
  suggestedRuleName,
  termsEntryOfAsked,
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

test('名前が空なら、キーワードがルール名になる', () => {
  const read = draftedOf(entryOf(undefined, SOME))

  assert.equal(read.state === 'drafted' && read.draft.name, SOME.q)
})

test('名前もキーワードも空なら、名前の誤りになる', () => {
  const read = draftedOf(entryOf(undefined, { ...SOME, q: undefined }))

  assert.equal(read.state === 'wrong' && read.problem.field, 'name')
})

test('ルール名の候補は前後の空白を除き、128 文字までにする', () => {
  assert.equal(suggestedRuleName('  星 の夜 '), '星 の夜')
  assert.equal(suggestedRuleName('星'.repeat(200)).length, 128)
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

test('ルールを開いても、欄は URL の条件から組み、URL に載らない印と細かい条件だけをルールから足す', () => {
  const saved: RuleTerms = {
    ...SOME,
    q: '保存したときの言葉',
    excludedMarks: ['Rerun'],
    beyond: [['hour', '22']],
  }
  const asked: SearchTerms = {
    q: 'いま URL にある言葉',
    exclude: undefined,
    fields: 'title',
    genres: ['anime'],
    subgenres: [],
    kind: undefined,
    channels: [],
    days: [],
    from: undefined,
    to: undefined,
  }

  const entry = termsEntryOfAsked(asked, saved)

  assert.equal(entry.q, 'いま URL にある言葉')
  assert.deepEqual(entry.genres, ['anime'])
  assert.deepEqual(entry.marks, ['New'])
  assert.deepEqual(entry.excludedMarks, ['Rerun'])
  assert.deepEqual(entry.beyond, [['hour', '22']])
})

test('ルールを開いていなければ、欄は URL の条件だけから組む', () => {
  assert.deepEqual(
    termsEntryOfAsked(
      {
        q: '星',
        exclude: undefined,
        fields: 'title',
        genres: [],
        subgenres: [],
        kind: undefined,
        channels: [],
        days: [],
        from: undefined,
        to: undefined,
      },
      undefined,
    ),
    termsEntryOfSearch({
      q: '星',
      exclude: undefined,
      fields: 'title',
      genres: [],
      subgenres: [],
      kind: undefined,
      channels: [],
      days: [],
      from: undefined,
      to: undefined,
    }),
  )
})
