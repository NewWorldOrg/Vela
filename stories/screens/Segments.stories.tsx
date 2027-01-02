import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  LEARNED_BOTH_IN_USE,
  LEARNED_ENDING_IN_USE,
  LEARNED_ENDING_PAUSED,
  LEARNED_ENDING_WITH_THE_UNSURE,
  LEARNING_NOT_BEGUN,
  LEARNING_UNDER_WAY,
  NOTHING_RECORDED,
  SEGMENT_STATUS_SIGNED_OUT,
  SEGMENT_STATUS_UNREAD,
} from '@/repository/segment-status.fixtures'
import type { SkipThresholdWrite } from '@/repository/segments'
import { SegmentsView } from '@/components/segments/segments-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheSettings } from '@/stories/frames'
import { groundOf } from '@/stories/ground-of'
import { called, linesTaken, plain, saying } from '@/stories/saying'

const settleThreshold = fn<(threshold: number) => Promise<SkipThresholdWrite>>(
  async () => ({ state: 'ok' }),
)

const done = async () => ({ state: 'ok' }) as const

const ACTIONS = {
  onSettleSkipThreshold: (threshold: number) => settleThreshold(threshold),
  onChooseSpeechModel: done,
  onDownloadSpeechModel: done,
  onCallOffSpeechModel: done,
  onRemoveSpeechModel: done,
}

const meta = {
  title: 'Screens/設定/録る/CM・OP・ED の検出',
  component: SegmentsView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/segments' },
    },
    layout: 'fullscreen',
  },
  args: { status: LEARNING_UNDER_WAY, actions: ACTIONS },
  decorators: [inTheSettings],
} satisfies Meta<typeof SegmentsView>

export default meta
type Story = StoryObj<typeof meta>

const HEADINGS = [
  '飛ばすボタンが出る録画',
  'アニメの OP・ED の自動学習',
  'CM の見分けに使う音声認識モデル',
]

const SKIPPABLE = 'skippable-recordings'

const LEARNING = 'theme-learning'

const SPEECH = 'speech-model'

const UNSURE_ENDING = 'ED かどうか不確かな所にもボタンを出す'

const UNSURE_BOTH = 'OP・ED かどうか不確かな所にもボタンを出す'

function slotted(canvasElement: HTMLElement, slot: string): HTMLElement {
  const found = canvasElement.querySelector<HTMLElement>(
    `[data-slot="${slot}"]`,
  )

  if (!found) {
    throw new Error(`nothing is drawn as ${slot}`)
  }

  return found
}

function rowsIn(canvasElement: HTMLElement, slot: string): HTMLElement[] {
  return [
    ...slotted(canvasElement, slot).querySelectorAll<HTMLElement>('dl > div'),
  ]
}

function saidIn(row: HTMLElement): string[] {
  return [...row.querySelectorAll('dt, dd')].map((one) =>
    plain(one.textContent),
  )
}

async function rowsAre(
  canvasElement: HTMLElement,
  slot: string,
  rows: string[][],
): Promise<void> {
  await afterTheArrival(canvasElement)

  await expect(
    getComputedStyle(slotted(canvasElement, slot)).backgroundColor,
  ).toBe(groundOf(canvasElement, 'bg-surface'))
  await expect(rowsIn(canvasElement, slot).map(saidIn)).toEqual(rows)
}

async function headingsAreNamed(canvasElement: HTMLElement): Promise<void> {
  const canvas = within(canvasElement)

  await expect(canvas.getAllByRole('heading', { level: 2 })).toHaveLength(
    HEADINGS.length,
  )

  for (const name of HEADINGS) {
    await expect(canvas.getByRole('heading', { level: 2, name })).toBeVisible()
  }
}

function toneOf(canvasElement: HTMLElement, theme: string): string | undefined {
  return rowsIn(canvasElement, LEARNING)
    .find((row) => saidIn(row)[0] === theme)
    ?.querySelector<HTMLElement>('[data-state-say]')?.dataset.tone
}

