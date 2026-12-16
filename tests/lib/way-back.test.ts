import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  FROM_THE_GUIDE,
  FROM_THE_LIBRARY,
  backOf,
  programmeHrefAlong,
  recordingHrefAlong,
  wayBackFrom,
  wayBackOf,
} from '@/lib/way-back'

test('a programme opened from the guide goes back to the guide', () => {
  assert.equal(
    programmeHrefAlong(FROM_THE_GUIDE, '32736-1024-100'),
    '/guide/programs/32736-1024-100',
  )
  assert.deepEqual(backOf(FROM_THE_GUIDE), { href: '/guide', label: '番組表' })
})

test('a recording opened from the library goes back to the library', () => {
  assert.equal(recordingHrefAlong(FROM_THE_LIBRARY, '1274'), '/recordings/1274')
  assert.deepEqual(backOf(FROM_THE_LIBRARY), {
    href: '/library',
    label: 'ライブラリ',
  })
})

test('a programme opened from the search keeps the search in its address and goes back to it', () => {
  const way = wayBackFrom(
    'search',
    new URLSearchParams('q=ニュース&genre=news&genre=anime&page=2&rule=r-1'),
  )

  assert.equal(
    programmeHrefAlong(way, '32736-1024-100'),
    '/search/programs/32736-1024-100?q=%E3%83%8B%E3%83%A5%E3%83%BC%E3%82%B9&genre=news&genre=anime&page=2&rule=r-1',
  )
  assert.deepEqual(backOf(way), {
    href: '/search?q=%E3%83%8B%E3%83%A5%E3%83%BC%E3%82%B9&genre=news&genre=anime&page=2&rule=r-1',
    label: '検索',
  })
})

test('a recording opened from the search stays under the search', () => {
  const way = wayBackFrom('search', new URLSearchParams('q=x'))

  assert.equal(recordingHrefAlong(way, '1301'), '/search/recordings/1301?q=x')
  assert.equal(
    recordingHrefAlong(way, '1301', { at: '0' }),
    '/search/recordings/1301?q=x&at=0',
  )
})

test('a recording opened from the recordings goes back to the same list', () => {
  const way = wayBackFrom('reservations', new URLSearchParams('show=all'))

  assert.equal(
    recordingHrefAlong(way, '1291'),
    '/reservations/recordings/1291?show=all',
  )
  assert.deepEqual(backOf(way), {
    href: '/reservations?show=all',
    label: '録画',
  })
})

test('the way back keeps only what belongs to the screen it came from', () => {
  const way = wayBackFrom(
    'search',
    new URLSearchParams('q=x&at=612&source=recording&play=1&paused=1'),
  )

  assert.deepEqual(backOf(way), { href: '/search?q=x', label: '検索' })
  assert.equal(recordingHrefAlong(way, '7'), '/search/recordings/7?q=x')
})

test('a way back is read from the asked values a page receives', () => {
  const way = wayBackFrom('search', {
    q: 'x',
    genre: ['news', 'anime'],
    at: '5',
    nothing: undefined,
  })

  assert.deepEqual(backOf(way), {
    href: '/search?q=x&genre=news&genre=anime',
    label: '検索',
  })
})

test('an empty search goes back to the search without a question mark', () => {
  const way = wayBackFrom('search', new URLSearchParams(''))

  assert.equal(programmeHrefAlong(way, 'k'), '/search/programs/k')
  assert.deepEqual(backOf(way), { href: '/search', label: '検索' })
})

test('the way back is found again from the address of the page', () => {
  assert.deepEqual(
    wayBackOf('/search/programs/k', 'q=x&at=3'),
    wayBackFrom('search', new URLSearchParams('q=x')),
  )
  assert.deepEqual(
    wayBackOf('/reservations/recordings/9', 'show=all&at=3'),
    wayBackFrom('reservations', new URLSearchParams('show=all')),
  )
  assert.deepEqual(wayBackOf('/recordings/9', 'at=3'), FROM_THE_LIBRARY)
  assert.deepEqual(wayBackOf('/guide/programs/k', ''), FROM_THE_GUIDE)
  assert.equal(wayBackOf('/guide', ''), undefined)
})
