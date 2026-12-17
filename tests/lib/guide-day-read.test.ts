import assert from 'node:assert/strict'
import { test } from 'node:test'

import { guideDayOver } from '@/lib/guide-day-read'
import { packedRowsOf } from '@/lib/packed-rows'

const PROGRAM = {
  id: '32736-1024-501',
  channelId: '32736-1024',
  title: '港町の朝',
  genre: 'news' as const,
  genreLabel: 'ニュース/報道',
  startMin: 60,
  durationMin: 30,
  startLabel: '05:00',
  endLabel: '05:30',
}

const signal = new AbortController().signal

const answering =
  (answer: Partial<Response> | Error): typeof fetch =>
  async () => {
    if (answer instanceof Error) {
      throw answer
    }

    return answer as Response
  }

test('a day is asked for by its kind and its date, and unpacked', async () => {
  const asked: string[] = []
  const read = await guideDayOver('bs', '2030-01-02', signal, async (href) => {
    asked.push(String(href))

    return Response.json({ state: 'ok', programs: packedRowsOf([PROGRAM]) })
  })

  assert.deepEqual(asked, ['/guide/day?kind=bs&date=2030-01-02'])
  assert.deepEqual(read, { state: 'ok', programs: [PROGRAM] })
})

test('a day the API refused says what the API said', async () => {
  assert.deepEqual(
    await guideDayOver(
      'bs',
      '2030-01-02',
      signal,
      answering(
        Response.json({ state: 'unread', message: '番組表を読めませんでした' }),
      ),
    ),
    { state: 'unread', message: '番組表を読めませんでした' },
  )
})

test('a session that ended says so rather than that the day could not be read', async () => {
  const read = await guideDayOver(
    'bs',
    '2030-01-02',
    signal,
    answering({ type: 'opaqueredirect' }),
  )

  assert.deepEqual(read, {
    state: 'unread',
    message: 'サインインが切れているため、番組情報を表示できませんでした。',
  })
})

test('an answer that never came, or is not the one asked for, says to try later', async () => {
  const unreached = {
    state: 'unread',
    message:
      '番組情報を読み込めませんでした。時間をおいてからもう一度お試しください。',
  }

  assert.deepEqual(
    await guideDayOver(
      'bs',
      '2030-01-02',
      signal,
      answering(new TypeError('not there')),
    ),
    unreached,
  )
  assert.deepEqual(
    await guideDayOver(
      'bs',
      '2030-01-02',
      signal,
      answering(new Response('<html>')),
    ),
    unreached,
  )
})
