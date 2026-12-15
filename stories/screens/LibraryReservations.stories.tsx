import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type {
  RecordingBatch,
  RecordingDiscarded,
  ThumbnailRemakes,
} from '@/repository/recordings'
import type { Recording } from '@/repository/recordings'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import { inProgressFirst } from '@/lib/recordings'
import { LibraryView } from '@/components/library/library-view'
import { inTheApp } from '@/stories/frames'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { PHONE } from '@/stories/rows-as-cards'
import {
  LIBRARY_RESERVATION_ACTIONS,
  LIBRARY_RESERVATIONS,
  LIBRARY_TUNERS,
  recordingsFromNow,
  reservationsAsked,
} from '@/stories/fixtures/library-reservations'

const WIDE = { width: 1440, height: 900 }

const all = inProgressFirst(
  recordingsFromNow(RECORDING_FIXTURES).sort((a, b) =>
    (b.startedAt ?? '').localeCompare(a.startedAt ?? ''),
  ),
)

function resultOf(items: Recording[]) {
  return {
    items,
    total: items.length,
    channels: [...new Set(items.map((r) => r.channel))],
    years: [...new Set(items.map((r) => r.year))].sort((a, b) => b - a),
    genres: [
      ...new Set(items.map((r) => r.genre).filter((g) => g !== undefined)),
    ],
    filter: {},
  }
}

async function deleting(): Promise<RecordingDiscarded> {
  return { state: 'ok', filesRemoved: 1 }
}

async function deletingAll(ids: string[]): Promise<RecordingBatch> {
  return { state: 'ok', done: ids.length }
}

async function remaking(ids: string[]): Promise<ThumbnailRemakes> {
  return { state: 'ok', items: ids.map((id) => ({ id, outcome: 'queued' })) }
}

const RESERVATIONS = {
  items: LIBRARY_RESERVATIONS,
  actions: LIBRARY_RESERVATION_ACTIONS,
  tuners: LIBRARY_TUNERS,
}

const meta = {
  title: 'Screens/ライブラリ/予約と録画',
  component: LibraryView,
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/library' } },
    layout: 'fullscreen',
    screen: WIDE,
  },
  args: {
    result: resultOf(all),
    filter: {},
    onDelete: deleting,
    onDeleteAll: deletingAll,
    onRemakeThumbnails: remaking,
    view: { by: 'date', as: 'table' },
    reservations: RESERVATIONS,
  },
  decorators: [inTheApp],
} satisfies Meta<typeof LibraryView>

export default meta
type Story = StoryObj<typeof meta>

function shelvesOf(canvasElement: HTMLElement): HTMLElement {
  return canvasElement.querySelector<HTMLElement>(
    '[data-slot="library-shelves"]',
  )!
}

function rowsOf(canvasElement: HTMLElement): string[] {
  return [
    ...shelvesOf(canvasElement).querySelectorAll<HTMLElement>(
      'tbody tr[data-reservation], tbody tr[data-recording], tbody tr[data-slot="now-line"]',
    ),
  ].map(
    (row) =>
      row.dataset.reservation ??
      row.dataset.recording ??
      (row.dataset.slot === 'now-line' ? 'いま' : ''),
  )
}

function rowOf(canvasElement: HTMLElement, id: string): HTMLElement {
  return shelvesOf(canvasElement).querySelector<HTMLElement>(
    `tr[data-reservation="${id}"]`,
  )!
}

function problemsOf(canvasElement: HTMLElement) {
  return within(
    canvasElement.querySelector<HTMLElement>('[data-slot="library-columns"]')
      ?.parentElement ?? canvasElement,
  )
}

export const 予約と録画: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', { level: 1, name: '録画' }),
    ).toBeVisible()

    await afterTheArrival(canvasElement)

    const rows = rowsOf(canvasElement)
    const now = rows.indexOf('いま')

    await expect(rows.slice(0, now)).toEqual([
      'r-712',
      'r-711',
      'r-703',
      'r-701',
      'r-702',
      'r-704',
    ])
    await expect(rows[now + 1]).toBe('1291')
    await expect(rows).not.toContain('r-705')

    const line = shelvesOf(canvasElement).querySelector<HTMLElement>(
      '[data-slot="now-line"]',
    )!
    const shelves = shelvesOf(canvasElement)

    await waitFor(() =>
      expect(
        Math.abs(
          line.getBoundingClientRect().top -
            shelves.getBoundingClientRect().top,
        ),
      ).toBeLessThan(80),
    )

    const music = rowOf(canvasElement, 'r-704')

    await expect(
      within(music).getByText('あと', { exact: false }),
    ).toBeVisible()
    await expect(
      within(music).getByRole('button', { name: '取消' }),
    ).toBeVisible()

    const side = canvas.getByRole('complementary', { name: '録画の予定' })

    await expect(side).toBeVisible()
    await expect(
      within(side).getByRole('button', { name: 'こちらを録る' }),
    ).toBeVisible()

    reservationsAsked.length = 0
    await userEvent.click(within(music).getByRole('button', { name: '取消' }))
    await waitFor(() => expect(reservationsAsked).toEqual(['cancel:r-704']))
  },
}

export const 取り消した予約も並べる: Story = {
  args: { reservations: { ...RESERVATIONS, cancelled: true } },
  play: async ({ canvasElement }) => {
    const row = rowOf(canvasElement, 'r-705')

    await expect(row).toHaveAttribute('data-standing', 'cancelled')
    await expect(within(row).queryByRole('button', { name: '取消' })).toBeNull()

    reservationsAsked.length = 0
    await userEvent.click(within(row).getByRole('button', { name: '戻す' }))
    await waitFor(() => expect(reservationsAsked).toEqual(['restore:r-705']))
  },
}

