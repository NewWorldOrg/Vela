import assert from 'node:assert/strict'
import { test } from 'node:test'

import { DESTINATIONS } from '@/lib/destinations'
import { SETTINGS_SCREENS, phoneBarOf } from '@/lib/phone-bar'

test('the head of each tab says its name and has no arrow back', () => {
  for (const { href, label } of DESTINATIONS) {
    assert.deepEqual(phoneBarOf(href), { title: label })
  }
})

test('each setting says its name and goes back to the settings', () => {
  for (const { href, label } of SETTINGS_SCREENS) {
    assert.deepEqual(phoneBarOf(href), {
      title: label,
      back: { href: '/settings', label: '設定' },
    })
  }
})

test('a screen a setting presses into goes back to that setting', () => {
  assert.deepEqual(phoneBarOf('/settings/channels/scan/7'), {
    title: 'スキャン結果',
    back: { href: '/settings/channels', label: 'チャンネル' },
  })
})

test('a screen pressed into from a tab goes back to the head of that tab', () => {
  assert.deepEqual(phoneBarOf('/search').back, {
    href: '/guide',
    label: '番組表',
  })
  assert.deepEqual(phoneBarOf('/settings/integrity').back, {
    href: '/settings',
    label: '設定',
  })
  assert.deepEqual(phoneBarOf('/recordings/12').back, {
    href: '/library',
    label: 'ライブラリ',
  })
})

test('a detail opened from the search goes back to the same search', () => {
  assert.deepEqual(
    phoneBarOf('/search/programs/32736-1024-100', 'q=x&page=2'),
    {
      title: '番組詳細',
      back: { href: '/search?q=x&page=2', label: '検索' },
    },
  )
  assert.deepEqual(phoneBarOf('/search/recordings/1301', 'q=x&at=12'), {
    title: '録画詳細',
    back: { href: '/search?q=x', label: '検索' },
  })
})

test('a recording opened from the recordings goes back to the same list', () => {
  assert.deepEqual(phoneBarOf('/reservations/recordings/1291', 'show=all'), {
    title: '録画詳細',
    back: { href: '/reservations?show=all', label: '予約' },
  })
})

test('the search gives its bar to the field, without the theme', () => {
  assert.equal(phoneBarOf('/search').withoutTheme, true)
  assert.equal(phoneBarOf('/guide').withoutTheme, undefined)
})
