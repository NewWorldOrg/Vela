import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  recordingsHolding,
  reservationMarkOf,
  reservationsAhead,
  rulesHolding,
  wordsOf,
} from '@/lib/search-sections'
import { ruleSearchHref } from '@/lib/rules'
import type { Recording } from '@/repository/recordings'
import type { Reservation } from '@/repository/reservations'
import type { Rule } from '@/repository/rules'

const NOW = new Date('2026-08-09T12:00:00Z')

function at(hours: number): string {
  return new Date(NOW.getTime() + hours * 60 * 60 * 1000).toISOString()
}

function reservation(
  id: string,
  title: string,
  from: number,
  more: Partial<Reservation> = {},
): Reservation {
  return {
    id,
    title,
    channelName: '中央テレビ1',
    whenLabel: '',
    span: { startAt: at(from), endAt: at(from + 1) },
    origin: '手動',
    standing: 'scheduled',
    endAtConfirmed: true,
    receptionUnavailable: false,
    priority: 10,
    marginBeforeSeconds: 0,
    marginAfterSeconds: 0,
    encodeWhenRecorded: true,
    discardable: false,
    restorable: false,
    ...more,
  }
}

function rule(id: string, name: string, q?: string): Rule {
  return {
    id,
    name,
    terms: {
      q,
      fields: 'title,description',
      genres: [],
      subgenres: [],
      channels: [],
      days: [],
      marks: [],
      excludedMarks: [],
      beyond: [],
    },
    priority: 10,
    enabled: true,
    marginBeforeSeconds: 0,
    marginAfterSeconds: 0,
    encodeWhenRecorded: true,
    createdAt: at(-100),
  }
}

test('言葉は空白で区切り、空の言葉は数えない', () => {
  assert.deepEqual(wordsOf(' 星の  旅 '), ['星の', '旅'])
  assert.deepEqual(wordsOf(undefined), [])
  assert.deepEqual(wordsOf('   '), [])
})

test('予約の節は、言葉を全部含む、これから録る予約と録画中の予約を、近い順に並べる', () => {
  const found = reservationsAhead(
    [
      reservation('later', '星の旅 #2', 30),
      reservation('now', '星の旅 #1', -0.5),
      reservation('taping', '星の旅 前夜祭', -0.8, { standing: 'recording' }),
      reservation('over', '星の旅 #0', -5),
      reservation('clash', '星の旅 特別編', 3, { standing: 'conflict' }),
      reservation('gone', '星の旅 #3', 50, { standing: 'cancelled' }),
      reservation('other', '海の話', 2),
    ],
    ['星の', '旅'],
    NOW,
  )

  assert.deepEqual(
    found.map((one) => one.id),
    ['taping', 'now', 'clash', 'later'],
  )
})

test('予約の丸は、録画中・競合・予約を予約の状態で見分ける', () => {
  assert.equal(
    reservationMarkOf(reservation('a', 'x', -0.5, { standing: 'recording' })),
    'recording',
  )
  assert.equal(
    reservationMarkOf(reservation('b', 'x', 2, { standing: 'conflict' })),
    'conflict',
  )
  assert.equal(reservationMarkOf(reservation('c', 'x', 2)), 'booked')
})

test('始まる時刻を過ぎても、録画が始まっていない予約は録画中と言わない', () => {
  assert.equal(reservationMarkOf(reservation('late', 'x', -0.1)), 'booked')
})

test('録画の節は、番組名に言葉を全部含む録画で、大文字と小文字を区別しない', () => {
  const recordings = [
    { id: '1', title: 'Comet Express #1' },
    { id: '2', title: 'コメット急行' },
  ] as Recording[]

  assert.deepEqual(
    recordingsHolding(recordings, ['comet']).map((one) => one.id),
    ['1'],
  )
})

test('ルールの節は、名前かキーワードに言葉を含むルール', () => {
  const rules = [
    rule('r1', '深夜アニメを追う', 'アニメ'),
    rule('r2', '星の旅', undefined),
    rule('r3', 'ドラマ', '最終回'),
  ]

  assert.deepEqual(
    rulesHolding(rules, ['アニメ']).map((one) => one.id),
    ['r1'],
  )
  assert.deepEqual(
    rulesHolding(rules, ['最終回']).map((one) => one.id),
    ['r3'],
  )
  assert.deepEqual(
    rulesHolding(rules, []).map((one) => one.id),
    ['r1', 'r2', 'r3'],
  )
})

test('ルールを押すと、検索の画面でそのルールを開く', () => {
  assert.equal(ruleSearchHref('rule-301'), '/search?rule=rule-301')
})
