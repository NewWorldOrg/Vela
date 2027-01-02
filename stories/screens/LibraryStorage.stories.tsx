import { useEffect, useState, type ComponentProps } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import { getRouter } from '@storybook/nextjs/navigation.mock'

import type { Recording, RecordingDiscarded } from '@/repository/recordings'
import type {
  MovePlanned,
  MoveStarted,
  RecordingDisk,
} from '@/repository/storage'
import {
  MOVE_RUNNING,
  ONE_DISK,
  THREE_DISKS,
} from '@/repository/storage.fixtures'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import { diskSaid } from '@/lib/storage'
import { inProgressFirst } from '@/lib/recordings'
import { formatClock } from '@/lib/format'
import { LibraryView } from '@/components/library/library-view'
import { moveAction, usePickedMove } from '@/components/library/picked-move'
import { PickingBar } from '@/components/library/picking-bar'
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

const HDD = 'hdd-00000001'

function diskOf(one: Recording): string {
  return diskSaid(one.disk, THREE_DISKS.disks)
}

function recorded(id: string): Recording {
  const found = all.find((one) => one.id === id)

  if (!found) {
    throw new Error(`no recording ${id} among the fixtures`)
  }

  return found
}

const ON_PRIMARY = [recorded('1274'), recorded('1270'), recorded('1266')]

const ON_BOTH = [recorded('1274'), recorded('1270'), recorded('1247')]

const moved = fn<(ids: string[], to: string) => Promise<MoveStarted>>(
  async (ids) => ({ state: 'ok', recordings: ids.length, alreadyThere: 0 }),
)

const GB = 1024 ** 3

function planTo(
  hdd: { recordings: number; bytes: number },
  asked: number,
): MovePlanned {
  return {
    state: 'ok',
    plan: {
      asked,
      targets: [
        {
          name: HDD,
          label: 'hdd',
          freeBytes: 797 * GB,
          shortBytes: 0,
          ...hdd,
        },
      ],
    },
  }
}

const planned = fn<(ids: string[]) => Promise<MovePlanned>>(async (ids) => {
  const going = ids.map(recorded).filter((one) => one.disk !== HDD)

  return planTo(
    {
      recordings: going.length,
      bytes: going.reduce((sum, one) => sum + (one.sizeBytes ?? 0), 0),
    },
    ids.length,
  )
})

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
    onDelete: async (): Promise<RecordingDiscarded> => ({
      state: 'ok',
      filesRemoved: 1,
    }),
    onDeleteAll: async (ids: string[]) =>
      ({ state: 'ok', done: ids.length }) as const,
    onRemakeThumbnails: async (ids: string[]) =>
      ({
        state: 'ok',
        items: ids.map((id) => ({ id, outcome: 'queued' })),
      }) as const,
    disks: THREE_DISKS.disks,
    moves: { onPlan: planned, onMove: moved },
  },
  decorators: [inTheApp],
} satisfies Meta<typeof LibraryView>

export default meta
type Story = StoryObj<typeof meta>

const disksRead = fn<(disks: readonly RecordingDisk[] | undefined) => void>()

function Changing(args: ComponentProps<typeof LibraryView>) {
  const [disks, setDisks] = useState(args.disks)

  useEffect(() => {
    disksRead.mockImplementation(setDisks)
  }, [])

  return <LibraryView {...args} disks={disks} moves={disks && args.moves} />
}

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

      await expect(plain(cell.textContent)).toBe(diskOf(one))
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
    ).toEqual(['すべて', 'primary', 'hdd'])
    await userEvent.click(within(list).getByRole('option', { name: 'hdd' }))
    await waitFor(() =>
      expect(getRouter().replace).toHaveBeenCalledWith(
        expect.stringContaining(`disk=${HDD}`),
        { scroll: false },
      ),
    )
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
}

const NOT_MOVED = all
  .filter((one) => one.disk === 'primary' && one.outcome !== 'recording')
  .slice(0, 2)
  .map((one): Recording => ({
    ...one,
    move: { from: one.disk, to: HDD, state: 'failed' },
  }))

const LEFT_ON_PRIMARY = '移動できなかった録画:primary'

const LEFT_ON_PRIMARY_SAID = 'primary から移動できなかった録画'

const NARROWED_TO_WHAT_WAS_LEFT: Story['args'] = {
  result: { ...resultOf(NOT_MOVED), filter: { state: LEFT_ON_PRIMARY } },
  filter: { state: LEFT_ON_PRIMARY },
}

function theState(canvasElement: HTMLElement): HTMLElement {
  return drawnOf(
    within(canvasElement).getAllByRole('combobox', { name: '状態' }),
  )!
}

