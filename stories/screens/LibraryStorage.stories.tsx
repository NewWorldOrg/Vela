import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { getRouter } from '@storybook/nextjs/navigation.mock'

import type { Recording } from '@/repository/recordings'
import type { StorageWrite } from '@/repository/storage'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import {
  SHELVED_ON_ONE_DISK,
  SHELVED_ON_THREE_DISKS,
} from '@/stories/fixtures/library-places'
import { inProgressFirst } from '@/lib/recordings'
import { formatClock } from '@/lib/format'
import { LibraryView } from '@/components/library/library-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheApp } from '@/stories/frames'
import { NARROW_PHONE, PHONE } from '@/stories/rows-as-cards'
import { plain, saying } from '@/stories/saying'

const all = inProgressFirst(
  [...RECORDING_FIXTURES].sort(
    (a, b) =>
      b.startedAt.localeCompare(a.startedAt) ||
      b.id.localeCompare(a.id, undefined, { numeric: true }),
  ),
)

function resultOf(items: Recording[]) {
  return {
    items,
    total: all.length,
    channels: [...new Set(all.map((r) => r.channel))],
    years: [...new Set(all.map((r) => r.year))].sort((a, b) => b - a),
    genres: [
      ...new Set(all.map((r) => r.genre).filter((g) => g !== undefined)),
    ],
    filter: {},
  }
}

const PLACES = SHELVED_ON_THREE_DISKS.places

function recorded(id: string): Recording {
  const found = all.find((one) => one.id === id)

  if (!found) {
    throw new Error(`no recording ${id} among the fixtures`)
  }

  return found
}

const ON_PRIMARY = [recorded('1274'), recorded('1270'), recorded('1266')]

const ON_BOTH = [recorded('1274'), recorded('1270'), recorded('1247')]

const moved = fn<(ids: string[], to: string) => Promise<StorageWrite>>(
  async () => ({ state: 'ok' }),
)

const meta = {
  title: 'Screens/ライブラリ/ライブラリの保存先',
  component: LibraryView,
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/library' } },
    layout: 'fullscreen',
  },
  args: {
    result: resultOf(all),
    filter: {},
    view: { by: 'date', as: 'table' },
    onDelete: async () => ({ state: 'ok', filesRemoved: 1 }) as const,
    onDeleteAll: async (ids: string[]) =>
      ({ state: 'ok', done: ids.length }) as const,
    onRemakeThumbnails: async (ids: string[]) =>
      ({
        state: 'ok',
        items: ids.map((id) => ({ id, outcome: 'queued' })),
      }) as const,
    places: SHELVED_ON_THREE_DISKS,
    onMoveAll: (ids: string[], to: string) => moved(ids, to),
  },
  decorators: [inTheApp],
} satisfies Meta<typeof LibraryView>

export default meta
type Story = StoryObj<typeof meta>

function drawn(one: HTMLElement): boolean {
  return one.getBoundingClientRect().width > 0
}

function drawnOf<T extends HTMLElement>(found: T[]): T {
  const first = found.find(drawn)

  if (!first) {
    throw new Error('none of them is drawn')
  }

  return first
}

function placeOf(canvasElement: HTMLElement, recording: Recording) {
  return drawnOf([
    ...canvasElement.querySelectorAll<HTMLElement>(
      `[data-recording="${recording.id}"]`,
    ),
  ])
}

function pickOf(canvasElement: HTMLElement, recording: Recording) {
  return within(placeOf(canvasElement, recording)).getByRole('checkbox', {
    name: `${recording.title} を選択`,
  })
}

function pickingRow(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('toolbar', {
    name: '選んだ録画の操作',
  })
}

async function startWith(canvasElement: HTMLElement, recording: Recording) {
  const toggle = within(canvasElement)
    .queryAllByRole('button', { name: '選択' })
    .find(drawn)

  if (toggle) {
    await userEvent.click(toggle)
    await userEvent.click(pickOf(canvasElement, recording))

    return
  }

  await userEvent.hover(
    placeOf(canvasElement, recording).querySelector<HTMLElement>(
      '[data-thumbnail]',
    )!,
  )
  await waitFor(() =>
    expect(getComputedStyle(pickOf(canvasElement, recording)).opacity).toBe(
      '1',
    ),
  )
  await userEvent.click(pickOf(canvasElement, recording))
}

