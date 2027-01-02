import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  DISKS_THAT_CANNOT_BE_USED,
  DISK_AWAY_LEFT_THE_LIST,
  DISK_FULL,
  DISK_NOT_FOUND,
  DISK_NOT_WRITABLE,
  FIXED_ON_HDD,
  MOVE_ABOUT_TO_WAIT,
  MOVE_FROM_A_DISK_AWAY,
  MOVE_LEFT_SOME,
  MOVE_LEFT_SOME_ON_A_DISK_AWAY,
  MOVE_RUNNING,
  MOVE_STOPPING,
  MOVE_WAITING,
  MOVE_WAITING_FOR_ANOTHER,
  MOVE_WAITING_FOR_A_CHECK,
  MOVE_WAITING_FOR_A_DISK,
  MOVE_WAITING_FOR_USE,
  MOVE_WITHOUT_ITS_DESTINATION,
  NOWHERE_TO_RECORD,
  NO_DISK,
  OLD_DRIVER,
  ONE_DISK,
  PLAN_TOO_LARGE,
  PLAN_TO_HDD,
  PLAN_WITH_A_SHORTAGE,
  THREE_DISKS,
  TOO_LITTLE_ROOM,
  TWO_TARGETS,
} from '@/repository/storage.fixtures'
import type {
  DiskAsked,
  MovePlan,
  MovePlanned,
  MoveStarted,
  Placement,
  RecordingStorage,
  StorageRead,
  StorageWrite,
} from '@/repository/storage'
import {
  StorageView,
  StorageWaiting,
  type StorageActions,
} from '@/components/storage/storage-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheSettings } from '@/stories/frames'
import { groundOf } from '@/stories/ground-of'
import { called, linesOf, linesTaken, plain, saying } from '@/stories/saying'

const DONE: StorageWrite = { state: 'ok' }

const NAME_OF_HDD = 'hdd-00000001'

function answered(storage: RecordingStorage): StorageRead {
  return { state: 'ok', storage }
}

function planned(plan: MovePlan): MovePlanned {
  return { state: 'ok', plan }
}

const place = fn<(placement: Placement) => Promise<StorageWrite>>(
  async () => DONE,
)

const turned = fn<(disk: DiskAsked, used: boolean) => Promise<StorageWrite>>(
  async () => DONE,
)

const plan = fn<(from: string) => Promise<MovePlanned>>(async () =>
  planned(PLAN_TO_HDD),
)

const STARTED: MoveStarted = { state: 'ok', recordings: 20, alreadyThere: 0 }

const move = fn<(from: string, to: string) => Promise<MoveStarted>>(
  async () => STARTED,
)

const callOff = fn<(from: string) => Promise<StorageWrite>>(async () => DONE)

const closeNotMoved = fn<(from: string) => Promise<StorageWrite>>(
  async () => DONE,
)

const ACTIONS: StorageActions = {
  onPlace: (placement: Placement) => place(placement),
  onUse: (disk: DiskAsked, used: boolean) => turned(disk, used),
  onPlan: (from: string) => plan(from),
  onMove: (from: string, to: string) => move(from, to),
  onCallOffMove: (from: string) => callOff(from),
  onCloseNotMoved: (from: string) => closeNotMoved(from),
}

const PHONE = { width: 390, height: 844 }

const meta = {
  title: 'Screens/設定/機器/保存先',
  component: StorageView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/storage' },
    },
    layout: 'fullscreen',
  },
  args: { read: answered(THREE_DISKS), actions: ACTIONS },
  decorators: [inTheSettings],
} satisfies Meta<typeof StorageView>

export default meta
type Story = StoryObj<typeof meta>

const shown = fn<(storage: RecordingStorage) => void>()

function Changing({
  first,
  actions,
}: {
  first: RecordingStorage
  actions: StorageActions
}) {
  const [storage, setStorage] = useState(first)

  useEffect(() => {
    shown.mockImplementation(setStorage)
  }, [])

  return <StorageView read={answered(storage)} actions={actions} />
}

const HEADINGS = ['新しい録画の保存先', 'ディスク']

const AUTO = '自動（空きがいちばん多いディスク）'

const USED = '録画に使う'