function chipsIn(place: HTMLElement): string[] {
  return [...place.querySelectorAll<HTMLElement>('[data-slot="attention"]')]
    .filter(drawn)
    .map((one) => plain(one.textContent ?? ''))
}

export const 移動できなかった録画で絞ったところ: Story = {
  args: NARROWED_TO_WHAT_WAS_LEFT,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await expect(plain(theState(canvasElement).textContent ?? '')).toBe(
      `状態${LEFT_ON_PRIMARY_SAID}`,
    )
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )

    for (const one of NOT_MOVED) {
      await expect(chipsIn(placeOf(canvasElement, one)).join()).toContain(
        '移動失敗',
      )
    }

    getRouter().replace.mockClear()
    await userEvent.click(
      drawnOf(canvas.getAllByRole('button', { name: '条件を解除' }))!,
    )
    await waitFor(() =>
      expect(getRouter().replace).toHaveBeenCalledWith('/library', {
        scroll: false,
      }),
    )
  },
}

export const 移動できなかった録画の絞り込みは状態から外せる: Story = {
  args: NARROWED_TO_WHAT_WAS_LEFT,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    getRouter().replace.mockClear()
    await userEvent.click(theState(canvasElement))

    const list = await screen.findByRole('listbox')
    const options = within(list).getAllByRole('option')

    await expect(plain(options[options.length - 1].textContent ?? '')).toBe(
      LEFT_ON_PRIMARY_SAID,
    )
    await userEvent.click(within(list).getByRole('option', { name: 'すべて' }))
    await waitFor(() =>
      expect(getRouter().replace).toHaveBeenCalledWith('/library', {
        scroll: false,
      }),
    )
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
}

const ON_A_DISK_NOT_LISTED = all
  .slice(0, 2)
  .map((one) => ({ ...one, disk: 'shelf-00000009' }))

export const 一覧に無いディスクの録画も名前で絞れる: Story = {
  args: { result: resultOf([...ON_A_DISK_NOT_LISTED, ...all.slice(2)]) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(
      plain(
        placeOf(canvasElement, all[0]).querySelector(
          '[data-slot="recording-disk"]',
        )?.textContent ?? '',
      ),
    ).toBe('shelf')
    await userEvent.click(narrowing(canvasElement)!)

    const list = await screen.findByRole('listbox')

    await expect(
      within(list)
        .getAllByRole('option')
        .map((one) => plain(one.textContent)),
    ).toEqual(['すべて', 'primary', 'hdd', 'shelf'])
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
}

export const ディスクを読めなくても絞り込みは見えて外せる: Story = {
  args: {
    disks: undefined,
    moves: undefined,
    result: resultOf(all.filter((one) => one.disk === HDD)),
    filter: { disk: HDD },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(plain(narrowing(canvasElement)?.textContent ?? '')).toBe(
      '保存先hdd',
    )
    getRouter().replace.mockClear()
    await userEvent.click(narrowing(canvasElement)!)
    await userEvent.click(await screen.findByRole('option', { name: 'すべて' }))
    await waitFor(() =>
      expect(getRouter().replace).toHaveBeenCalledWith('/library', {
        scroll: false,
      }),
    )
  },
}

const ONLY_ON_HDD = all.filter((one) => one.disk === HDD)

export const 保存先で絞ったところ: Story = {
  args: {
    result: resultOf(ONLY_ON_HDD),
    filter: { disk: HDD },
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
      expect(moved).toHaveBeenCalledWith(['1274', '1270', '1266'], HDD),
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
      expect(moved).toHaveBeenCalledWith(['1274', '1270'], HDD),
    )
    await expect(
      await screen.findByText(saying('2 件を hdd へ移動します。')),
    ).toBeVisible()
    await stopsChoosing(canvasElement)
  },
}

