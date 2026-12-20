import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  askedOfQuery,
  askedTerms,
  hitJudgingOf,
  searchPreviewAskedOf,
  searchPreviewOver,
  termsToWeigh,
  weighingStill,
} from '@/lib/search-preview'
import type { Rule, RulePreview } from '@/repository/rules'

const signal = new AbortController().signal

const PREVIEW: RulePreview = {
  takes: [
    {
      id: '32736-1024-501',
      whenLabel: '1/2(水) 05:00',
      channelName: '港放送',
      title: '港町の朝',
      alreadyReserved: false,
      verdict: 'contended',
      excludedAsShadow: false,
    },
  ],
  matched: 1,
  making: 1,
  alreadyReserved: 0,
  contended: 1,
  excluded: { shadows: 0, moved: 0 },
}

const RULE = {
  id: '0d000000-0000-4000-8000-000000000001',
  terms: {
    q: '港町',
    fields: 'title',
    genres: [],
    subgenres: [],
    channels: [],
    days: [],
    marks: ['new'],
    excludedMarks: ['rerun'],
    beyond: [],
  },
} as unknown as Rule

const answering =
  (answer: Partial<Response> | Error): typeof fetch =>
  async () => {
    if (answer instanceof Error) {
      throw answer
    }

    return answer as Response
  }

test('the preview is asked for with the terms as they were asked, and read as it was answered', async () => {
  const asked: string[] = []
  const read = await searchPreviewOver('q=%E6%B8%AF', signal, async (href) => {
    asked.push(String(href))

    return Response.json({ state: 'ok', preview: PREVIEW })
  })

  assert.deepEqual(asked, ['/search/preview?q=%E6%B8%AF'])
  assert.deepEqual(read, { state: 'ok', preview: PREVIEW })
})

test('a preview the API refused says what the API said', async () => {
  assert.deepEqual(
    await searchPreviewOver(
      'q=x',
      signal,
      answering(Response.json({ state: 'unread', message: '見られません' })),
    ),
    { state: 'unread', message: '見られません' },
  )
})

test('a session that ended says so rather than that the preview could not be read', async () => {
  assert.deepEqual(
    await searchPreviewOver(
      'q=x',
      signal,
      answering({ type: 'opaqueredirect' }),
    ),
    {
      state: 'unread',
      message: 'サインインが切れているため、操作できませんでした。',
    },
  )
})

test('a preview that never came, or is not the one asked for, says to try later', async () => {
  const unreached = {
    state: 'unread',
    message:
      '一致を見られませんでした。時間をおいてからもう一度お試しください。',
  }

  assert.deepEqual(
    await searchPreviewOver('q=x', signal, answering(new TypeError('gone'))),
    unreached,
  )
  assert.deepEqual(
    await searchPreviewOver('q=x', signal, answering(new Response('<html>'))),
    unreached,
  )
  assert.deepEqual(
    await searchPreviewOver('q=x', signal, answering(Response.json({}))),
    unreached,
  )
})

test('what is asked names the terms and the rule being edited, and nothing about the page', () => {
  const raw = askedTerms(
    askedOfQuery(new URLSearchParams('q=%E6%B8%AF&page=3&sort=start_at.desc')),
    undefined,
  )

  assert.equal(searchPreviewAskedOf(raw, undefined), 'q=%E6%B8%AF')
  assert.equal(searchPreviewAskedOf(raw, RULE), `q=%E6%B8%AF&rule=${RULE.id}`)
})

test('a rule opened without terms in the address is weighed by its own terms', () => {
  const raw = askedTerms(askedOfQuery(new URLSearchParams('')), RULE)

  assert.equal(raw.q, '港町')
  assert.equal(raw.fields, 'title')
})

test('the marks a search cannot write come from the rule being edited', () => {
  const raw = askedTerms(askedOfQuery(new URLSearchParams('q=%E6%B8%AF')), RULE)

  assert.deepEqual(termsToWeigh(raw, RULE).marks, ['new'])
  assert.deepEqual(termsToWeigh(raw, RULE).excludedMarks, ['rerun'])
  assert.deepEqual(termsToWeigh(raw, undefined).marks, [])
})

test('rows are judged only once the preview is there, and say so until then', () => {
  assert.equal(hitJudgingOf({ state: 'none' }), undefined)
  assert.deepEqual(hitJudgingOf({ state: 'waiting' }), { state: 'waiting' })
  assert.deepEqual(
    hitJudgingOf({ state: 'unread', message: 'x', again: false }),
    { state: 'unread' },
  )
  assert.deepEqual(
    hitJudgingOf({ state: 'ok', preview: PREVIEW, again: false }),
    { state: 'ok', verdicts: { '32736-1024-501': 'contended' } },
  )
})

test('a preview is still on its way while none came or the one held is being read again', () => {
  assert.equal(weighingStill({ state: 'none' }), false)
  assert.equal(weighingStill({ state: 'waiting' }), true)
  assert.equal(
    weighingStill({ state: 'ok', preview: PREVIEW, again: false }),
    false,
  )
  assert.equal(
    weighingStill({ state: 'ok', preview: PREVIEW, again: true }),
    true,
  )
  assert.equal(
    weighingStill({ state: 'unread', message: 'x', again: true }),
    true,
  )
})