async function theSwitch(canvasElement: HTMLElement, name: string) {
  await afterTheArrival(canvasElement)

  return within(canvasElement).getByRole('switch', { name: called(name) })
}

async function noSwitchIsDrawn(canvasElement: HTMLElement): Promise<void> {
  await expect(within(canvasElement).queryByRole('switch')).toBeNull()
}

export const 学習の途中: Story = {
  play: async ({ canvasElement }) => {
    await rowsAre(canvasElement, SKIPPABLE, [
      ['CM', '全 40 件中 38 件'],
      ['OP', '全 40 件中 14 件'],
      ['ED', '全 40 件中 17 件'],
    ])
    await rowsAre(canvasElement, LEARNING, [
      ['OP', '学習中 40%'],
      ['ED', '学習中 93%'],
    ])
    await headingsAreNamed(canvasElement)
    await noSwitchIsDrawn(canvasElement)
    await expect(toneOf(canvasElement, 'ED')).toBe('info')
  },
}

export const 学習を始めたばかり: Story = {
  args: { status: LEARNING_NOT_BEGUN },
  play: async ({ canvasElement }) => {
    await rowsAre(canvasElement, LEARNING, [
      ['OP', '学習中 0%'],
      ['ED', '学習中 0%'],
    ])
    await noSwitchIsDrawn(canvasElement)
  },
}

export const EDだけ使っている: Story = {
  args: { status: LEARNED_ENDING_IN_USE },
  play: async ({ canvasElement }) => {
    await rowsAre(canvasElement, SKIPPABLE, [
      ['CM', '全 40 件中 38 件'],
      ['OP', '全 40 件中 14 件'],
      ['ED', '全 40 件中 24 件', 'うち 7 件は学習で見つけた分'],
    ])
    await rowsAre(canvasElement, LEARNING, [
      ['OP', '学習中 60%'],
      ['ED', '学習の結果を使用中'],
      [UNSURE_ENDING, ''],
    ])
    await expect(toneOf(canvasElement, 'OP')).toBe('info')
    await expect(toneOf(canvasElement, 'ED')).toBe('ok')
    await expect(
      await theSwitch(canvasElement, UNSURE_ENDING),
    ).not.toBeChecked()
  },
}

export const OPもEDも使っている: Story = {
  args: { status: LEARNED_BOTH_IN_USE },
  play: async ({ canvasElement }) => {
    await rowsAre(canvasElement, SKIPPABLE, [
      ['CM', '全 40 件中 38 件'],
      ['OP', '全 40 件中 17 件', 'うち 3 件は学習で見つけた分'],
      ['ED', '全 40 件中 24 件', 'うち 7 件は学習で見つけた分'],
    ])
    await rowsAre(canvasElement, LEARNING, [
      ['OP', '学習の結果を使用中'],
      ['ED', '学習の結果を使用中'],
      [UNSURE_BOTH, ''],
    ])
  },
}

export const 使うのをやめた: Story = {
  args: { status: LEARNED_ENDING_PAUSED },
  play: async ({ canvasElement }) => {
    await rowsAre(canvasElement, LEARNING, [
      ['OP', '学習中 70%'],
      [
        'ED',
        '学習中 95%',
        '間違った所に出ないように、学習で見つけた分のボタンは止めています。100% になると、自動でまた出ます。',
      ],
    ])
    await noSwitchIsDrawn(canvasElement)
  },
}

export const 録画が無い: Story = {
  args: { status: NOTHING_RECORDED },
  play: async ({ canvasElement }) => {
    await rowsAre(canvasElement, SKIPPABLE, [
      ['CM', '録画なし'],
      ['OP', '録画なし'],
      ['ED', '録画なし'],
    ])
  },
}

async function theTipSays(said: string): Promise<void> {
  const tip = await screen.findByRole('tooltip')

  await expect(plain(tip.textContent)).toBe(said)
}

function linesOfTheTip(): number[] {
  return linesTaken(
    document.querySelector(
      '[data-slot="tooltip-content"] > [data-slot="sentences"]',
    ),
  )
}