async function choose(
  canvasElement: HTMLElement,
  [first, ...rest]: Recording[],
): Promise<HTMLElement> {
  await afterTheArrival(canvasElement)
  await startWith(canvasElement, first)

  for (const one of rest) {
    await userEvent.click(pickOf(canvasElement, one))
  }

  for (const one of [first, ...rest]) {
    await expect(pickOf(canvasElement, one)).toBeChecked()
  }

  await afterTheArrival(canvasElement)

  return pickingRow(canvasElement)
}

function recordingMarksOn(canvasElement: HTMLElement): number {
  return canvasElement.querySelectorAll('[data-slot="recording-mark"]').length
}

function recordingMarksUnderATick(canvasElement: HTMLElement): number {
  const ticks = [
    ...canvasElement.querySelectorAll('[data-slot="pick-mark"]'),
  ].map((one) => one.getBoundingClientRect())

  return [...canvasElement.querySelectorAll('[data-slot="recording-mark"]')]
    .map((one) => one.getBoundingClientRect())
    .filter((mark) =>
      ticks.some(
        (tick) =>
          tick.left < mark.right &&
          mark.left < tick.right &&
          tick.top < mark.bottom &&
          mark.top < tick.bottom,
      ),
    ).length
}

function pressesOn(bar: HTMLElement): string[] {
  return within(bar)
    .getAllByRole('button')
    .map((one) => one.getAttribute('aria-label') ?? plain(one.textContent))
}

async function askToMove(
  canvasElement: HTMLElement,
  chosen: Recording[],
): Promise<HTMLElement> {
  const bar = await choose(canvasElement, chosen)

  await userEvent.click(within(bar).getByRole('button', { name: '移動' }))

  const dialog = await screen.findByRole('dialog', { name: '録画を移動' })

  await afterTheArrival(canvasElement)

  return dialog
}

function saidByTheDialog(dialog: HTMLElement): string[] {
  return [
    ...dialog.querySelectorAll(
      '[data-slot="dialog-description"] [data-slot="sentences"] > span',
    ),
  ].map((one) => plain(one.textContent))
}

function stayingIn(dialog: HTMLElement): string | undefined {
  const hint = dialog.querySelector('[data-slot="field-hint"]')

  return hint ? plain(hint.textContent) : undefined
}

async function stopsChoosing(canvasElement: HTMLElement): Promise<void> {
  const canvas = within(canvasElement)

  await waitFor(() => expect(canvas.queryByRole('toolbar')).toBeNull())
  await expect(canvas.queryAllByRole('checkbox', { checked: true })).toEqual([])
}

function theTable(canvasElement: HTMLElement): HTMLTableElement {
  const table = canvasElement.querySelector('table')

  if (!table) {
    throw new Error('the table is not drawn')
  }

  return table
}

function headsOf(table: HTMLTableElement): string[] {
  return within(table)
    .getAllByRole('columnheader')
    .filter(drawn)
    .map((one) => plain(one.textContent))
}

function narrowing(canvasElement: HTMLElement): HTMLElement | undefined {
  return within(canvasElement)
    .queryAllByRole('combobox', { name: '保存先' })
    .find(drawn)
}

export const 表に保存先が並ぶ: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const table = theTable(canvasElement)
    const container = table.closest<HTMLElement>(
      '[data-slot="table-container"]',
    )!

    await expect(headsOf(table).slice(1, 6)).toEqual([
      '番組',
      'チャンネル',
      '録画日時',
      '長さ',
      '保存先',
    ])

    for (const one of all) {
      const cell = placeOf(canvasElement, one).querySelector<HTMLElement>(
        '[data-slot="recording-disk"]',
      )!

      await expect(plain(cell.textContent)).toBe(PLACES[one.id])
      await expect(cell.getBoundingClientRect().right).toBeLessThanOrEqual(
        container.getBoundingClientRect().right,
      )
    }

    await expect(container.scrollWidth).toBeLessThanOrEqual(
      container.clientWidth,
    )
    await expect(plain(narrowing(canvasElement)?.textContent ?? '')).toBe(
      '保存先すべて',
    )
  },
}

