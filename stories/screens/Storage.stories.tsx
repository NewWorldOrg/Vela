import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  DISKS_THAT_CANNOT_BE_USED,
  DISK_FULL,
  DISK_NOT_FOUND,
  DISK_NOT_WRITABLE,
  FIXED_ON_HDD,
  MOVE_LEFT_SOME,
  MOVE_RUNNING,
  MOVE_WAITING,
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
  Placement,
  RecordingStorage,
  StorageRead,
  StorageWrite,
} from '@/repository/storage'
import { StorageView, StorageWaiting } from '@/components/storage/storage-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheSettings } from '@/stories/frames'
import { groundOf } from '@/stories/ground-of'
import { called, linesTaken, plain, saying } from '@/stories/saying'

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

const move = fn<(from: string, to: string) => Promise<StorageWrite>>(
  async () => DONE,
)

const callOff = fn<(from: string) => Promise<StorageWrite>>(async () => DONE)

const ACTIONS = {
  onPlace: (placement: Placement) => place(placement),
  onUse: (disk: DiskAsked, used: boolean) => turned(disk, used),
  onPlan: (from: string) => plan(from),
  onMove: (from: string, to: string) => move(from, to),
  onCallOffMove: (from: string) => callOff(from),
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
    .filter((line) => within(line).queryByRole('button', { name: '移動' }))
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
      within(disksOn(canvasElement)[0]).getByRole('button', { name: '移動' }),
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
): Promise<void> {
  await theDisksAre(canvasElement, MOVING)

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

export const 録画が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING) },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      '番組を録画中のため、hdd への移動を待っています（20 件中 3 件が済み）',
      false,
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
    ['app からこのフォルダが見えません', 'warn'],
    ['FAT32 のため使えません', 'mute'],
    ['primary と同じディスクです', 'mute'],
  ])
  await theScreenStandsWithinItsWidth(canvasElement)
}

export const 使えない理由のあるディスク: Story = {
  args: { read: answered(DISKS_THAT_CANNOT_BE_USED) },
  play: async ({ canvasElement }) => {
    turned.mockClear()
    await theReasonsAreSaid(canvasElement)

    const usb = theSwitchOf(canvasElement, 'usb1')
    const hidden = theSwitchOf(canvasElement, 'hdd')

    await expect(usb).toHaveAttribute('aria-disabled', 'true')
    await expect(describedBy(usb)).toBe('FAT32 のため使えません')
    await userEvent.click(usb)
    await expect(turned).not.toHaveBeenCalled()
    await expect(movesOffered(canvasElement)).toEqual([])
    await expect(hidden).toHaveAttribute('aria-disabled', 'false')
    await userEvent.click(hidden)
    await waitFor(() => expect(turned).toHaveBeenCalledWith(HDD_ASKED, false))
  },
}

export const 空きの無いディスクから移動できる: Story = {
  args: { read: answered(DISK_FULL) },
  play: async ({ canvasElement }) => {
    await theDisksAre(canvasElement, [
      ['primary', '空き 0 B / 1.0 TB', '録画 20 件・82 GB', '書込不可'],
      ['hdd', '空き 797 GB / 3.7 TB', '録画 22 件・96 GB', '録画可'],
    ])
    await expect(reasonsOn(canvasElement)).toEqual([
      ['空きがありません', 'err'],
      undefined,
    ])
    await expect(movesOffered(canvasElement)).toEqual(['primary'])
  },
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
  await expect(within(line).queryByRole('button')).toBeNull()
  await expect(movesOffered(canvasElement)).toEqual(['primary'])
  await theScreenStandsWithinItsWidth(canvasElement)
}

export const 移動できなかった録画がある: Story = {
  args: { read: answered(MOVE_LEFT_SOME) },
  play: async ({ canvasElement }) => {
    await theMoveLeftSome(canvasElement)
  },
}

async function askToMove(canvasElement: HTMLElement): Promise<HTMLElement> {
  await afterTheArrival(canvasElement)
  await userEvent.click(
    within(disksOn(canvasElement)[0]).getByRole('button', { name: '移動' }),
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
    const button = within(line).getByRole('button', { name: '移動' })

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

    await userEvent.click(within(line).getByRole('button', { name: '移動' }))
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
      canvas.getByText(saying('ディスクを追加する手順は README にあります。')),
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
      'driver が古いため、保存先は primary だけです',
    )
    await expect(canvas.queryByRole('combobox')).toBeNull()
    await expect(canvas.queryByRole('switch')).toBeNull()
    await expect(canvas.queryByRole('button', { name: '移動' })).toBeNull()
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
      '自動では、録画を始めるときに、使うディスクのうち空きがいちばん多いものを選びます。固定したディスクに録れないときは、ほかの使うディスクに録ります。',
      [1, 1],
    )
  },
}

export const ディスクの説明: Story = {
  play: async ({ canvasElement }) => {
    await theTipSays(
      canvasElement,
      'ディスク',
      '録画は、「録画に使う」を入れたほかのディスクへ移動できます。移動を中止すると、済んだ録画は移動先に、まだの録画は元のディスクに残ります。ディスクを追加する手順は README にあります。',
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
  },
}

export const 電話_移動中: Story = {
  args: { read: answered(MOVE_RUNNING) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveSays(canvasElement, 'hdd へ移動中（20 件中 3 件が済み）', true)
  },
}

export const 電話_録画が終わるのを待っている: Story = {
  args: { read: answered(MOVE_WAITING) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveSays(
      canvasElement,
      '番組を録画中のため、hdd への移動を待っています（20 件中 3 件が済み）',
      false,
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
      '[data-slot="disk-reason"] > span',
    )) {
      await expect(linesTaken(reason.parentElement)).toEqual([1])
    }
  },
}

export const 電話_移動できなかった録画がある: Story = {
  args: { read: answered(MOVE_LEFT_SOME) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await theMoveLeftSome(canvasElement)
  },
}

export const 電話_driverが応答しない: Story = {
  args: { read: NO_DRIVER },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await nothingWasRead(canvasElement, '状態を取得できませんでした')
  },
}