async function hoverTheTipOf(
  canvasElement: HTMLElement,
  name: string,
): Promise<void> {
  await afterTheArrival(canvasElement)
  await userEvent.hover(
    within(canvasElement).getByRole('img', { name: `${name}の説明` }),
  )
}

const SKIPPABLE_EXPLAINED =
  'CM や OP・ED が無い番組もあります。2 話録って OP・ED の映像が同じなら、2 話ともボタンが出ます。アニメは、OP・ED が 90 秒なら 1 話だけでも出ます。'

export const 飛ばすボタンが出る録画の説明: Story = {
  play: async ({ canvasElement }) => {
    await hoverTheTipOf(canvasElement, '飛ばすボタンが出る録画')
    await theTipSays(SKIPPABLE_EXPLAINED)
    await expect(linesOfTheTip()).toEqual([1, 1, 1])
  },
}

const LEARNING_EXPLAINED =
  '録画したアニメから、OP・ED の見分け方を学習しています。アニメを録画するほど進みます。100% になると、OP・ED のボタンが出るアニメが増えます。そこまで数か月かかることがあります。'

export const 自動学習の説明: Story = {
  play: async ({ canvasElement }) => {
    await hoverTheTipOf(canvasElement, 'アニメの OP・ED の自動学習')
    await theTipSays(LEARNING_EXPLAINED)
    await expect(linesOfTheTip()).toEqual([1, 1, 1, 1])
  },
}

export const 自動学習の説明を押して開く: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('img', {
        name: 'アニメの OP・ED の自動学習の説明',
      }),
    )
    await theTipSays(LEARNING_EXPLAINED)
  },
}

export const 不確かな所の説明: Story = {
  args: { status: LEARNED_ENDING_IN_USE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('img', {
        name: `${UNSURE_ENDING}の説明`,
      }),
    )
    await theTipSays(
      'オンにすると、ED を飛ばせるアニメが増えます。間違った所にボタンが出ることも増えます。',
    )
    await expect(linesOfTheTip()).toEqual([1, 1])
  },
}

export const 不確かな所にも出す: Story = {
  args: { status: LEARNED_ENDING_IN_USE },
  play: async ({ canvasElement }) => {
    settleThreshold.mockClear()

    const unsure = await theSwitch(canvasElement, UNSURE_ENDING)

    await expect(unsure).not.toBeChecked()
    await userEvent.click(unsure)
    await waitFor(() => expect(settleThreshold).toHaveBeenCalledWith(0.5))
    await expect(settleThreshold).toHaveBeenCalledTimes(1)
  },
}

export const 不確かな所に出すのをやめる: Story = {
  args: { status: LEARNED_ENDING_WITH_THE_UNSURE },
  play: async ({ canvasElement }) => {
    settleThreshold.mockClear()

    const unsure = await theSwitch(canvasElement, UNSURE_ENDING)

    await expect(unsure).toBeChecked()
    await userEvent.click(unsure)
    await waitFor(() => expect(settleThreshold).toHaveBeenCalledWith(0.7))
    await expect(settleThreshold).toHaveBeenCalledTimes(1)
  },
}

export const 名前を押しても切り替わる: Story = {
  args: { status: LEARNED_ENDING_IN_USE },
  play: async ({ canvasElement }) => {
    settleThreshold.mockClear()
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(canvasElement).getByText(saying(UNSURE_ENDING)),
    )
    await waitFor(() => expect(settleThreshold).toHaveBeenCalledWith(0.5))
  },
}

const heldSave = fn<(threshold: number) => Promise<SkipThresholdWrite>>()