export const 保存先で絞る: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    getRouter().replace.mockClear()
    await userEvent.click(narrowing(canvasElement)!)

    const list = await screen.findByRole('listbox')

    await expect(
      within(list)
        .getAllByRole('option')
        .map((one) => plain(one.textContent)),
    ).toEqual(['すべて', 'primary', 'hdd', 'ssd'])
    await userEvent.click(within(list).getByRole('option', { name: 'hdd' }))
    await waitFor(() =>
      expect(getRouter().replace).toHaveBeenCalledWith(
        expect.stringContaining('disk=hdd'),
        { scroll: false },
      ),
    )
  },
}

const ONLY_ON_HDD = all.filter((one) => PLACES[one.id] === 'hdd')

export const 保存先で絞ったところ: Story = {
  args: {
    result: resultOf(ONLY_ON_HDD),
    places: { ...SHELVED_ON_THREE_DISKS, only: 'hdd' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await expect(plain(narrowing(canvasElement)?.textContent ?? '')).toBe(
      '保存先hdd',
    )
    await expect(
      drawnOf(canvas.getAllByRole('button', { name: '条件を解除' })),
    ).toBeVisible()
    await expect(
      within(theTable(canvasElement))
        .getAllByRole('row')
        .slice(1)
        .map((row) =>
          plain(
            row.querySelector('[data-slot="recording-disk"]')?.textContent ??
              '',
          ),
        ),
    ).toEqual(ONLY_ON_HDD.map(() => 'hdd'))
  },
}

export const 選んだ3件の帯に移動が並ぶ: Story = {
  play: async ({ canvasElement }) => {
    const bar = await choose(canvasElement, ON_PRIMARY)

    await expect(bar).toHaveTextContent('3 件を選択')
    await expect(pressesOn(bar)).toEqual([
      '閉じる',
      'すべて選択',
      '移動',
      'サムネイルを再生成',
      '削除',
    ])
    await expect(
      within(bar).getByRole('button', { name: '移動' }),
    ).toBeEnabled()
    await expect(
      within(bar).getByRole('button', { name: '移動' }),
    ).toHaveAttribute('data-variant', 'process')

    const box = bar.getBoundingClientRect()

    await expect(box.left).toBeGreaterThanOrEqual(0)
    await expect(box.right).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  },
}

export const 選んだ録画を移動する対話: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_PRIMARY)
    const asked = within(dialog)

    await expect(saidByTheDialog(dialog)).toEqual([
      '選んだ録画 3 件（36 GB）を移動します。',
      '番組の録画中は待ち、終わってから移動します。',
    ])
    await expect(
      plain(asked.getByRole('combobox', { name: '移動先' }).textContent),
    ).toBe('hdd（空き 797 GB）')
    await expect(stayingIn(dialog)).toBeUndefined()
    await expect(asked.queryByRole('status')).toBeNull()
    await expect(
      asked.getByRole('button', { name: '移動する' }),
    ).toHaveAttribute('aria-disabled', 'false')
    await expect(
      asked.getByRole('button', { name: 'キャンセル' }),
    ).toBeVisible()
  },
}

export const 選んだ録画を移動する: Story = {
  play: async ({ canvasElement }) => {
    moved.mockClear()

    const dialog = await askToMove(canvasElement, ON_PRIMARY)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith(['1274', '1270', '1266'], 'hdd'),
    )
    await expect(moved).toHaveBeenCalledTimes(1)
    await expect(
      await screen.findByText(saying('3 件を hdd へ移動します。')),
    ).toBeVisible()
    await expect(
      screen.getByRole('button', { name: '進み具合を見る' }),
    ).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    await stopsChoosing(canvasElement)
  },
}

export const 移動のあとで進み具合を見に行く: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_PRIMARY)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    getRouter().push.mockClear()
    await userEvent.click(
      await screen.findByRole('button', { name: '進み具合を見る' }),
    )
    await expect(getRouter().push).toHaveBeenCalledWith('/settings/storage')
  },
}

export const 移動先にもうある録画がある対話: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_BOTH)
    const destination = within(dialog).getByRole('combobox', {
      name: '移動先',
    })
    const hint = dialog.querySelector<HTMLElement>('[data-slot="field-hint"]')!

    await expect(saidByTheDialog(dialog)).toEqual([
      '選んだ録画 3 件（11 GB）を移動します。',
      '番組の録画中は待ち、終わってから移動します。',
    ])
    await expect(plain(destination.textContent)).toBe('hdd（空き 797 GB）')
    await expect(stayingIn(dialog)).toBe(
      '1 件は、もう hdd にあります。移動するのは 2 件（6.7 GB）です。',
    )
    await expect(hint).toBeVisible()
    await expect(destination).toHaveAttribute('aria-describedby', hint.id)
  },
}

