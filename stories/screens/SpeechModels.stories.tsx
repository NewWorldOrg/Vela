import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  NOTHING_CAN_LISTEN,
  speechAs,
} from '@/repository/segment-status.fixtures'
import {
  KANARIA_DAMAGED,
  KANARIA_DOWNLOADING,
  KANARIA_HEARING_AGAIN,
  KANARIA_NOT_WRITTEN,
  KANARIA_OUT_OF_REACH,
  KANARIA_WITHOUT_ROOM,
  WHISPER_IN_USE,
} from '@/repository/speech-models.fixtures'
import type {
  SpeechModelId,
  SpeechModelWrite,
} from '@/repository/speech-models'
import { SegmentsView } from '@/components/segments/segments-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheSettings } from '@/stories/frames'
import { linesTaken, plain, saying } from '@/stories/saying'

const chooseModel = fn<(id: SpeechModelId) => Promise<SpeechModelWrite>>(
  async () => ({ state: 'ok' }),
)

const ACTIONS = {
  onSettleSkipThreshold: async () => ({ state: 'ok' }) as const,
  onChooseSpeechModel: (id: SpeechModelId) => chooseModel(id),
}

const meta = {
  title: 'Screens/設定/録る/音声認識モデル',
  component: SegmentsView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/segments' },
    },
    layout: 'fullscreen',
  },
  args: { status: speechAs(WHISPER_IN_USE), actions: ACTIONS },
  decorators: [inTheSettings],
} satisfies Meta<typeof SegmentsView>

export default meta
type Story = StoryObj<typeof meta>

const HEADING = 'CM の見分けに使う音声認識モデル'

const WHISPER = 'Whisper large-v3-turbo'

const KANARIA = 'Kanaria'

function theModel(canvasElement: HTMLElement, name: string): HTMLElement {
  return within(canvasElement).getByRole('radio', { name })
}

function rowOf(canvasElement: HTMLElement, name: string): HTMLElement {
  const row = theModel(canvasElement, name).parentElement?.parentElement

  if (!row) {
    throw new Error(`no row is drawn for ${name}`)
  }

  return row
}

async function standsAs(
  canvasElement: HTMLElement,
  name: string,
  said: string | null,
): Promise<void> {
  const standing = rowOf(canvasElement, name).querySelector('[data-state-say]')

  await expect(standing && plain(standing.textContent)).toBe(said)
}

async function readsAgainAfter(ms: number, times: number): Promise<void> {
  const { refresh } = getRouter()
  const { now } = Date

  refresh.mockClear()
  Date.now = () => now() + ms
  document.dispatchEvent(new Event('visibilitychange'))
  Date.now = now
  await expect(refresh).toHaveBeenCalledTimes(times)
}

export const Whisperを使っている: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(
      within(canvasElement).getByRole('radiogroup', { name: HEADING }),
    ).toBeVisible()
    await expect(within(canvasElement).getAllByRole('radio')).toHaveLength(4)
    await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    await expect(theModel(canvasElement, WHISPER)).toHaveAccessibleDescription(
      /聞き取りの正確さ ふつう.*時間 長い.*ダウンロード 548 MB.*OpenAI（米国）/u,
    )
    await standsAs(canvasElement, WHISPER, '使用中')
    await standsAs(canvasElement, KANARIA, null)
    await expect(within(canvasElement).queryByRole('progressbar')).toBeNull()
    await readsAgainAfter(30_000, 0)
  },
}

export const Kanariaをダウンロードしている: Story = {
  args: { status: speechAs(KANARIA_DOWNLOADING) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(theModel(canvasElement, KANARIA)).toBeChecked()
    await standsAs(canvasElement, KANARIA, 'ダウンロード中 42%')
    await standsAs(canvasElement, WHISPER, '使用中')
    await expect(
      within(canvasElement).getByRole('progressbar', {
        name: 'Kanaria のダウンロード',
      }),
    ).toHaveAttribute('aria-valuenow', '42')
    await readsAgainAfter(5_000, 1)
  },
}

export const Kanariaで聞き取り直している: Story = {
  args: { status: speechAs(KANARIA_HEARING_AGAIN) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await standsAs(canvasElement, KANARIA, '使用中')
    await standsAs(canvasElement, WHISPER, null)
    await expect(
      within(rowOf(canvasElement, KANARIA)).getByText(
        saying('録画を聞き取り中（40 件中 12 件が済み）'),
      ),
    ).toBeVisible()
    await readsAgainAfter(5_000, 1)
  },
}