function slotted(root: ParentNode, slot: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`)

  if (!found) {
    throw new Error(`nothing is drawn as ${slot}`)
  }

  return found
}

function saidIn(root: ParentNode, slot: string): string | undefined {
  const found = root.querySelector(`[data-slot="${slot}"]`)

  return found ? plain(found.textContent) : undefined
}

function disksOn(canvasElement: HTMLElement): HTMLElement[] {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>('[data-slot="disk-line"]'),
  ]
}

function diskSays(line: HTMLElement): (string | undefined)[] {
  return [
    plain(line.querySelector('[data-as-written]')?.textContent ?? ''),
    saidIn(line, 'disk-room'),
    saidIn(line, 'disk-recordings'),
    saidIn(line, 'badge'),
  ]
}

async function theScreenStandsWithinItsWidth(
  canvasElement: HTMLElement,
): Promise<void> {
  const page = canvasElement.ownerDocument.documentElement

  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)

  for (const group of canvasElement.querySelectorAll(
    '[data-slot="settings-group"]',
  )) {
    const box = group.getBoundingClientRect()

    for (const part of group.querySelectorAll(
      'p, label, button, [data-slot="badge"], [data-slot="progress-bar"]',
    )) {
      const at = part.getBoundingClientRect()

      await expect(at.left).toBeGreaterThanOrEqual(box.left)
      await expect(at.right).toBeLessThanOrEqual(box.right)
    }
  }
}

async function theDisksAre(
  canvasElement: HTMLElement,
  disks: (string | undefined)[][],
): Promise<void> {
  await afterTheArrival(canvasElement)

  const canvas = within(canvasElement)

  for (const name of HEADINGS) {
    await expect(canvas.getByRole('heading', { level: 2, name })).toBeVisible()
  }

  await expect(
    getComputedStyle(slotted(canvasElement, 'recording-disks')).backgroundColor,
  ).toBe(groundOf(canvasElement, 'bg-surface'))
  await expect(disksOn(canvasElement).map(diskSays)).toEqual(disks)
  await theScreenStandsWithinItsWidth(canvasElement)
}

function switchesOn(canvasElement: HTMLElement): [string, boolean][] {
  return within(canvasElement)
    .getAllByRole('switch')
    .map((one) => [
      plain(
        (one.getAttribute('aria-labelledby') ?? '')
          .split(' ')
          .map((id) => one.ownerDocument.getElementById(id)?.textContent ?? '')
          .join(' '),
      ),
      one.getAttribute('aria-checked') === 'true',
    ])
}

function theSwitchOf(canvasElement: HTMLElement, disk: string): HTMLElement {
  return within(canvasElement).getByRole('switch', {
    name: called(`${disk} ${USED}`),
  })
}

function thePlacement(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('combobox', { name: '保存先' })
}

async function newRecordingsGoTo(
  canvasElement: HTMLElement,
  chosen: string,
  next: string,
): Promise<void> {
  await expect(plain(thePlacement(canvasElement).textContent)).toBe(chosen)
  await expect(saidIn(canvasElement, 'next-recording')).toBe(next)
}

async function choicesOf(canvasElement: HTMLElement): Promise<string[]> {
  await userEvent.click(thePlacement(canvasElement))

  const listbox = await screen.findByRole('listbox')

  await afterTheArrival(canvasElement)

  return within(listbox)
    .getAllByRole('option')
    .map((one) => plain(one.textContent))
}

async function closeTheList(): Promise<void> {
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
}

function movesOffered(canvasElement: HTMLElement): string[] {
  return disksOn(canvasElement)
    .filter((line) =>
      within(line).queryByRole('button', { name: '録画を移動' }),
    )
    .map((line) => diskSays(line)[0] ?? '')
}

function fullnessOf(line: HTMLElement): number | undefined {
  const meter = within(line).queryByRole('meter')

  return meter ? Number(meter.getAttribute('aria-valuenow')) : undefined
}

const THREE = [
  ['primary', '空き 31 GB / 1.0 TB', '録画 20 件・82 GB', '使わない'],
  ['hdd', '空き 797 GB / 3.7 TB', '録画 22 件・96 GB', '録画可'],
  ['ssd', '空き 178 GB / 466 GB', '録画 0 件', '使わない'],
]

export const ディスクが3つで自動: Story = {
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, THREE)
    await newRecordingsGoTo(canvasElement, AUTO, '次の録画は hdd に録ります')
    await expect(switchesOn(canvasElement)).toEqual([
      [`primary ${USED}`, false],
      [`hdd ${USED}`, true],
      [`ssd ${USED}`, false],
    ])
    await expect(movesOffered(canvasElement)).toEqual(['primary'])
    await expect(
      within(disksOn(canvasElement)[0]).getByRole('button', {
        name: '録画を移動',
      }),
    ).toHaveAttribute('data-variant', 'process')
    await expect(disksOn(canvasElement).map(fullnessOf)).toEqual([97, 79, 62])
    await expect(
      within(disksOn(canvasElement)[1]).getByRole('meter'),
    ).toHaveAttribute('aria-valuetext', '空き 797 GB / 3.7 TB')
  },
}

export const ディスクが1つ: Story = {
  args: { read: answered(ONE_DISK) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, [
      ['primary', '空き 31 GB / 1.0 TB', '録画 20 件・82 GB', '録画可'],
    ])
    await newRecordingsGoTo(
      canvasElement,
      AUTO,
      '次の録画は primary に録ります',
    )
    await expect(switchesOn(canvasElement)).toEqual([[`primary ${USED}`, true]])
    await expect(movesOffered(canvasElement)).toEqual([])
    await expect(await choicesOf(canvasElement)).toEqual([
      AUTO,
      'primary に固定',
    ])
    await closeTheList()
  },
}

export const hddに固定: Story = {
  args: { read: answered(FIXED_ON_HDD) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, THREE)
    await newRecordingsGoTo(
      canvasElement,
      'hdd に固定',
      '次の録画は hdd に録ります',
    )
  },
}

export const 録画できるディスクが無い: Story = {
  args: { read: answered(NOWHERE_TO_RECORD) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const next = slotted(canvasElement, 'next-recording')

    await expect(plain(next.textContent)).toBe('録画できるディスクがありません')
    await expect(next.querySelector('.text-rec-text')).not.toBeNull()
  },
}

export const 選べるのは使うディスクだけ: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(await choicesOf(canvasElement)).toEqual([AUTO, 'hdd に固定'])
    await closeTheList()
  },
}

export const 固定を選ぶ: Story = {
  play: async ({ canvasElement }) => {
    place.mockClear()
    await afterTheArrival(canvasElement)
    await choicesOf(canvasElement)
    await userEvent.click(screen.getByRole('option', { name: 'hdd に固定' }))
    await waitFor(() =>
      expect(place).toHaveBeenCalledWith({
        mode: 'fixed',
        disk: NAME_OF_HDD,
      }),
    )
    await expect(place).toHaveBeenCalledTimes(1)
  },
}

export const 保存先を選べなかった: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onPlace: async () => ({ state: 'unauthenticated' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await choicesOf(canvasElement)
    await userEvent.click(screen.getByRole('option', { name: 'hdd に固定' }))
    await expect(
      await within(canvasElement).findByText(
        saying('サインインが切れているため、変更できませんでした。'),
      ),
    ).toBeVisible()
    await waitFor(() =>
      expect(plain(thePlacement(canvasElement).textContent)).toBe(AUTO),
    )
  },
}

const HDD_ASKED: DiskAsked = { name: NAME_OF_HDD, folder: 'hdd' }

export const ディスクを録画に使う: Story = {
  play: async ({ canvasElement }) => {
    turned.mockClear()
    await afterTheArrival(canvasElement)

    const ssd = theSwitchOf(canvasElement, 'ssd')

    await expect(ssd).not.toBeChecked()
    await userEvent.click(ssd)
    await waitFor(() =>
      expect(turned).toHaveBeenCalledWith(
        { name: undefined, folder: 'ssd' },
        true,
      ),
    )
    await expect(turned).toHaveBeenCalledTimes(1)
  },
}

export const 名前を押しても切り替わる: Story = {
  play: async ({ canvasElement }) => {
    turned.mockClear()
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(disksOn(canvasElement)[1]).getByText(saying(USED)),
    )
    await waitFor(() => expect(turned).toHaveBeenCalledWith(HDD_ASKED, false))
  },
}

const heldUse = fn<(disk: DiskAsked, used: boolean) => Promise<StorageWrite>>()

const NO_DISK_LEFT =
  '録画に使うディスクが 1 つも残らないため、切り替えられませんでした。'

export const 切り替えを待つあいだ: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onUse: (disk: DiskAsked, used: boolean) => heldUse(disk, used),
    },
  },
  play: async ({ canvasElement }) => {
    const { promise, resolve } = Promise.withResolvers<StorageWrite>()

    heldUse.mockReset()
    heldUse.mockReturnValue(promise)
    await afterTheArrival(canvasElement)

    const hdd = theSwitchOf(canvasElement, 'hdd')

    await userEvent.click(hdd)
    await waitFor(() => expect(hdd).not.toBeChecked())
    await expect(hdd).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(hdd)
    await expect(heldUse).toHaveBeenCalledTimes(1)
    await expect(heldUse).toHaveBeenCalledWith(HDD_ASKED, false)

    resolve({ state: 'rejected', message: NO_DISK_LEFT })

    await waitFor(() => expect(hdd).toBeChecked())

    const refused = await within(disksOn(canvasElement)[1]).findByRole('status')

    await expect(plain(refused.textContent)).toBe(NO_DISK_LEFT)
    await expect(
      within(disksOn(canvasElement)[2]).queryByRole('status'),
    ).toBeNull()
    await expect(
      linesTaken(refused.querySelector('[data-slot="sentences"]')),
    ).toEqual([1])
    await theScreenStandsWithinItsWidth(canvasElement)
  },
}

const MOVING = [
  ['primary', '空き 43 GB / 1.0 TB', '録画 17 件・70 GB', '使わない'],
  ['hdd', '空き 785 GB / 3.7 TB', '録画 25 件・108 GB', '録画可'],
  ['ssd', '空き 178 GB / 466 GB', '録画 0 件', '使わない'],
]

function theMove(canvasElement: HTMLElement): HTMLElement {
  return slotted(disksOn(canvasElement)[0], 'disk-move')
}

async function theMoveSays(
  canvasElement: HTMLElement,
  said: string,
  working: boolean,
  disks = MOVING,
): Promise<void> {
  await theDisksAre(canvasElement, disks)

  const line = theMove(canvasElement)
  const status = within(line).getByRole('status')

  await expect(plain(status.textContent)).toBe(said)
  await expect(status.querySelector('[data-slot="spinner"]') !== null).toBe(
    working,
  )
  await expect(within(line).getByRole('button', { name: '中止' })).toBeVisible()
  await expect(
    within(line).getByRole('button', { name: '中止' }),
  ).toHaveAttribute('data-variant', 'danger')
  await expect(movesOffered(canvasElement)).toEqual([])
  await expect(
    canvasElement.querySelectorAll('[data-slot="disk-move"]'),
  ).toHaveLength(1)
}

export const 移動中: Story = {
  args: { read: answered(MOVE_RUNNING) },
  play: async ({ canvasElement }) => {
    await theMoveSays(canvasElement, 'hdd へ移動中（20 件中 3 件が済み）', true)
  },
}

const MOVING_WHILE_RECORDING = [
  MOVING[0],
  [
    'hdd',
    '空き 785 GB / 3.7 TB',
    '録画 25 件（録画中 1 件）・108 GB',
    '録画可',
  ],
  MOVING[2],
]

export const 録画が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      '番組を録画中です。hdd への移動を待っています（20 件中 3 件が済み）',
      false,
      MOVING_WHILE_RECORDING,
    )

    const line = theMove(canvasElement)
    const said = within(line).getByRole('status').getBoundingClientRect()
    const stop = within(line)
      .getByRole('button', { name: '中止' })
      .getBoundingClientRect()

    await expect(stop.left).toBeGreaterThanOrEqual(said.right)
    await expect(stop.top).toBeLessThan(said.bottom)
  },
}

export const 移動を中止する: Story = {
  args: { read: answered(MOVE_RUNNING) },
  play: async ({ canvasElement }) => {
    callOff.mockClear()
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(theMove(canvasElement)).getByRole('button', { name: '中止' }),
    )
    await waitFor(() => expect(callOff).toHaveBeenCalledWith('primary'))
    await expect(callOff).toHaveBeenCalledTimes(1)
  },
}

export const まもなく録画が始まるのを待っている: Story = {
  args: { read: answered(MOVE_ABOUT_TO_WAIT) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      'まもなく番組の録画が始まります。hdd への移動を待っています（20 件中 3 件が済み）',
      false,
    )
  },
}

export const 移動先が未接続になった移動: Story = {
  args: { read: answered(MOVE_WITHOUT_ITS_DESTINATION) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const line = within(theMove(canvasElement))
    const said = line.getByRole('status')

    await expect(plain(said.textContent)).toBe(
      'hdd が未接続です。移動を待っています（20 件中 3 件が済み）',
    )
    await expect(said.querySelector('[data-slot="spinner"]')).toBeNull()
    await expect(line.getByRole('button', { name: '中止' })).toBeVisible()
  },
}

export const エンコードか解析が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING_FOR_USE) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      'エンコードか解析が終わっていません。hdd への移動を待っています（20 件中 3 件が済み）',
      false,
    )
  },
}

export const 整合性チェックが終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING_FOR_A_CHECK) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      '整合性チェック中です。hdd への移動を待っています（20 件中 3 件が済み）',
      false,
    )
  },
}

export const ほかのディスクの移動が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING_FOR_ANOTHER) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      'ほかのディスクの録画を移動中です。hdd への移動を待っています（20 件中 3 件が済み）',
      false,
    )
  },
}

export const ディスクを読み書きできるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING_FOR_A_DISK) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      'ディスクを読み書きできません。移動を待っています（20 件中 3 件が済み）',
      false,
    )
  },
}

export const 中止している移動: Story = {
  args: { read: answered(MOVE_STOPPING) },
  play: async ({ canvasElement }) => {
    await theMoveSays(canvasElement, '移動を中止しています', true)

    const stop = within(theMove(canvasElement)).getByRole('button', {
      name: '中止',
    })

    callOff.mockClear()
    await expect(stop).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(stop)
    await expect(callOff).not.toHaveBeenCalled()
  },
}

export const 中止を押すと中止していることを言う: Story = {
  render: () => <Changing first={MOVE_RUNNING} actions={ACTIONS} />,
  play: async ({ canvasElement }) => {
    callOff.mockClear()
    await afterTheArrival(canvasElement)

    const line = within(theMove(canvasElement))
    const stop = line.getByRole('button', { name: '中止' })

    await userEvent.click(stop)
    await waitFor(() => expect(callOff).toHaveBeenCalledWith('primary'))
    shown(MOVE_STOPPING)
    await waitFor(() =>
      expect(plain(line.getByRole('status').textContent)).toBe(
        '移動を中止しています',
      ),
    )
    await expect(stop).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(stop)
    await expect(callOff).toHaveBeenCalledTimes(1)
    await expect(stop).toHaveFocus()
    shown(MOVE_RUNNING)
    await waitFor(() => expect(stop).toHaveAttribute('aria-disabled', 'false'))
  },
}

export const 中止して移動が消えてもキーボードの位置は行に残る: Story = {
  render: () => <Changing first={MOVE_RUNNING} actions={ACTIONS} />,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(theMove(canvasElement)).getByRole('button', { name: '中止' }),
    )
    shown(THREE_DISKS)
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="disk-move"]')).toBeNull(),
    )
    await expect(disksOn(canvasElement)[0]).toContainElement(
      document.activeElement as HTMLElement,
    )
  },
}

export const 録画のあるディスクが見つからない: Story = {
  args: { read: answered(DISK_NOT_FOUND) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, [
      ['primary', '空き 31 GB / 1.0 TB', '録画 20 件・82 GB', '録画可'],
      ['hdd', undefined, '録画 22 件・96 GB', '未接続'],
      ['ssd', '空き 178 GB / 466 GB', '録画 0 件', '使わない'],
    ])
    await expect(fullnessOf(disksOn(canvasElement)[1])).toBeUndefined()
    await expect(movesOffered(canvasElement)).toEqual([])
    await expect(
      slotted(disksOn(canvasElement)[1], 'badge').dataset.variant,
    ).toBe('err')
  },
}

export const 書き込めないディスク: Story = {
  args: { read: answered(DISK_NOT_WRITABLE) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, [
      ['primary', '空き 31 GB / 1.0 TB', '録画 20 件・82 GB', '録画可'],
      ['hdd', '空き 797 GB / 3.7 TB', '録画 22 件・96 GB', '書込不可'],
      ['ssd', '空き 178 GB / 466 GB', '録画 0 件', '使わない'],
    ])
    await expect(movesOffered(canvasElement)).toEqual([])
    await expect(
      slotted(disksOn(canvasElement)[1], 'badge').dataset.variant,
    ).toBe('err')
    await expect(reasonsOn(canvasElement)).toEqual([
      undefined,
      ['読み取り専用か、書き込みに失敗しました', 'err'],
      undefined,
    ])
  },
}

function describedBy(control: HTMLElement): string {
  const id = control.getAttribute('aria-describedby') ?? ''

  return plain(control.ownerDocument.getElementById(id)?.textContent ?? '')
}

function reasonsOn(
  canvasElement: HTMLElement,
): ([string, string | undefined] | undefined)[] {
  return disksOn(canvasElement).map((line) => {
    const reason = line.querySelector<HTMLElement>('[data-slot="disk-reason"]')

    return reason ? [plain(reason.textContent), reason.dataset.tone] : undefined
  })
}

async function theReasonsAreSaid(canvasElement: HTMLElement): Promise<void> {
  await afterTheArrival(canvasElement)
  await expect(reasonsOn(canvasElement)).toEqual([
    undefined,
    [
      'Carina からこのフォルダが見えません。使えるほかのディスクに録ります。',
      'warn',
    ],
    ['FAT32 は 4 GB を超える録画を置けません', 'mute'],
    ['primary と同じディスクのため使えません', 'mute'],
  ])
  await theScreenStandsWithinItsWidth(canvasElement)
}

export const 使えない理由のあるディスク: Story = {
  args: { read: answered(DISKS_THAT_CANNOT_BE_USED) },
  play: async ({ canvasElement }) => {
    turned.mockClear()
    await theReasonsAreSaid(canvasElement)
    await expect(
      disksOn(canvasElement).map((line) => {
        const mark = slotted(line, 'badge')

        return [plain(mark.textContent ?? ''), mark.dataset.variant]
      }),
    ).toEqual([
      ['録画可', 'ok'],
      ['要確認', 'warn'],
      ['使わない', 'mute'],
      ['使わない', 'mute'],
    ])

    const usb = theSwitchOf(canvasElement, 'usb1')
    const hidden = theSwitchOf(canvasElement, 'hdd')

    await expect(usb).toHaveAttribute('aria-disabled', 'true')
    await expect(describedBy(usb)).toBe(
      'FAT32 は 4 GB を超える録画を置けません',
    )
    await userEvent.click(usb)
    await expect(turned).not.toHaveBeenCalled()
    await expect(movesOffered(canvasElement)).toEqual(['hdd'])
    await expect(hidden).toHaveAttribute('aria-disabled', 'false')
    await userEvent.click(hidden)
    await waitFor(() => expect(turned).toHaveBeenCalledWith(HDD_ASKED, false))
  },
}

export const 空きの無いディスクから移動できる: Story = {
  args: { read: answered(DISK_FULL) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, [
      ['primary', '空き 0 B / 1.0 TB', '録画 20 件・82 GB', '空きなし'],
      ['hdd', '空き 797 GB / 3.7 TB', '録画 22 件・96 GB', '録画可'],
    ])
    await expect(reasonsOn(canvasElement)).toEqual([
      ['空きがないため録画できません', 'err'],
      undefined,
    ])
    await expect(movesOffered(canvasElement)).toEqual(['primary'])
  },
}

function middleOf(one: HTMLElement): number {
  const { top, height } = one.getBoundingClientRect()

  return top + height / 2
}

async function theMoveLeftSome(canvasElement: HTMLElement): Promise<void> {
  await afterTheArrival(canvasElement)

  const line = theMove(canvasElement)
  const status = within(line).getByRole('status')

  await expect(plain(status.textContent)).toBe(
    '移動できなかった録画が 2 件あります',
  )
  await expect(line.dataset.tone).toBe('failed')
  await expect(status.querySelector('[data-slot="spinner"]')).toBeNull()
  await expect(
    within(line).getByRole('link', { name: '一覧を見る' }),
  ).toHaveAttribute(
    'href',
    `/library?state=${encodeURIComponent('移動できなかった録画:primary')}`,
  )

  const close = within(line).getByRole('button', { name: '閉じる' })

  await expect(within(line).getAllByRole('button')).toEqual([close])
  await expect(close).toHaveAttribute('aria-describedby', status.id)
  await expect(
    Math.abs(
      middleOf(close) -
        middleOf(within(line).getByRole('link', { name: '一覧を見る' })),
    ),
  ).toBeLessThanOrEqual(1)
  await expect(close).toHaveAttribute('data-variant', 'redo')
  await expect(plain(close.textContent)).toBe('閉じる')
  await expect(movesOffered(canvasElement)).toEqual(['primary'])
  await theScreenStandsWithinItsWidth(canvasElement)
}

export const 移動できなかった録画がある: Story = {
  args: { read: answered(MOVE_LEFT_SOME) },
  play: async ({ canvasElement }) => {
    await theMoveLeftSome(canvasElement)
  },
}

function closeOn(canvasElement: HTMLElement): HTMLElement {
  return within(theMove(canvasElement)).getByRole('button', { name: '閉じる' })
}

export const 移動できなかった録画の知らせを閉じる: Story = {
  render: () => <Changing first={MOVE_LEFT_SOME} actions={ACTIONS} />,
  play: async ({ canvasElement }) => {
    closeNotMoved.mockClear()
    await afterTheArrival(canvasElement)
    await userEvent.click(closeOn(canvasElement))
    await waitFor(() => expect(closeNotMoved).toHaveBeenCalledWith('primary'))
    await expect(closeNotMoved).toHaveBeenCalledTimes(1)
    shown(THREE_DISKS)
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-slot="disk-move"]')).toBeNull(),
    )
    await expect(disksOn(canvasElement)[0]).toContainElement(
      document.activeElement as HTMLElement,
    )
  },
}

const NOT_CLOSED = 'driver に接続できないため、閉じられませんでした。'

export const 移動できなかった録画の知らせを閉じられなかった: Story = {
  args: {
    read: answered(MOVE_LEFT_SOME),
    actions: {
      ...ACTIONS,
      onCloseNotMoved: async () => ({ state: 'rejected', message: NOT_CLOSED }),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(closeOn(canvasElement))
    await expect(
      await within(theMove(canvasElement)).findByText(saying(NOT_CLOSED)),
    ).toBeVisible()
    await expect(closeOn(canvasElement)).toHaveFocus()
    await expect(closeOn(canvasElement)).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  },
}

function theHeadingOfTheDisks(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('heading', { name: 'ディスク' })
}

async function theRowLeavesAndFocusGoesToTheHeading(
  canvasElement: HTMLElement,
  press: string,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const away = disksOn(canvasElement)[1]
  const button = within(slotted(away, 'disk-move')).getByRole('button', {
    name: press,
  })

  await expect(diskSays(away).at(-1)).toBe('未接続')
  button.focus()
  await userEvent.keyboard('{Enter}')
  await expect(button).toHaveFocus()
  shown(DISK_AWAY_LEFT_THE_LIST)
  await waitFor(() => expect(away).not.toBeInTheDocument())

  const heading = theHeadingOfTheDisks(canvasElement)
  const name = within(heading).getByText('ディスク')
  const { left, top, width, height } = name.getBoundingClientRect()

  await expect(heading).toHaveFocus()
  await expect(getComputedStyle(name).boxShadow).not.toBe('none')
  await expect(
    document.elementFromPoint(left + width / 2, top + height / 2),
  ).toBe(name)
  await userEvent.tab()
  await expect(
    within(canvasElement).getByRole('img', { name: 'ディスクの説明' }),
  ).toHaveFocus()
}

export const 中止してディスクが一覧から消えたらキーボードの位置は見出しに移る: Story =
  {
    render: () => <Changing first={MOVE_FROM_A_DISK_AWAY} actions={ACTIONS} />,
    play: async ({ canvasElement }) => {
      callOff.mockClear()
      await theRowLeavesAndFocusGoesToTheHeading(canvasElement, '中止')
      await expect(callOff).toHaveBeenCalledWith(NAME_OF_HDD)
    },
  }

export const 知らせを閉じてディスクが一覧から消えたらキーボードの位置は見出しに移る: Story =
  {
    render: () => (
      <Changing first={MOVE_LEFT_SOME_ON_A_DISK_AWAY} actions={ACTIONS} />
    ),
    play: async ({ canvasElement }) => {
      closeNotMoved.mockClear()
      await theRowLeavesAndFocusGoesToTheHeading(canvasElement, '閉じる')
      await expect(closeNotMoved).toHaveBeenCalledWith(NAME_OF_HDD)
    },
  }

export const ほかの行が一覧から消えてもキーボードの位置は動かない: Story = {
  render: () => <Changing first={MOVE_FROM_A_DISK_AWAY} actions={ACTIONS} />,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const away = disksOn(canvasElement)[1]
    const held = theSwitchOf(canvasElement, 'primary')

    held.focus()
    shown(DISK_AWAY_LEFT_THE_LIST)
    await waitFor(() => expect(away).not.toBeInTheDocument())
    await expect(held).toHaveFocus()
  },
}

async function askToMove(canvasElement: HTMLElement): Promise<HTMLElement> {
  await afterTheArrival(canvasElement)
  await userEvent.click(
    within(disksOn(canvasElement)[0]).getByRole('button', {
      name: '録画を移動',
    }),
  )

  const dialog = await screen.findByRole('dialog', { name: '録画を移動' })

  await afterTheArrival(canvasElement)

  return dialog
}

function saidByTheDialog(dialog: HTMLElement): string[] {
  return [
    ...slotted(dialog, 'dialog-description').querySelectorAll(
      '[data-slot="sentences"] > span',
    ),
  ].map((one) => plain(one.textContent))
}

export const 移動の対話: Story = {
  play: async ({ canvasElement }) => {
    move.mockClear()
    plan.mockClear()

    const dialog = await askToMove(canvasElement)
    const asked = within(dialog)

    await expect(plan).toHaveBeenCalledTimes(1)
    await expect(plan).toHaveBeenCalledWith('primary')
    await expect(saidByTheDialog(dialog)).toEqual([
      'primary の録画 20 件（82 GB）を移動します。',
      '番組の録画中は待ち、終わってから移動します。',
    ])
    await expect(
      linesTaken(slotted(dialog, 'dialog-description').firstElementChild),
    ).toEqual([1, 1])
    await expect(
      plain(asked.getByRole('combobox', { name: '移動先' }).textContent),
    ).toBe('hdd（空き 797 GB）')
    await expect(asked.queryByRole('status')).toBeNull()

    const confirm = asked.getByRole('button', { name: '移動する' })

    await expect(confirm).toHaveAttribute('aria-disabled', 'false')
    await expect(
      asked.getByRole('button', { name: 'キャンセル' }),
    ).toBeVisible()
    await userEvent.click(confirm)
    await waitFor(() =>
      expect(move).toHaveBeenCalledWith('primary', NAME_OF_HDD),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  },
}

export const 移動の対話を開いたところ: Story = {
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)

    await expect(dialog).toBeVisible()
  },
}

export const 空きが足りない移動: Story = {
  args: {
    read: answered(TOO_LITTLE_ROOM),
    actions: { ...ACTIONS, onPlan: async () => planned(PLAN_TOO_LARGE) },
  },
  play: async ({ canvasElement }) => {
    move.mockClear()

    const dialog = await askToMove(canvasElement)
    const asked = within(dialog)
    const short = asked.getByRole('status')
    const confirm = asked.getByRole('button', { name: '移動する' })

    await expect(
      plain(asked.getByRole('combobox', { name: '移動先' }).textContent),
    ).toBe('ssd（空き 70 GB）')
    await expect(plain(short.textContent)).toBe('空きが 12 GB 足りません')
    await expect(short.dataset.tone).toBe('warn')
    await expect(confirm).toHaveAttribute('aria-disabled', 'true')
    await expect(confirm).toHaveAttribute('aria-describedby', short.id)
    await userEvent.click(confirm)
    await expect(move).not.toHaveBeenCalled()
    await expect(dialog).toBeVisible()
  },
}

const heldPlan = fn<(from: string) => Promise<MovePlanned>>()

export const 移動の見積もりを待つあいだ: Story = {
  args: {
    actions: { ...ACTIONS, onPlan: (from: string) => heldPlan(from) },
  },
  play: async ({ canvasElement }) => {
    const { promise, resolve } = Promise.withResolvers<MovePlanned>()

    heldPlan.mockReset()
    heldPlan.mockReturnValue(promise)
    await afterTheArrival(canvasElement)

    const line = disksOn(canvasElement)[0]
    const button = within(line).getByRole('button', { name: '録画を移動' })

    await userEvent.click(button)
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'))
    await expect(button.querySelector('[data-slot="spinner"]')).not.toBeNull()
    await userEvent.click(button)
    await expect(heldPlan).toHaveBeenCalledTimes(1)
    await expect(screen.queryByRole('dialog')).toBeNull()

    resolve({
      state: 'rejected',
      message: 'driver に接続できないため、移動できませんでした。',
    })

    const refused = await within(line).findByRole('status')

    await expect(plain(refused.textContent)).toBe(
      'driver に接続できないため、移動できませんでした。',
    )
    await expect(
      linesTaken(refused.querySelector('[data-slot="sentences"]')),
    ).toEqual([1])
    await waitFor(() =>
      expect(button).toHaveAttribute('aria-disabled', 'false'),
    )
    await expect(screen.queryByRole('dialog')).toBeNull()
    await theScreenStandsWithinItsWidth(canvasElement)
  },
}

export const 移動先がなくなっていた: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onPlan: async () => planned({ asked: 20, targets: [] }),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const line = disksOn(canvasElement)[0]

    await userEvent.click(
      within(line).getByRole('button', { name: '録画を移動' }),
    )
    await expect(
      plain((await within(line).findByRole('status')).textContent),
    ).toBe('移動先のディスクが見つからないため、移動できませんでした。')
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

export const 移動先を替えると足りない分が出る: Story = {
  args: {
    read: answered(TWO_TARGETS),
    actions: { ...ACTIONS, onPlan: async () => planned(PLAN_WITH_A_SHORTAGE) },
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)
    const asked = within(dialog)
    const destination = asked.getByRole('combobox', { name: '移動先' })
    const confirm = asked.getByRole('button', { name: '移動する' })

    await expect(plain(destination.textContent)).toBe('hdd（空き 797 GB）')
    await expect(asked.queryByRole('status')).toBeNull()
    await userEvent.click(destination)
    await userEvent.click(
      await screen.findByRole('option', { name: called('ssd（空き 70 GB）') }),
    )
    await expect(plain((await asked.findByRole('status')).textContent)).toBe(
      '空きが 12 GB 足りません',
    )
    await expect(confirm).toHaveAttribute('aria-disabled', 'true')
  },
}

export const 移動を始められなかった: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onMove: async () => ({ state: 'unauthenticated' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await expect(
      await within(dialog).findByText(
        saying('サインインが切れているため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(dialog).toBeVisible()
  },
}

export const 対話を開いたあとに移動が始まっても対話は残る: Story = {
  render: () => <Changing first={THREE_DISKS} actions={ACTIONS} />,
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)

    shown(MOVE_RUNNING)
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="disk-move"]'),
      ).not.toBeNull(),
    )
    await expect(dialog).toBeVisible()
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'キャンセル' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    shown(THREE_DISKS)
    await waitFor(() =>
      expect(movesOffered(canvasElement)).toEqual(['primary']),
    )
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

export const 移動を頼んでも1件も始まらなければそう言う: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onMove: async () => ({ state: 'ok', recordings: 0, alreadyThere: 0 }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await expect(
      await within(dialog).findByText(
        saying('もう移動待ちか移動中のため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(dialog).toBeVisible()
  },
}

export const 移動先を替えると断りが消える: Story = {
  args: {
    read: answered(TWO_TARGETS),
    actions: {
      ...ACTIONS,
      onPlan: async () => planned(PLAN_WITH_A_SHORTAGE),
      onMove: async () => ({
        state: 'rejected',
        message: '移動先のディスクが使えないため、移動できませんでした。',
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(await askToMove(canvasElement))

    await userEvent.click(dialog.getByRole('button', { name: '移動する' }))
    await dialog.findByText(
      saying('移動先のディスクが使えないため、移動できませんでした。'),
    )
    await userEvent.click(dialog.getByRole('combobox', { name: '移動先' }))
    await userEvent.click(
      await screen.findByRole('option', { name: called('ssd（空き 70 GB）') }),
    )
    await waitFor(() =>
      expect(
        dialog.getAllByRole('status').map((one) => plain(one.textContent)),
      ).toEqual(['空きが 12 GB 足りません']),
    )
  },
}

export const 移動を始めてもキーボードの位置は行に残る: Story = {
  render: () => (
    <Changing
      first={THREE_DISKS}
      actions={{
        ...ACTIONS,
        onMove: async () => {
          shown(MOVE_RUNNING)

          return STARTED
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() =>
      expect(disksOn(canvasElement)[0]).toContainElement(
        document.activeElement as HTMLElement,
      ),
    )
    await expect(
      within(theMove(canvasElement)).getByRole('button', { name: '中止' }),
    ).not.toHaveFocus()
  },
}

export const 新しいディスクを使い始めても行は作り直されない: Story = {
  render: () => (
    <Changing
      first={THREE_DISKS}
      actions={{
        ...ACTIONS,
        onUse: async () => {
          shown(TWO_TARGETS)

          return { state: 'rejected', message: NO_DISK_LEFT }
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const ssd = theSwitchOf(canvasElement, 'ssd')

    await userEvent.click(ssd)
    await waitFor(() => expect(ssd).toBeChecked())
    await expect(ssd).toHaveFocus()
    await expect(
      plain(
        (await within(disksOn(canvasElement)[2]).findByRole('status'))
          .textContent,
      ),
    ).toBe(NO_DISK_LEFT)
  },
}

export const つないでいないディスクを使わなくする: Story = {
  args: { read: answered(DISK_NOT_FOUND) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(theSwitchOf(canvasElement, 'hdd'))
    await expect(
      await screen.findByText(
        saying('hdd を録画に使うのをやめました。つなぐと、また一覧に出ます。'),
      ),
    ).toBeVisible()
  },
}

export const 使わなくしたディスクが一覧から消えたらキーボードの位置は見出しに移る: Story =
  {
    render: () => (
      <Changing
        first={DISK_NOT_FOUND}
        actions={{
          ...ACTIONS,
          onUse: async () => {
            shown(DISK_AWAY_LEFT_THE_LIST)

            return DONE
          },
        }}
      />
    ),
    play: async ({ canvasElement }) => {
      await afterTheArrival(canvasElement)

      const away = disksOn(canvasElement)[1]

      theSwitchOf(canvasElement, 'hdd').focus()
      await userEvent.keyboard(' ')
      await waitFor(() => expect(away).not.toBeInTheDocument())
      await expect(theHeadingOfTheDisks(canvasElement)).toHaveFocus()
    },
  }

const LEFT_SOME_WHILE_IN_USE: RecordingStorage = {
  ...MOVE_LEFT_SOME_ON_A_DISK_AWAY,
  disks: MOVE_LEFT_SOME_ON_A_DISK_AWAY.disks.map((disk) =>
    disk.name === NAME_OF_HDD ? { ...disk, inUse: true } : disk,
  ),
}

export const 移動できなかった録画のあるディスクは使わなくしても一覧に残る: Story =
  {
    render: () => (
      <Changing
        first={LEFT_SOME_WHILE_IN_USE}
        actions={{
          ...ACTIONS,
          onUse: async () => {
            shown(MOVE_LEFT_SOME_ON_A_DISK_AWAY)

            return DONE
          },
        }}
      />
    ),
    play: async ({ canvasElement }) => {
      await afterTheArrival(canvasElement)
      await userEvent.click(theSwitchOf(canvasElement, 'hdd'))
      await waitFor(() =>
        expect(theSwitchOf(canvasElement, 'hdd')).not.toBeChecked(),
      )
      await waitFor(() =>
        expect(theSwitchOf(canvasElement, 'hdd')).toHaveAttribute(
          'aria-disabled',
          'true',
        ),
      )
      await expect(screen.queryByText(/また一覧に出ます。/)).toBeNull()
      await expect(
        within(slotted(disksOn(canvasElement)[1], 'disk-move')).getByRole(
          'button',
          { name: '閉じる' },
        ),
      ).toBeVisible()
    },
  }

const NEEDED_WHILE_AWAY: RecordingStorage = {
  ...MOVE_WITHOUT_ITS_DESTINATION,
  disks: MOVE_WITHOUT_ITS_DESTINATION.disks.map((disk) =>
    disk.name === NAME_OF_HDD ? { ...disk, inUse: false } : disk,
  ),
}

export const 移動に要るディスクは使わなくしても一覧に残る: Story = {
  render: () => (
    <Changing
      first={MOVE_WITHOUT_ITS_DESTINATION}
      actions={{
        ...ACTIONS,
        onUse: async () => {
          shown(NEEDED_WHILE_AWAY)

          return DONE
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(theSwitchOf(canvasElement, 'hdd'))
    await waitFor(() =>
      expect(theSwitchOf(canvasElement, 'hdd')).not.toBeChecked(),
    )
    await waitFor(() =>
      expect(theSwitchOf(canvasElement, 'hdd')).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    )
    await expect(screen.queryByText(/また一覧に出ます。/)).toBeNull()
  },
}

export const ディスクが無い: Story = {
  args: { read: answered(NO_DISK) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', {
        level: 3,
        name: called('ディスクがありません'),
      }),
    ).toBeVisible()
    await expect(
      canvas.getByText(
        saying('ディスクを追加する手順は Pyxis の README にあります。'),
      ),
    ).toBeVisible()
    await expect(saidIn(canvasElement, 'next-recording')).toBeUndefined()
    await expect(canvas.queryByRole('switch')).toBeNull()
  },
}

export const 読み込んでいるところ: Story = {
  render: () => <StorageWaiting />,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(
      within(canvasElement).getByRole('heading', { level: 1, name: '保存先' }),
    ).toBeVisible()
    await expect(slotted(canvasElement, 'storage-waiting')).toHaveAttribute(
      'aria-busy',
      'true',
    )
  },
}

const NO_DRIVER: StorageRead = {
  state: 'unavailable',
  message: 'driver に接続できないため、ディスクを確認できませんでした。',
}

async function nothingWasRead(
  canvasElement: HTMLElement,
  title: string,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const canvas = within(canvasElement)

  await expect(
    canvas.getByRole('heading', { level: 2, name: called(title) }),
  ).toBeVisible()
  await expect(canvas.queryByRole('combobox')).toBeNull()
  await expect(canvas.queryByRole('switch')).toBeNull()
  await theScreenStandsWithinItsWidth(canvasElement)
}

export const driverが応答しない: Story = {
  args: { read: NO_DRIVER },
  play: async ({ canvasElement }) => {
    await nothingWasRead(canvasElement, '状態を取得できませんでした')
    await expect(
      within(canvasElement).getByText(saying(NO_DRIVER.message)),
    ).toBeVisible()
    getRouter().refresh.mockClear()

    const again = within(canvasElement).getByRole('button', { name: '再試行' })

    await expect(again).toHaveAttribute('data-variant', 'redo')
    await userEvent.click(again)
    await expect(getRouter().refresh).toHaveBeenCalledTimes(1)
  },
}

export const サインインが切れている: Story = {
  args: { read: { state: 'unauthenticated' } },
  play: async ({ canvasElement }) => {
    await nothingWasRead(canvasElement, 'サインインしないと見られません')
  },
}

export const driverが古い: Story = {
  args: { read: answered(OLD_DRIVER) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, [
      ['primary', '空き 31 GB / 1.0 TB', '録画 20 件・82 GB', '録画可'],
    ])

    const canvas = within(canvasElement)

    await expect(saidIn(canvasElement, 'new-recordings')).toBe(
      'driver を更新するまで、保存先は primary だけです',
    )
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await expect(canvas.queryByRole('switch')).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: '録画を移動' }),
    ).toBeNull()
  },
}

async function theTipSays(
  canvasElement: HTMLElement,
  name: string,
  said: string,
  lines: number[],
): Promise<void> {
  await afterTheArrival(canvasElement)
  await userEvent.hover(
    within(canvasElement).getByRole('img', { name: `${name}の説明` }),
  )

  const tip = await screen.findByRole('tooltip')

  await expect(plain(tip.textContent)).toBe(said)
  await expect(
    linesTaken(
      document.querySelector(
        '[data-slot="tooltip-content"] > [data-slot="sentences"]',
      ),
    ),
  ).toEqual(lines)
}

export const 新しい録画の保存先の説明: Story = {
  play: async ({ canvasElement }) => {
    await theTipSays(
      canvasElement,
      '新しい録画の保存先',
      '自動では、録画を始めるときに空きがいちばん多いディスクを選びます。1 台に固定していても、そこに録れないときは、ほかのディスクに録ります。',
      [1, 1],
    )
  },
}

export const ディスクの説明: Story = {
  play: async ({ canvasElement }) => {
    await theTipSays(
      canvasElement,
      'ディスク',
      '録画は、「録画に使う」を入れたほかのディスクへ移動できます。移動を中止すると、済んだ録画は移動先に、まだの録画は元のディスクに残ります。ディスクを追加する手順は Pyxis の README にあります。',
      [1, 1, 1],
    )
  },
}

export const ナビに保存先が並ぶ: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const devices = within(canvas.getByRole('region', { name: '機器' }))

    await expect(
      devices.getAllByRole('link').map((one) => plain(one.textContent)),
    ).toEqual(['チューナー', 'チャンネル', '保存先'])
    await expect(devices.getByRole('link', { name: '保存先' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(
      canvas.getByRole('heading', { level: 1, name: '保存先' }),
    ).toBeVisible()
  },
}

export const 電話_ディスクが3つ: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, THREE)
    await newRecordingsGoTo(canvasElement, AUTO, '次の録画は hdd に録ります')

    const placement = thePlacement(canvasElement)
    const chosen = slotted(placement, 'select-value').getBoundingClientRect()
    const label = canvasElement
      .querySelector(`label[for="${placement.id}"]`)!
      .getBoundingClientRect()
    const next = slotted(canvasElement, 'next-recording')
      .querySelector('.breaks-at-phrases')!
      .getBoundingClientRect()
    const group = slotted(
      canvasElement,
      'new-recordings',
    ).getBoundingClientRect()

    await expect(placement.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      label.bottom,
    )
    await expect(Math.abs(chosen.left - label.left)).toBeLessThanOrEqual(1)
    await expect(Math.abs(chosen.left - next.left)).toBeLessThanOrEqual(1)
    await expect(
      group.right - placement.getBoundingClientRect().right,
    ).toBeLessThanOrEqual(label.left - group.left)

    const [primary] = disksOn(canvasElement)
    const mark = slotted(primary, 'badge').getBoundingClientRect()
    const press = within(primary)
      .getByRole('button', { name: '録画を移動' })
      .getBoundingClientRect()

    await expect(press.left).toBeGreaterThanOrEqual(mark.right)
    await expect(press.top).toBeLessThan(mark.bottom)
  },
}

export const 電話_移動中: Story = {
  args: { read: answered(MOVE_RUNNING) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveSays(canvasElement, 'hdd へ移動中（20 件中 3 件が済み）', true)
  },
}

const STILL_WAITING = 'hdd への移動を待っています'
const SO_FAR = '（20 件中 3 件が済み）'

async function theWaitIsSaidInWholeLines(
  canvasElement: HTMLElement,
  why: string,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const lines = linesOf(within(theMove(canvasElement)).getByRole('status'))

  await expect([
    [why, `${STILL_WAITING}${SO_FAR}`],
    [why, STILL_WAITING, SO_FAR],
  ]).toContainEqual(lines)
}

export const 電話_録画が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      '番組を録画中です。hdd への移動を待っています（20 件中 3 件が済み）',
      false,
      MOVING_WHILE_RECORDING,
    )

    const line = theMove(canvasElement)
    const said = within(line).getByRole('status').getBoundingClientRect()
    const stop = within(line)
      .getByRole('button', { name: '中止' })
      .getBoundingClientRect()
    const row = line.getBoundingClientRect()

    await expect(stop.top).toBeGreaterThanOrEqual(said.bottom)
    await expect(Math.abs(stop.right - row.right)).toBeLessThanOrEqual(1)
    await expect(Math.abs(said.left - row.left)).toBeLessThanOrEqual(1)
    await expect(said.width).toBeGreaterThan(row.width - 1)
    await theWaitIsSaidInWholeLines(canvasElement, '番組を録画中です。')
  },
}

export const 電話_ほかの移動を待っている: Story = {
  args: { read: answered(MOVE_WAITING_FOR_ANOTHER) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theWaitIsSaidInWholeLines(
      canvasElement,
      'ほかのディスクの録画を移動中です。',
    )
  },
}

export const 電話_録画の使用が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING_FOR_USE) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theWaitIsSaidInWholeLines(
      canvasElement,
      'エンコードか解析が終わっていません。',
    )
  },
}

export const 電話_移動の対話: Story = {
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)
    const box = dialog.getBoundingClientRect()

    await expect(box.left).toBeGreaterThanOrEqual(0)
    await expect(box.right).toBeLessThanOrEqual(window.innerWidth)
    await expect(saidByTheDialog(dialog)).toEqual([
      'primary の録画 20 件（82 GB）を移動します。',
      '番組の録画中は待ち、終わってから移動します。',
    ])
  },
}

export const 電話_空きが足りない移動: Story = {
  args: {
    read: answered(TOO_LITTLE_ROOM),
    actions: { ...ACTIONS, onPlan: async () => planned(PLAN_TOO_LARGE) },
  },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const dialog = await askToMove(canvasElement)

    await expect(plain(within(dialog).getByRole('status').textContent)).toBe(
      '空きが 12 GB 足りません',
    )
  },
}

export const 電話_録画のあるディスクが見つからない: Story = {
  args: { read: answered(DISK_NOT_FOUND) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theScreenStandsWithinItsWidth(canvasElement)
  },
}

export const 電話_driverが古い: Story = {
  args: { read: answered(OLD_DRIVER) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theScreenStandsWithinItsWidth(canvasElement)
  },
}

export const 電話_使えない理由のあるディスク: Story = {
  args: { read: answered(DISKS_THAT_CANNOT_BE_USED) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theReasonsAreSaid(canvasElement)

    for (const reason of canvasElement.querySelectorAll(
      '[data-slot="disk-reason"] > [data-slot="sentences"]',
    )) {
      await expect(new Set(linesTaken(reason))).toEqual(new Set([1]))
    }
  },
}

export const 電話_移動できなかった録画がある: Story = {
  args: { read: answered(MOVE_LEFT_SOME) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveLeftSome(canvasElement)

    const line = theMove(canvasElement)
    const status = within(line).getByRole('status')
    const close = closeOn(canvasElement).getBoundingClientRect()

    await expect(linesOf(status)).toEqual([
      '移動できなかった録画が 2 件あります',
    ])
    await expect(
      Math.abs(close.right - line.getBoundingClientRect().right),
    ).toBeLessThanOrEqual(1)
  },
}

export const 電話_つながっていないディスクの録画を移動できなかった: Story = {
  render: () => (
    <Changing first={MOVE_LEFT_SOME_ON_A_DISK_AWAY} actions={ACTIONS} />
  ),
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    await theScreenStandsWithinItsWidth(canvasElement)
    await theRowLeavesAndFocusGoesToTheHeading(canvasElement, '閉じる')
  },
}

export const 電話_driverが応答しない: Story = {
  args: { read: NO_DRIVER },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await nothingWasRead(canvasElement, '状態を取得できませんでした')
  },
}

const LONG_NAME = 'recordings-on-the-shelf-in-the-hall-and-more'

const LONG_PLAN: MovePlan = {
  asked: 20,
  targets: PLAN_TO_HDD.targets.map((one) => ({ ...one, label: LONG_NAME })),
}

const LONG_DISKS: RecordingStorage = {
  ...FIXED_ON_HDD,
  disks: FIXED_ON_HDD.disks.map((disk) =>
    disk.name === NAME_OF_HDD
      ? { ...disk, folder: LONG_NAME, label: LONG_NAME }
      : disk,
  ),
}

export const 電話_長い名前のディスクへ移動する対話: Story = {
  args: {
    read: answered(LONG_DISKS),
    actions: { ...ACTIONS, onPlan: async () => planned(LONG_PLAN) },
  },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theScreenStandsWithinItsWidth(canvasElement)

    const dialog = await askToMove(canvasElement)
    const box = dialog.getBoundingClientRect()

    await expect(box.right).toBeLessThanOrEqual(window.innerWidth)
    await expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth)

    for (const part of dialog.querySelectorAll('button, [role="combobox"]')) {
      await expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(
        box.right,
      )
    }

    await userEvent.click(
      within(dialog).getByRole('combobox', { name: '移動先' }),
    )

    const list = await screen.findByRole('listbox')

    await afterTheArrival(canvasElement)
    await expect(list.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth)
    await closeTheList()
  },
}

const LONG_MOVE: RecordingStorage = {
  ...MOVE_RUNNING,
  disks: MOVE_RUNNING.disks.map((disk) =>
    disk.name === NAME_OF_HDD
      ? { ...disk, folder: LONG_NAME, label: LONG_NAME }
      : disk,
  ),
}

export const 電話_長い名前のディスクへ移動中: Story = {
  args: { read: answered(LONG_MOVE) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theScreenStandsWithinItsWidth(canvasElement)
    await expect(theMove(canvasElement).scrollWidth).toBeLessThanOrEqual(
      theMove(canvasElement).clientWidth,
    )
  },
}