export const 移動先にもうある録画は動かさない: Story = {
  play: async ({ canvasElement }) => {
    moved.mockClear()

    const dialog = await askToMove(canvasElement, ON_BOTH)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith(['1274', '1270'], 'hdd'),
    )
    await expect(
      await screen.findByText(saying('2 件を hdd へ移動します。')),
    ).toBeVisible()
    await stopsChoosing(canvasElement)
  },
}

export const 移動を始められなかった: Story = {
  args: {
    onMoveAll: async () => ({ state: 'unauthenticated' }) as const,
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_PRIMARY)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await expect(
      await within(dialog).findByText(
        saying('サインインが切れているため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(dialog).toBeVisible()
    await expect(
      within(canvasElement).getByRole('toolbar', {
        name: '選んだ録画の操作',
        hidden: true,
      }),
    ).toHaveTextContent('3 件を選択')
  },
}

export const 録画中を選ぶと移動は押せない: Story = {
  play: async ({ canvasElement }) => {
    const bar = await choose(canvasElement, [
      recorded('1274'),
      recorded('1291'),
    ])

    await expect(
      within(bar).getByRole('button', { name: '移動' }),
    ).toBeDisabled()
    await expect(
      within(bar).getByRole('button', { name: '削除' }),
    ).toBeDisabled()
  },
}

export const 移動先のない録画を選ぶと移動は押せない: Story = {
  play: async ({ canvasElement }) => {
    const bar = await choose(canvasElement, [recorded('1247')])

    await expect(
      within(bar).getByRole('button', { name: '移動' }),
    ).toBeDisabled()
    await expect(
      within(bar).getByRole('button', { name: '削除' }),
    ).toBeEnabled()
  },
}

export const 格子でも帯に移動が並ぶ: Story = {
  args: { view: { by: 'date', as: 'grid' } },
  play: async ({ canvasElement }) => {
    const bar = await choose(canvasElement, ON_PRIMARY)

    await expect(
      within(bar).getByRole('button', { name: '移動' }),
    ).toBeEnabled()
    await expect(recordingMarksOn(canvasElement)).toBeGreaterThan(0)
    await expect(recordingMarksUnderATick(canvasElement)).toBe(0)

    for (const one of all) {
      await expect(
        plain(placeOf(canvasElement, one).textContent ?? ''),
      ).toContain(
        `${one.channel} · ${formatClock(new Date(one.startedAt).getTime())} · ${PLACES[one.id]}`,
      )
    }
  },
}

export const ディスクが1つなら格子にも保存先を出さない: Story = {
  args: { places: SHELVED_ON_ONE_DISK, view: { by: 'date', as: 'grid' } },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    for (const one of all) {
      await expect(
        plain(placeOf(canvasElement, one).textContent ?? ''),
      ).not.toContain('primary')
    }
  },
}

export const ディスクが1つなら保存先を出さない: Story = {
  args: { places: SHELVED_ON_ONE_DISK },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(headsOf(theTable(canvasElement))).not.toContain('保存先')
    await expect(
      canvasElement.querySelector('[data-slot="recording-disk"]'),
    ).toBeNull()
    await expect(narrowing(canvasElement)).toBeUndefined()

    const bar = await choose(canvasElement, ON_PRIMARY)

    await expect(pressesOn(bar)).toEqual([
      '閉じる',
      'すべて選択',
      'サムネイルを再生成',
      '削除',
    ])
  },
}

function phoneRowOf(canvasElement: HTMLElement, recording: Recording) {
  const rows = canvasElement.querySelector<HTMLElement>(
    '[data-slot="phone-recording-rows"]',
  )!

  return rows.querySelector<HTMLElement>(`[data-recording="${recording.id}"]`)!
}

export const 電話_行に保存先が並ぶ: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    for (const one of all) {
      await expect(
        plain(phoneRowOf(canvasElement, one).textContent ?? ''),
      ).toContain(
        `${one.channel} · ${formatClock(new Date(one.startedAt).getTime())} · ${PLACES[one.id]}`,
      )
    }

    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
    await userEvent.click(canvas.getByRole('button', { name: '絞り込み' }))
    await expect(narrowing(canvasElement)).toBeVisible()
    await expect(canvas.getAllByRole('combobox').filter(drawn)).toHaveLength(4)
  },
}