function failing(said: string): Story['play'] {
  return async ({ canvasElement }) => {
    chooseModel.mockClear()
    await afterTheArrival(canvasElement)
    await standsAs(canvasElement, KANARIA, 'ダウンロード失敗')
    await standsAs(canvasElement, WHISPER, '使用中')

    const row = within(rowOf(canvasElement, KANARIA))

    await expect(row.getByText(saying(said))).toBeVisible()
    await readsAgainAfter(5_000, 0)
    await readsAgainAfter(30_000, 1)
    await userEvent.click(row.getByRole('button', { name: '再試行' }))
    await waitFor(() => expect(chooseModel).toHaveBeenCalledWith('kanaria'))
    await expect(chooseModel).toHaveBeenCalledTimes(1)
  }
}

export const 空き容量が足りない: Story = {
  args: { status: speechAs(KANARIA_WITHOUT_ROOM) },
  play: failing('サーバーの空きが 120 MB 足りません。'),
}

export const ダウンロード元につながらない: Story = {
  args: { status: speechAs(KANARIA_OUT_OF_REACH) },
  play: failing('ダウンロード元につながりませんでした。'),
}

export const ダウンロードしたファイルが壊れていた: Story = {
  args: { status: speechAs(KANARIA_DAMAGED) },
  play: failing('ダウンロードしたファイルが壊れていました。'),
}

export const サーバーに保存できない: Story = {
  args: { status: speechAs(KANARIA_NOT_WRITTEN) },
  play: failing('サーバーに保存できませんでした。'),
}

export const 説明: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.hover(
      within(canvasElement).getByRole('img', { name: `${HEADING}の説明` }),
    )

    const tip = await screen.findByRole('tooltip')

    await expect(plain(tip.textContent)).toBe(
      'CM の前後の話し声を文字にして、CM かどうかを見分けています。替えると、ダウンロードが終わってから切り替わります。これまでの録画も聞き取り直します。まだ聞き取り直していない録画では、前のモデルの結果を使います。音声をサーバーの外へ送ることはありません。',
    )
    await expect(
      linesTaken(
        document.querySelector(
          '[data-slot="tooltip-content"] > [data-slot="sentences"]',
        ),
      ),
    ).toEqual([1, 1, 1, 1, 1])
  },
}

export const 名前を押して選ぶ: Story = {
  play: async ({ canvasElement }) => {
    chooseModel.mockClear()
    await afterTheArrival(canvasElement)
    await userEvent.click(within(canvasElement).getByText(KANARIA))
    await waitFor(() => expect(chooseModel).toHaveBeenCalledWith('kanaria'))
    await expect(chooseModel).toHaveBeenCalledTimes(1)
  },
}

const heldChoice = fn<(id: SpeechModelId) => Promise<SpeechModelWrite>>()

export const 保存を待つあいだ: Story = {
  args: {
    status: speechAs(KANARIA_HEARING_AGAIN),
    actions: {
      ...ACTIONS,
      onChooseSpeechModel: (id: SpeechModelId) => heldChoice(id),
    },
  },
  play: async ({ canvasElement }) => {
    const { promise, resolve } = Promise.withResolvers<SpeechModelWrite>()

    heldChoice.mockReset()
    heldChoice.mockReturnValue(promise)
    await afterTheArrival(canvasElement)

    const choices = within(canvasElement).getByRole('radiogroup')

    await expect(choices).toHaveAttribute('aria-disabled', 'false')
    await userEvent.click(theModel(canvasElement, WHISPER))
    await waitFor(() => expect(theModel(canvasElement, WHISPER)).toBeChecked())
    await expect(choices).toHaveAttribute('aria-disabled', 'true')
    await expect(getComputedStyle(choices).opacity).toBe('0.45')
    await expect(
      getComputedStyle(theModel(canvasElement, 'chibi-asr')).cursor,
    ).toBe('not-allowed')
    await expect(
      within(rowOf(canvasElement, KANARIA)).getByText(
        saying('録画を聞き取り中（40 件中 12 件が済み）'),
      ),
    ).toBeVisible()
    await userEvent.click(theModel(canvasElement, 'chibi-asr'))
    await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    await expect(heldChoice).toHaveBeenCalledTimes(1)

    resolve({ state: 'notSaved' })

    await waitFor(() => expect(theModel(canvasElement, KANARIA)).toBeChecked())
    await expect(choices).toHaveAttribute('aria-disabled', 'false')
    await expect(
      await within(canvasElement).findByText(
        saying(
          '保存できませんでした。時間をおいてからもう一度お試しください。',
        ),
      ),
    ).toBeVisible()
  },
}

export const 保存する前にサインインが切れた: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onChooseSpeechModel: async () => ({ state: 'unauthenticated' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(theModel(canvasElement, KANARIA))
    await expect(
      await within(canvasElement).findByText(
        saying('サインインが切れているため、保存できませんでした。'),
      ),
    ).toBeVisible()
  },
}

export const 聞き取れるモデルが無い: Story = {
  args: { status: NOTHING_CAN_LISTEN },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(
      within(canvasElement).queryByRole('heading', { name: HEADING }),
    ).toBeNull()
  },
}