export const 保存を待つあいだ: Story = {
  args: {
    status: LEARNED_ENDING_IN_USE,
    actions: {
      ...ACTIONS,
      onSettleSkipThreshold: (threshold: number) => heldSave(threshold),
    },
  },
  play: async ({ canvasElement }) => {
    const { promise, resolve } = Promise.withResolvers<SkipThresholdWrite>()

    heldSave.mockReset()
    heldSave.mockReturnValue(promise)

    const unsure = await theSwitch(canvasElement, UNSURE_ENDING)

    await userEvent.click(unsure)
    await waitFor(() => expect(unsure).toBeChecked())
    await expect(unsure).toHaveAttribute('aria-disabled', 'true')
    await expect(unsure).toHaveFocus()

    await userEvent.click(unsure)
    await userEvent.keyboard(' ')
    await expect(unsure).toBeChecked()
    await expect(heldSave).toHaveBeenCalledTimes(1)

    resolve({ state: 'notSaved' })

    await waitFor(() => expect(unsure).not.toBeChecked())
    await expect(unsure).toHaveAttribute('aria-disabled', 'false')
    await expect(unsure).toHaveFocus()
  },
}

export const 保存できない: Story = {
  args: {
    status: LEARNED_ENDING_IN_USE,
    actions: {
      ...ACTIONS,
      onSettleSkipThreshold: async () => ({ state: 'notSaved' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const unsure = await theSwitch(canvasElement, UNSURE_ENDING)

    await userEvent.click(unsure)
    await expect(
      await within(canvasElement).findByText(
        saying(
          '保存できませんでした。時間をおいてからもう一度お試しください。',
        ),
      ),
    ).toBeVisible()
    await expect(unsure).not.toBeChecked()
    await expect(unsure).toHaveAttribute('aria-disabled', 'false')
  },
}

export const 保存する前にサインインが切れた: Story = {
  args: {
    status: LEARNED_ENDING_IN_USE,
    actions: {
      ...ACTIONS,
      onSettleSkipThreshold: async () =>
        ({ state: 'unauthenticated' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(await theSwitch(canvasElement, UNSURE_ENDING))
    await expect(
      await within(canvasElement).findByText(
        saying('サインインが切れているため、保存できませんでした。'),
      ),
    ).toBeVisible()
  },
}

async function everySurfaceSays(
  canvasElement: HTMLElement,
  word: string,
): Promise<void> {
  await afterTheArrival(canvasElement)
  await headingsAreNamed(canvasElement)

  for (const slot of [SKIPPABLE, LEARNING, SPEECH]) {
    const panel = slotted(canvasElement, slot)

    await expect(getComputedStyle(panel).backgroundColor).toBe(
      groundOf(canvasElement, 'bg-surface-2'),
    )
    await expect(panel).toHaveTextContent(word)
    await expect(panel.querySelector('dl')).toBeNull()
  }

  await noSwitchIsDrawn(canvasElement)
}

export const 読めない: Story = {
  args: { status: SEGMENT_STATUS_UNREAD },
  play: async ({ canvasElement }) => {
    await everySurfaceSays(canvasElement, '状態不明')
  },
}

export const サインインが切れている: Story = {
  args: { status: SEGMENT_STATUS_SIGNED_OUT },
  play: async ({ canvasElement }) => {
    await everySurfaceSays(canvasElement, '未サインイン')
  },
}

async function theNavNameFits(canvasElement: HTMLElement): Promise<void> {
  await afterTheArrival(canvasElement)
  await canvasElement.ownerDocument.fonts.ready

  const canvas = within(canvasElement)
  const item = canvas.getByRole('link', { name: 'CM・OP・ED の検出' })
  const beside = canvas.getByRole('link', { name: 'エンコード' })
  const name = item.querySelector('span')

  if (!name) {
    throw new Error('the nav item has no name drawn')
  }

  const box = item.getBoundingClientRect()
  const text = name.getBoundingClientRect()
  const gap = parseFloat(getComputedStyle(item).paddingRight)

  await expect(
    canvas.getByRole('heading', { level: 1, name: 'CM・OP・ED の検出' }),
  ).toBeVisible()
  await expect(item).toHaveAttribute('aria-current', 'page')
  await expect(text.right).toBeLessThanOrEqual(box.right - gap)
  await expect(name.scrollWidth).toBeLessThanOrEqual(Math.ceil(text.width))
  await expect(box.height).toBe(beside.getBoundingClientRect().height)
}

export const ナビの名前が収まる: Story = {
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    await theNavNameFits(canvasElement)
  },
}

export const ナビの名前が名前の出る最も狭い幅でも収まる: Story = {
  parameters: { screen: { width: 901, height: 900 } },
  play: async ({ canvasElement }) => {
    await theNavNameFits(canvasElement)
  },
}

function boxOfTheWordsIn(element: Element): DOMRect {
  const words = element.ownerDocument.createRange()

  words.selectNodeContents(element.querySelector('label, .truncate') ?? element)

  return words.getBoundingClientRect()
}

function middleOf({ top, bottom }: DOMRect): number {
  return (top + bottom) / 2
}

async function everyLineBeginsAlike(note: Element): Promise<void> {
  const words = note.ownerDocument.createRange()

  words.selectNodeContents(note)

  const boxes = [...words.getClientRects()]
  const lines = new Map<number, number>()

  for (const { left, bottom } of boxes) {
    const line = Math.round(bottom)

    lines.set(line, Math.min(left, lines.get(line) ?? Infinity))
  }

  const [first, ...rest] = lines.values()

  for (const left of rest) {
    await expect(left).toBeCloseTo(first, 0)
  }
}

async function everyValueStandsBesideItsName(
  canvasElement: HTMLElement,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const page = canvasElement.ownerDocument.documentElement

  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)

  for (const row of [
    ...rowsIn(canvasElement, SKIPPABLE),
    ...rowsIn(canvasElement, LEARNING),
  ]) {
    const [named, said, under] = row.querySelectorAll('dt, dd')
    const [name, value] = [named, said].map(boxOfTheWordsIn)
    const beneath = under?.getBoundingClientRect()

    await expect(value.left).toBeGreaterThanOrEqual(name.right)
    await expect(Math.abs(middleOf(value) - middleOf(name))).toBeLessThan(1)
    await expect(value.right).toBeCloseTo(
      slotted(canvasElement, LEARNING).getBoundingClientRect().right - 16,
      0,
    )

    if (beneath) {
      await expect(beneath.top).toBeGreaterThanOrEqual(value.bottom)
      await everyLineBeginsAlike(under)
    }
  }
}

async function theTipFollowsTheName(
  canvasElement: HTMLElement,
  name: string,
): Promise<void> {
  const canvas = within(canvasElement)
  const tip = canvas.getByRole('img', { name: `${name}の説明` })
  const said = canvas.getByText(saying(name))
  const last = [...said.getClientRects()].at(-1)
  const at = tip.getBoundingClientRect()

  await expect(at.left).toBeGreaterThanOrEqual(last?.right ?? Infinity)
  await expect(at.left).toBeLessThan((last?.right ?? 0) + 12)
  await expect(middleOf(at)).toBeGreaterThan(last?.top ?? Infinity)
  await expect(middleOf(at)).toBeLessThan(last?.bottom ?? 0)
}

export const 狭い幅: Story = {
  args: { status: LEARNED_BOTH_IN_USE },
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    await everyValueStandsBesideItsName(canvasElement)
    await theTipFollowsTheName(canvasElement, UNSURE_BOTH)
  },
}

export const 狭い電話の幅: Story = {
  args: { status: LEARNED_BOTH_IN_USE },
  parameters: { screen: { width: 360, height: 800 } },
  play: async ({ canvasElement }) => {
    await everyValueStandsBesideItsName(canvasElement)
    await theTipFollowsTheName(canvasElement, UNSURE_BOTH)
  },
}

export const 狭い幅でEDだけ使っている: Story = {
  args: { status: LEARNED_ENDING_IN_USE },
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    await everyValueStandsBesideItsName(canvasElement)
    await theTipFollowsTheName(canvasElement, UNSURE_ENDING)
  },
}

export const 狭い幅で使うのをやめた: Story = {
  args: { status: LEARNED_ENDING_PAUSED },
  parameters: { screen: { width: 360, height: 800 } },
  play: async ({ canvasElement }) => {
    await everyValueStandsBesideItsName(canvasElement)
  },
}