export const 電話_選んだ3件の帯に移動が並ぶ: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const band = await choose(canvasElement, ON_PRIMARY)

    await expect(band).toHaveAttribute('data-slot', 'picking-band')
    await expect(band).toHaveTextContent('3 件')
    await expect(pressesOn(band)).toEqual([
      'すべて選択',
      '移動',
      '再生成',
      '削除',
    ])
    await expect(
      within(band).getByRole('button', { name: '移動' }),
    ).toBeEnabled()
    await expect(
      within(band).getByRole('button', { name: '移動' }),
    ).toHaveAttribute('data-variant', 'process')
    await expect(recordingMarksOn(canvasElement)).toBeGreaterThan(0)
    await expect(recordingMarksUnderATick(canvasElement)).toBe(0)

    const box = band.getBoundingClientRect()

    await expect(box.left).toBeGreaterThanOrEqual(0)
    await expect(box.right).toBeLessThanOrEqual(
      document.documentElement.clientWidth + 0.5,
    )

    for (const press of within(band).getAllByRole('button')) {
      const at = press.getBoundingClientRect()

      await expect(at.left).toBeGreaterThanOrEqual(box.left)
      await expect(at.right).toBeLessThanOrEqual(box.right)
    }
  },
}

export const 電話_選んだ録画を移動する対話: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_BOTH)
    const box = dialog.getBoundingClientRect()

    await expect(box.left).toBeGreaterThanOrEqual(0)
    await expect(box.right).toBeLessThanOrEqual(window.innerWidth)
    await expect(saidByTheDialog(dialog)).toEqual([
      '選んだ録画 3 件（11 GB）を移動します。',
      '番組の録画中は待ち、終わってから移動します。',
    ])
    await expect(stayingIn(dialog)).toBe(
      '1 件は、もう hdd にあります。移動するのは 2 件（6.7 GB）です。',
    )
  },
}

export const 電話_幅360pxでは操作が件数の下に折り返す: Story = {
  name: '電話_幅360pxでは操作が件数の下に折り返す',
  parameters: { screen: NARROW_PHONE },
  play: async ({ canvasElement }) => {
    const band = await choose(canvasElement, ON_PRIMARY)
    const box = band.getBoundingClientRect()
    const presses = within(band).getAllByRole('button')

    await expect(presses).toHaveLength(4)
    await expect(box.right).toBeLessThanOrEqual(
      document.documentElement.clientWidth + 0.5,
    )

    for (const press of presses) {
      const at = press.getBoundingClientRect()

      await expect(at.left).toBeGreaterThanOrEqual(box.left)
      await expect(at.right).toBeLessThanOrEqual(box.right)
      await expect(at.top).toBeGreaterThanOrEqual(box.top)
      await expect(at.bottom).toBeLessThanOrEqual(box.bottom)
    }

    await expect(
      new Set(presses.map((one) => one.getBoundingClientRect().top)).size,
    ).toBe(1)
    await expect(presses[0].getBoundingClientRect().top).toBeGreaterThan(
      band.firstElementChild!.getBoundingClientRect().top,
    )

    const folded = []

    for (const one of all) {
      const disk = phoneRowOf(canvasElement, one).querySelector<HTMLElement>(
        '[data-slot="recording-disk"]',
      )!
      const dot = disk.previousElementSibling!.getBoundingClientRect()
      const line = disk
        .closest('[data-slot="recording-facts"]')!
        .getBoundingClientRect()
      const start =
        disk.parentElement!.previousElementSibling!.getBoundingClientRect()

      await expect(disk.getBoundingClientRect().right).toBeLessThanOrEqual(
        line.right + 0.5,
      )

      if (disk.getBoundingClientRect().top >= start.bottom) {
        folded.push(one.id)
        await expect(dot.right).toBeLessThanOrEqual(line.left + 0.5)
        await expect(
          Math.abs(disk.getBoundingClientRect().left - line.left),
        ).toBeLessThanOrEqual(1)
      }
    }

    await expect(folded.length).toBeGreaterThan(0)

    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  },
}