export const 録れなかった回: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const missed = rowOf(canvasElement, 'r-721')
    const tuned = rowOf(canvasElement, 'r-722')
    const spent = rowOf(canvasElement, 'r-723')

    await expect(
      within(missed).getByText(
        '録り逃し・チューナーが足りませんでした(代わりに 週末キッチンの手帖 を録りました)',
      ),
    ).toBeVisible()
    await expect(within(tuned).getByText(/^選局失敗・/)).toBeVisible()
    await expect(within(spent).getByText('録画失敗・試行の上限')).toBeVisible()

    const rows = rowsOf(canvasElement)

    await expect(rows.indexOf('r-721')).toBeLessThan(rows.indexOf('r-722'))
    await expect(rows.indexOf('r-722')).toBeLessThan(rows.indexOf('r-723'))
    await expect(rows.indexOf('いま')).toBeLessThan(rows.indexOf('r-721'))

    await expect(
      within(missed).queryByRole('button', { name: '取消' }),
    ).toBeNull()

    reservationsAsked.length = 0
    await userEvent.click(within(spent).getByRole('button', { name: '削除' }))
    await waitFor(() => expect(reservationsAsked).toEqual(['discard:r-723']))
  },
}

export const 競合で絞った: Story = {
  play: async ({ canvasElement }) => {
    const chips = problemsOf(canvasElement).getByRole('group', {
      name: '問題',
    })
    const conflict = within(chips).getByRole('button', { name: /競合/ })

    await expect(conflict).toHaveAttribute('aria-pressed', 'false')
    await expect(conflict).toHaveTextContent('競合1')
    await userEvent.click(conflict)
    await expect(conflict).toHaveAttribute('aria-pressed', 'true')

    await waitFor(() =>
      expect(rowsOf(canvasElement)).toEqual([
        'r-703',
        'r-701',
        'r-702',
        'いま',
      ]),
    )

    await afterTheArrival(canvasElement)

    const clash = rowOf(canvasElement, 'r-703')

    await expect(within(clash).getByText(/^競合・/)).toBeVisible()
    await userEvent.click(
      within(clash).getByRole('button', {
        name: '土曜ドキュメント「峠を越える人々」',
      }),
    )

    const choice = shelvesOf(canvasElement).querySelector<HTMLElement>(
      'tr[data-choice-for="r-703"]',
    )!

    await expect(
      within(choice).getByRole('button', { name: 'この予約を取り消し' }),
    ).toBeVisible()

    reservationsAsked.length = 0
    await userEvent.click(
      within(choice).getByRole('button', { name: 'この予約を優先' }),
    )
    await waitFor(() => expect(reservationsAsked).toEqual(['raise:r-703:11']))

    await userEvent.click(conflict)
    await expect(conflict).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(rowsOf(canvasElement)).toContain('1291'))
  },
}

export const 失敗で絞った: Story = {
  play: async ({ canvasElement }) => {
    const chips = problemsOf(canvasElement).getByRole('group', {
      name: '問題',
    })

    await expect(
      within(chips)
        .getAllByRole('button')
        .map((one) => one.textContent),
    ).toEqual([
      '競合1',
      '失敗3',
      '録り逃し1',
      '尻切れ1',
      'スクランブル残存1',
      'ファイル不在1',
    ])

    const failed = within(chips).getByRole('button', { name: /失敗/ })

    await userEvent.click(failed)
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toEqual(['いま', 'r-722', 'r-723', '1239']),
    )

    await userEvent.click(failed)
    await waitFor(() => expect(rowsOf(canvasElement)).toContain('r-721'))
  },
}

export const シリーズ: Story = {
  args: { view: { by: 'series', as: 'table' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const head = canvas.getByRole('rowheader', { name: /^コメット急行/ })

    await expect(head).toHaveTextContent(/録画 1・予約 2/)
    await expect(head).toHaveTextContent(/次回/)

    const group = head.closest('tbody')!

    await expect(
      [...group.querySelectorAll<HTMLElement>('tr[data-reservation]')].map(
        (row) => row.dataset.reservation,
      ),
    ).toEqual(['r-712', 'r-711'])
  },
}

export const 電話: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-library"]',
    )!
    const order = [
      ...list.querySelectorAll<HTMLElement>(
        'li[data-reservation], li[data-recording], [data-slot="now-line"]',
      ),
    ].map(
      (one) =>
        one.dataset.reservation ??
        one.dataset.recording ??
        (one.dataset.slot === 'now-line' ? 'いま' : ''),
    )
    const now = order.indexOf('いま')

    await expect(order.slice(0, now)).toEqual([
      'r-712',
      'r-711',
      'r-703',
      'r-701',
      'r-702',
      'r-704',
    ])
    await expect(order[now + 1]).toBe('1291')

    const missed = list.querySelector<HTMLElement>(
      'li[data-reservation="r-721"]',
    )!

    await expect(within(missed).getByText(/^録り逃し・/)).toBeVisible()

    const music = list.querySelector<HTMLElement>(
      'li[data-reservation="r-704"]',
    )!

    reservationsAsked.length = 0
    await userEvent.click(within(music).getByRole('button', { name: '取消' }))
    await waitFor(() => expect(reservationsAsked).toEqual(['cancel:r-704']))
  },
}