export const 移動を始められなかった: Story = {
  args: {
    moves: {
      onPlan: planned,
      onMove: async () => ({ state: 'unauthenticated' }) as const,
    },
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

async function pressMove(
  canvasElement: HTMLElement,
  chosen: Recording[],
): Promise<HTMLElement> {
  const bar = await choose(canvasElement, chosen)
  const press = within(bar).getByRole('button', { name: '移動' })

  await userEvent.click(press)

  return press
}

export const 移動先を調べているあいだ: Story = {
  args: {
    moves: {
      onPlan: () => new Promise<MovePlanned>(() => {}),
      onMove: moved,
    },
  },
  play: async ({ canvasElement }) => {
    const press = await pressMove(canvasElement, ON_PRIMARY)

    await waitFor(() => expect(press).toHaveAttribute('aria-disabled', 'true'))
    await expect(press).toBeEnabled()
    await expect(press).toHaveFocus()
    await expect(
      press.querySelector('[data-slot="spinner"]'),
    ).toBeInTheDocument()
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

const answering = fn<() => void>()

export const 調べているあいだに選び直しても聞いた録画を移動する: Story = {
  args: {
    moves: {
      onPlan: async (ids: string[]) => {
        await new Promise<void>((answered) => {
          answering.mockImplementation(answered)
        })

        return planned(ids)
      },
      onMove: moved,
    },
  },
  play: async ({ canvasElement }) => {
    moved.mockClear()
    await pressMove(canvasElement, ON_PRIMARY)
    await userEvent.click(pickOf(canvasElement, recorded('1247')))
    await expect(pickingRow(canvasElement)).toHaveTextContent('4 件を選択')
    answering()

    const dialog = await screen.findByRole('dialog', { name: '録画を移動' })

    await expect(dialog).toHaveTextContent('選んだ録画 3 件')
    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith(['1274', '1270', '1266'], HDD),
    )
  },
}

export const 移動先を調べられなかった: Story = {
  args: {
    moves: {
      onPlan: async () =>
        ({
          state: 'rejected',
          message: 'driver に接続できないため、移動できませんでした。',
        }) as const,
      onMove: moved,
    },
  },
  play: async ({ canvasElement }) => {
    await pressMove(canvasElement, ON_PRIMARY)
    await expect(
      await screen.findByText(
        saying('driver に接続できないため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(screen.queryByRole('dialog')).toBeNull()
    await expect(pickingRow(canvasElement)).toHaveTextContent('3 件を選択')
  },
}

export const もう移動中の録画だけを選んだ: Story = {
  args: {
    moves: {
      onPlan: async (ids: string[]) =>
        planTo({ recordings: 0, bytes: 0 }, ids.length),
      onMove: moved,
    },
  },
  play: async ({ canvasElement }) => {
    await pressMove(canvasElement, ON_PRIMARY)
    await expect(
      await screen.findByText(
        saying('もう移動待ちか移動中のため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

export const もう移動中の録画が混ざる対話: Story = {
  args: {
    moves: {
      onPlan: async (ids: string[]) =>
        planTo({ recordings: 1, bytes: 3.4 * GB }, ids.length),
      onMove: moved,
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_BOTH)

    await expect(stayingIn(dialog)).toBe(
      '1 件は、もう hdd にあります。1 件は、もう移動待ちか移動中です。移動するのは 1 件（3.4 GB）です。',
    )
  },
}

export const 移動を頼んでも1件も始まらなければ対話で言う: Story = {
  args: {
    moves: {
      onPlan: planned,
      onMove: async () =>
        ({ state: 'ok', recordings: 0, alreadyThere: 1 }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_PRIMARY)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await expect(
      await within(dialog).findByText(
        saying('もう移動先にあるか移動中のため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(dialog).toBeVisible()
    await expect(
      screen.queryByText(saying('0 件を hdd へ移動します。')),
    ).toBeNull()
  },
}

export const 対話を開いたあとにディスクを読めなくなっても対話は残る: Story = {
  render: (args) => <Changing {...args} />,
  play: async ({ canvasElement }) => {
    moved.mockClear()

    const dialog = await askToMove(canvasElement, ON_PRIMARY)

    disksRead(undefined)
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="recording-disk"]'),
      ).toBeNull(),
    )
    await expect(dialog).toBeVisible()
    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith(['1274', '1270', '1266'], HDD),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    disksRead(THREE_DISKS.disks)
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="recording-disk"]'),
      ).not.toBeNull(),
    )
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

export const 移動を頼めた件数はサーバーの答えで言う: Story = {
  args: {
    moves: {
      onPlan: planned,
      onMove: async () =>
        ({ state: 'ok', recordings: 2, alreadyThere: 0 }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement, ON_PRIMARY)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await expect(
      await screen.findByText(saying('2 件を hdd へ移動します。')),
    ).toBeVisible()
  },
}

const MORE_THAN_AT_ONCE = Array.from({ length: 1001 }, (_, at) => ({
  ...recorded('1270'),
  id: `9${String(at).padStart(4, '0')}`,
}))

function ChosenAtOnce({ chosen }: { chosen: Recording[] }) {
  const move = usePickedMove(
    chosen,
    THREE_DISKS.disks,
    { onPlan: planned, onMove: moved },
    () => {},
  )

  return (
    <PickingBar
      shown
      subject="録画"
      count={chosen.length}
      everyPicked
      onEvery={() => {}}
      onClose={() => {}}
      actions={[moveAction(move)]}
    />
  )
}

export const 千件を超えて選ぶと移動を頼まない: Story = {
  render: () => <ChosenAtOnce chosen={MORE_THAN_AT_ONCE} />,
  play: async ({ canvasElement }) => {
    planned.mockClear()
    await afterTheArrival(canvasElement)

    const bar = within(pickingRow(canvasElement))

    await expect(pickingRow(canvasElement)).toHaveTextContent('1001 件を選択')
    await userEvent.click(bar.getByRole('button', { name: '移動' }))
    await expect(
      await screen.findByText(
        saying('一度に移動できるのは 1,000 件までです。'),
      ),
    ).toBeVisible()
    await expect(planned).not.toHaveBeenCalled()
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

export const ディスクを読めなければ移動を出さない: Story = {
  args: { disks: undefined, moves: undefined },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(headsOf(theTable(canvasElement))).not.toContain('保存先')

    const bar = await choose(canvasElement, ON_PRIMARY)

    await expect(within(bar).queryByRole('button', { name: '移動' })).toBeNull()
  },
}

async function theMoveSaysWhyNot(bar: HTMLElement, why: string) {
  const press = within(bar).getByRole('button', { name: '移動' })

  await expect(press).toBeEnabled()
  await expect(press).toHaveAttribute('aria-disabled', 'true')
  await expect(press).toHaveAttribute('title', why)
  planned.mockClear()
  await userEvent.click(press)
  await expect(await screen.findByText(saying(why))).toBeVisible()
  await expect(planned).not.toHaveBeenCalled()
}

export const 録画中を選ぶと移動は押せない: Story = {
  play: async ({ canvasElement }) => {
    const bar = await choose(canvasElement, [
      recorded('1274'),
      recorded('1291'),
    ])

    await theMoveSaysWhyNot(
      bar,
      '録画中のものを選んでいるため、移動できません。',
    )
    await expect(
      within(bar).getByRole('button', { name: '削除' }),
    ).toBeDisabled()
  },
}

export const 移動先のない録画を選ぶと移動は押せない: Story = {
  play: async ({ canvasElement }) => {
    const bar = await choose(canvasElement, [recorded('1247')])

    await theMoveSaysWhyNot(
      bar,
      'ほかに移動できるディスクがないため、移動できません。',
    )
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
        `${one.channel} · ${formatClock(new Date(one.startedAt).getTime())} · ${diskOf(one)}`,
      )
    }
  },
}

export const ディスクが1つなら格子にも保存先を出さない: Story = {
  args: { disks: ONE_DISK.disks, view: { by: 'date', as: 'grid' } },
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
  args: { disks: ONE_DISK.disks },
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
        `${one.channel} · ${formatClock(new Date(one.startedAt).getTime())} · ${diskOf(one)}`,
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

export const 電話_移動できなかった録画で絞ったところ: Story = {
  args: NARROWED_TO_WHAT_WAS_LEFT,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await expect(
      chipsIn(phoneRowOf(canvasElement, NOT_MOVED[0])).join(),
    ).toContain('移動失敗')
    await userEvent.click(canvas.getByRole('button', { name: /絞り込み/ }))
    await expect(plain(theState(canvasElement).textContent ?? '')).toBe(
      LEFT_ON_PRIMARY_SAID,
    )
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    )
  },
}

export const 電話_移動中の録画は確かめてから削除する: Story = {
  args: {
    result: resultOf(
      all.map((one) =>
        one.id === '1274'
          ? { ...one, move: { from: one.disk, to: HDD, state: 'moving' } }
          : one,
      ),
    ),
    disks: MOVE_RUNNING.disks,
    onDelete: async () => ({
      state: 'rejected',
      message:
        'この録画は別のディスクへ移動中のため、削除できませんでした。録画の画面の「中止」を押すか、移動が終わってから削除してください。',
    }),
  },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = within(phoneRowOf(canvasElement, recorded('1274')))

    await userEvent.click(row.getByRole('button', { name: 'この録画の操作' }))
    await userEvent.click(row.getByRole('button', { name: '削除' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await expect(screen.queryByText(saying('録画を削除しました'))).toBeNull()
    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await expect(
      await dialog.findByText(
        /この録画は別のディスクへ移動中のため、削除できませんでした。/,
      ),
    ).toBeVisible()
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

export const 電話_移動できない理由を言う: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveSaysWhyNot(
      await choose(canvasElement, [recorded('1247')]),
      'ほかに移動できるディスクがないため、移動できません。',
    )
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
