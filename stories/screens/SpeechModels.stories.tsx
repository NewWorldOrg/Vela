import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import {
  NOTHING_CAN_LISTEN,
  speechAs,
} from '@/repository/segment-status.fixtures'
import {
  CHOSEN_MISSING,
  CHOSEN_OUT_OF_REACH,
  CHOSEN_OUT_OF_REACH_WHILE_ANOTHER_DOWNLOADS,
  CHOSEN_READY,
  KANARIA_ALMOST_DOWNLOADED,
  KANARIA_BEING_CHECKED,
  KANARIA_BEING_CHECKED_ALONE,
  KANARIA_DAMAGED,
  KANARIA_DOWNLOADING,
  KANARIA_HEARING_AGAIN,
  KANARIA_HEARING_AGAIN_WHILE_ANOTHER_DOWNLOADS,
  KANARIA_NOT_WRITTEN,
  KANARIA_OUT_OF_REACH,
  KANARIA_READY,
  KANARIA_WITHOUT_ROOM,
  THE_LONGEST_NAME_IN_EVERY_STATE,
  WHISPER_IN_USE,
} from '@/repository/speech-models.fixtures'
import type {
  SpeechModelId,
  SpeechModels,
  SpeechModelWrite,
} from '@/repository/speech-models'
import { SegmentsView } from '@/components/segments/segments-view'
import { SpeechModelPanel } from '@/components/segments/speech-model-panel'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheSettings } from '@/stories/frames'
import { linesTaken, plain, saying } from '@/stories/saying'

type Asked = (id: SpeechModelId) => Promise<SpeechModelWrite>

const DONE: SpeechModelWrite = { state: 'ok' }

const chooseModel = fn<Asked>(async () => DONE)

const download = fn<Asked>(async () => DONE)

const callOff = fn<Asked>(async () => DONE)

const remove = fn<Asked>(async () => DONE)

const ACTIONS = {
  onSettleSkipThreshold: async () => ({ state: 'ok' }) as const,
  onChooseSpeechModel: (id: SpeechModelId) => chooseModel(id),
  onDownloadSpeechModel: (id: SpeechModelId) => download(id),
  onCallOffSpeechModel: (id: SpeechModelId) => callOff(id),
  onRemoveSpeechModel: (id: SpeechModelId) => remove(id),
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
  beforeEach: () => {
    for (const asked of [chooseModel, download, callOff, remove]) {
      asked.mockClear()
    }
  },
} satisfies Meta<typeof SegmentsView>

export default meta
type Story = StoryObj<typeof meta>

const shown = fn<(speech: SpeechModels) => void>()

function Changing({ first }: { first: SpeechModels }) {
  const [speech, setSpeech] = useState(first)

  useEffect(() => {
    shown.mockImplementation(setSpeech)
  }, [])

  return <SegmentsView status={speechAs(speech)} actions={ACTIONS} />
}

const HEADING = 'CM の見分けに使う音声認識モデル'

const WHISPER = 'Whisper large-v3-turbo'

const KANARIA = 'Kanaria'

const PARAKEET = 'Parakeet 日本語版'

const CHIBI = 'chibi-asr'

const ROW = '[data-slot="speech-model-row"]'

function theModel(canvasElement: HTMLElement, name: string): HTMLElement {
  return within(canvasElement).getByRole('radio', { name })
}

function rowOf(canvasElement: HTMLElement, name: string): HTMLElement {
  const row = theModel(canvasElement, name).closest<HTMLElement>(ROW)

  if (!row) {
    throw new Error(`no row is drawn for ${name}`)
  }

  return row
}

function stateOf(row: HTMLElement): string | undefined {
  const standing = row.querySelector('[data-state-say]')

  return standing ? plain(standing.textContent) : undefined
}

function pressesOn(row: HTMLElement): (string | null)[][] {
  return within(row)
    .queryAllByRole('button')
    .map((press) => [
      press.textContent,
      press.getAttribute('aria-label'),
      press.getAttribute('data-variant'),
    ])
}

interface Row {
  says?: string
  offers?: [word: string, named: string, variant: string]
  choosable: boolean
}

const MISSING = (name: string): Row => ({
  offers: ['ダウンロード', `${name} をダウンロード`, 'process'],
  choosable: false,
})

const CALL_OFF = (name: string): Row['offers'] => [
  '中止',
  `${name} のダウンロードを中止`,
  'danger',
]

const READY = (name: string): Row => ({
  says: 'ダウンロード済み',
  offers: ['削除', `${name} を削除`, 'danger'],
  choosable: true,
})

const IN_USE: Row = { says: '使用中', choosable: true }

async function theRowsAre(
  canvasElement: HTMLElement,
  rows: Record<string, Row>,
): Promise<void> {
  for (const [name, { says, offers, choosable }] of Object.entries(rows)) {
    const row = rowOf(canvasElement, name)
    const radio = theModel(canvasElement, name)

    await expect(stateOf(row)).toBe(says)
    await expect(pressesOn(row)).toEqual(offers ? [offers] : [])
    await expect((radio as HTMLButtonElement).disabled).toBe(!choosable)
    await expect(getComputedStyle(within(row).getByText(name)).cursor).toBe(
      choosable ? 'pointer' : 'not-allowed',
    )
  }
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
      /聞き取りの正確さ ふつう.*時間 長い.*容量 548 MB.*OpenAI（米国）/u,
    )
    await theRowsAre(canvasElement, {
      [WHISPER]: IN_USE,
      [KANARIA]: MISSING(KANARIA),
      [PARAKEET]: MISSING(PARAKEET),
      [CHIBI]: MISSING(CHIBI),
    })
    await expect(within(canvasElement).queryByRole('progressbar')).toBeNull()
    await readsAgainAfter(30_000, 0)
  },
}

export const ダウンロードしている行と待っている行: Story = {
  args: { status: speechAs(KANARIA_DOWNLOADING) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    await theRowsAre(canvasElement, {
      [WHISPER]: IN_USE,
      [KANARIA]: {
        says: 'ダウンロード中 42%',
        offers: CALL_OFF(KANARIA),
        choosable: false,
      },
      [PARAKEET]: {
        says: 'ダウンロード待ち',
        offers: CALL_OFF(PARAKEET),
        choosable: false,
      },
      [CHIBI]: MISSING(CHIBI),
    })
    await expect(
      within(canvasElement)
        .getAllByRole('progressbar')
        .map((bar) => [
          bar.getAttribute('aria-label'),
          bar.getAttribute('aria-valuenow'),
        ]),
    ).toEqual([['Kanaria のダウンロード', '42']])
    await readsAgainAfter(5_000, 1)
  },
}

export const Kanariaをダウンロードした: Story = {
  args: { status: speechAs(KANARIA_READY) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theRowsAre(canvasElement, {
      [WHISPER]: IN_USE,
      [KANARIA]: READY(KANARIA),
      [PARAKEET]: MISSING(PARAKEET),
      [CHIBI]: MISSING(CHIBI),
    })
    await readsAgainAfter(30_000, 0)
  },
}

export const ダウンロードしたファイルを確かめている: Story = {
  args: { status: speechAs(KANARIA_BEING_CHECKED) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theRowsAre(canvasElement, {
      [KANARIA]: { says: '確認中', choosable: false },
      [PARAKEET]: {
        says: 'ダウンロード中 0%',
        offers: CALL_OFF(PARAKEET),
        choosable: false,
      },
    })
    await readsAgainAfter(5_000, 1)
  },
}

export const Kanariaで聞き取り直している: Story = {
  args: { status: speechAs(KANARIA_HEARING_AGAIN) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(theModel(canvasElement, KANARIA)).toBeChecked()
    await theRowsAre(canvasElement, {
      [WHISPER]: READY(WHISPER),
      [KANARIA]: IN_USE,
      [PARAKEET]: MISSING(PARAKEET),
      [CHIBI]: READY(CHIBI),
    })
    await expect(
      within(rowOf(canvasElement, KANARIA)).getByText(
        saying('録画を聞き取り中（40 件中 12 件が済み）'),
      ),
    ).toBeVisible()
    await readsAgainAfter(5_000, 0)
    await readsAgainAfter(30_000, 1)
  },
}

export const 聞き取り直しの途中でほかをダウンロードしている: Story = {
  args: { status: speechAs(KANARIA_HEARING_AGAIN_WHILE_ANOTHER_DOWNLOADS) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await readsAgainAfter(5_000, 1)
    await readsAgainAfter(30_000, 1)
  },
}

export const 選んでいるモデルがまだ無い: Story = {
  args: { status: speechAs(CHOSEN_MISSING) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    await theRowsAre(canvasElement, {
      [WHISPER]: { ...MISSING(WHISPER), choosable: true },
      [KANARIA]: MISSING(KANARIA),
    })
    await readsAgainAfter(5_000, 1)
  },
}

export const 選んでいるモデルは削除できない: Story = {
  args: { status: speechAs(CHOSEN_READY) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theRowsAre(canvasElement, {
      [WHISPER]: { says: 'ダウンロード済み', choosable: true },
    })
    await readsAgainAfter(30_000, 0)
  },
}

const FAILED_ON_KANARIA: Row = {
  says: 'ダウンロード失敗',
  offers: ['再試行', 'Kanaria のダウンロードを再試行', 'redo'],
  choosable: false,
}

function failing(said: string): Story['play'] {
  return async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await theRowsAre(canvasElement, {
      [WHISPER]: IN_USE,
      [KANARIA]: FAILED_ON_KANARIA,
    })

    const row = within(rowOf(canvasElement, KANARIA))

    await expect(row.getByText(saying(said))).toBeVisible()
    await readsAgainAfter(30_000, 0)
    await userEvent.click(row.getByRole('button'))
    await waitFor(() => expect(download).toHaveBeenCalledWith('kanaria'))
    await expect(download).toHaveBeenCalledTimes(1)
    await expect(chooseModel).not.toHaveBeenCalled()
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

export const 選んでいるモデルのダウンロードに失敗した: Story = {
  args: { status: speechAs(CHOSEN_OUT_OF_REACH) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(theModel(canvasElement, KANARIA)).toBeChecked()
    await theRowsAre(canvasElement, {
      [WHISPER]: IN_USE,
      [KANARIA]: { ...FAILED_ON_KANARIA, choosable: true },
    })
    await readsAgainAfter(5_000, 0)
    await readsAgainAfter(30_000, 1)
  },
}

export const 失敗したモデルの隣でほかをダウンロードしている: Story = {
  args: { status: speechAs(CHOSEN_OUT_OF_REACH_WHILE_ANOTHER_DOWNLOADS) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await readsAgainAfter(5_000, 1)
    await readsAgainAfter(30_000, 1)
  },
}

export const 説明: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.hover(
      within(canvasElement).getByRole('img', { name: `${HEADING}の説明` }),
    )

    const tip = await screen.findByRole('tooltip')

    await expect(plain(tip.textContent)).toBe(
      'CM の前後の話し声を文字にして、CM かどうかを見分けています。ダウンロードしたモデルから選べます。替えると、これまでの録画も聞き取り直します。まだ聞き取り直していない録画では、前のモデルの結果を使います。音声をサーバーの外へ送ることはありません。',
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
  args: { status: speechAs(KANARIA_READY) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(within(canvasElement).getByText(KANARIA))
    await waitFor(() => expect(chooseModel).toHaveBeenCalledWith('kanaria'))
    await expect(chooseModel).toHaveBeenCalledTimes(1)
  },
}

export const ダウンロードしていないモデルは選べない: Story = {
  args: { status: speechAs(KANARIA_DOWNLOADING) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    for (const name of [KANARIA, PARAKEET, CHIBI]) {
      await userEvent.click(within(canvasElement).getByText(name))
    }

    await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    await expect(chooseModel).not.toHaveBeenCalled()
  },
}

export const ダウンロードを押してから中止する: Story = {
  render: () => <Changing first={WHISPER_IN_USE} />,
  play: async ({ canvasElement }) => {
    const { promise, resolve } = Promise.withResolvers<SpeechModelWrite>()

    download.mockReturnValueOnce(promise)
    await afterTheArrival(canvasElement)

    const row = within(rowOf(canvasElement, KANARIA))
    const start = row.getByRole('button', { name: 'Kanaria をダウンロード' })

    await userEvent.click(start)
    await waitFor(() => expect(start).toHaveAttribute('aria-disabled', 'true'))
    await userEvent.click(start)
    await expect(download).toHaveBeenCalledTimes(1)
    await expect(download).toHaveBeenCalledWith('kanaria')

    shown(KANARIA_DOWNLOADING)
    resolve(DONE)

    const stop = await row.findByRole('button', {
      name: 'Kanaria のダウンロードを中止',
    })

    await waitFor(() => expect(stop).toHaveAttribute('aria-disabled', 'false'))
    await expect(stop).toHaveFocus()
    await userEvent.click(stop)
    await waitFor(() => expect(callOff).toHaveBeenCalledWith('kanaria'))
    await expect(callOff).toHaveBeenCalledTimes(1)
    await expect(screen.queryByRole('alertdialog')).toBeNull()

    shown(KANARIA_BEING_CHECKED)
    await waitFor(() => expect(row.queryByRole('button')).toBeNull())
    await expect(row.getByText(KANARIA)).toHaveFocus()
  },
}

async function pressedTwice(press: HTMLElement, turned: string) {
  press.focus()
  fireEvent.click(press, { detail: 1 })
  await waitFor(() => expect(press).toHaveAccessibleName(turned))
  await waitFor(() => expect(press).toHaveAttribute('aria-disabled', 'false'))
  fireEvent.click(press, { detail: 2 })
}

export const ダウンロードの二度押しでは中止しない: Story = {
  render: () => <Changing first={WHISPER_IN_USE} />,
  play: async ({ canvasElement }) => {
    download.mockImplementationOnce(async () => {
      shown(KANARIA_DOWNLOADING)

      return DONE
    })
    await afterTheArrival(canvasElement)

    const press = within(rowOf(canvasElement, KANARIA)).getByRole('button')

    await pressedTwice(press, 'Kanaria のダウンロードを中止')
    await afterTheArrival(canvasElement)
    await expect(download).toHaveBeenCalledTimes(1)
    await expect(callOff).not.toHaveBeenCalled()

    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(callOff).toHaveBeenCalledTimes(1))
  },
}

export const Enterを押し続けても中止しない: Story = {
  args: { status: speechAs(KANARIA_DOWNLOADING) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const press = within(rowOf(canvasElement, KANARIA)).getByRole('button')

    await expect(fireEvent.keyDown(press, { key: 'Enter' })).toBe(true)
    await expect(fireEvent.keyDown(press, { key: 'Enter', repeat: true })).toBe(
      false,
    )
    await expect(fireEvent.keyDown(press, { key: 'Tab', repeat: true })).toBe(
      true,
    )
  },
}

export const 中止の二度押しではダウンロードし直さない: Story = {
  render: () => <Changing first={KANARIA_DOWNLOADING} />,
  play: async ({ canvasElement }) => {
    callOff.mockImplementationOnce(async () => {
      shown(WHISPER_IN_USE)

      return DONE
    })
    await afterTheArrival(canvasElement)

    const press = within(rowOf(canvasElement, KANARIA)).getByRole('button')

    await pressedTwice(press, 'Kanaria をダウンロード')
    await afterTheArrival(canvasElement)
    await expect(callOff).toHaveBeenCalledTimes(1)
    await expect(download).not.toHaveBeenCalled()

    await userEvent.keyboard(' ')
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1))
  },
}

async function pressedInVain(
  canvasElement: HTMLElement,
  press: string,
  said: string,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const row = within(rowOf(canvasElement, KANARIA))

  await userEvent.click(row.getByRole('button', { name: press }))
  await expect(await row.findByText(saying(said))).toBeVisible()
}

export const ダウンロードを始められなかった: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onDownloadSpeechModel: async () => ({ state: 'notSaved' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await pressedInVain(
      canvasElement,
      'Kanaria をダウンロード',
      'ダウンロードできませんでした。時間をおいてからもう一度お試しください。',
    )
  },
}

export const ダウンロードするモデルが見つからない: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onDownloadSpeechModel: async () => ({ state: 'notFound' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await pressedInVain(
      canvasElement,
      'Kanaria をダウンロード',
      'このモデルが見つからないため、ダウンロードできませんでした。',
    )
  },
}

export const 中止する前にサインインが切れた: Story = {
  args: {
    status: speechAs(KANARIA_DOWNLOADING),
    actions: {
      ...ACTIONS,
      onCallOffSpeechModel: async () => ({ state: 'unauthenticated' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await pressedInVain(
      canvasElement,
      'Kanaria のダウンロードを中止',
      'サインインが切れているため、中止できませんでした。',
    )
  },
}

const NOT_DOWNLOADED =
  'ダウンロードできませんでした。時間をおいてからもう一度お試しください。'

export const ダウンロードできなかった知らせは状態が進むと消える: Story = {
  render: () => <Changing first={WHISPER_IN_USE} />,
  play: async ({ canvasElement }) => {
    download.mockResolvedValueOnce({ state: 'notSaved' })
    await pressedInVain(canvasElement, 'Kanaria をダウンロード', NOT_DOWNLOADED)

    const row = within(rowOf(canvasElement, KANARIA))

    shown(KANARIA_DOWNLOADING)
    await expect(await row.findByText('ダウンロード中 42%')).toBeVisible()
    await expect(row.queryByText(saying(NOT_DOWNLOADED))).toBeNull()

    shown(WHISPER_IN_USE)
    await expect(
      await row.findByRole('button', { name: 'Kanaria をダウンロード' }),
    ).toBeVisible()
    await expect(row.queryByText(saying(NOT_DOWNLOADED))).toBeNull()
  },
}

export const 中止できなかった知らせは状態が進むまで残る: Story = {
  render: () => <Changing first={KANARIA_DOWNLOADING} />,
  play: async ({ canvasElement }) => {
    const said =
      '中止できませんでした。時間をおいてからもう一度お試しください。'

    callOff.mockResolvedValueOnce({ state: 'notSaved' })
    await pressedInVain(canvasElement, 'Kanaria のダウンロードを中止', said)

    const row = within(rowOf(canvasElement, KANARIA))

    shown(KANARIA_ALMOST_DOWNLOADED)
    await expect(await row.findByText('ダウンロード中 99%')).toBeVisible()
    await expect(row.getByText(saying(said))).toBeVisible()

    shown(KANARIA_BEING_CHECKED)
    await expect(await row.findByText('確認中')).toBeVisible()
    await expect(row.queryByText(saying(said))).toBeNull()
  },
}

const REMOVE_KANARIA = 'Kanaria を削除'

async function askedToRemove(canvasElement: HTMLElement) {
  await afterTheArrival(canvasElement)
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: REMOVE_KANARIA }),
  )

  return within(
    await screen.findByRole('alertdialog', { name: 'このモデルを削除します' }),
  )
}

export const 削除を確かめる: Story = {
  args: { status: speechAs(KANARIA_READY) },
  play: async ({ canvasElement }) => {
    const asked = await askedToRemove(canvasElement)

    await expect(asked.getByText(KANARIA)).toBeVisible()
    await expect(
      asked.getByText(saying('もう一度使うときは、ダウンロードし直します。')),
    ).toBeVisible()
    await expect(
      asked.getByRole('button', { name: 'キャンセル' }),
    ).toHaveFocus()
    await expect(
      asked.getByRole('button', { name: '削除する' }),
    ).toHaveAttribute('data-variant', 'danger')
    await expect(remove).not.toHaveBeenCalled()
  },
}

export const 削除をやめる: Story = {
  args: { status: speechAs(KANARIA_READY) },
  play: async ({ canvasElement }) => {
    const asked = await askedToRemove(canvasElement)

    await userEvent.click(asked.getByRole('button', { name: 'キャンセル' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await expect(
      within(canvasElement).getByRole('button', { name: REMOVE_KANARIA }),
    ).toHaveFocus()
    await expect(remove).not.toHaveBeenCalled()
  },
}

export const 削除する: Story = {
  render: () => <Changing first={KANARIA_READY} />,
  play: async ({ canvasElement }) => {
    const asked = await askedToRemove(canvasElement)

    await userEvent.click(asked.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith('kanaria'))
    await expect(remove).toHaveBeenCalledTimes(1)
    shown(WHISPER_IN_USE)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await expect(
      within(canvasElement).getByRole('button', {
        name: 'Kanaria をダウンロード',
      }),
    ).toHaveFocus()
  },
}

export const 削除を断られた: Story = {
  args: {
    status: speechAs(KANARIA_READY),
    actions: {
      ...ACTIONS,
      onRemoveSpeechModel: async () => ({ state: 'conflict' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const asked = await askedToRemove(canvasElement)

    await userEvent.click(asked.getByRole('button', { name: '削除する' }))
    await expect(
      await asked.findByText(
        saying(
          '削除できませんでした。使用中かダウンロード中になっていないかを確認してください。',
        ),
      ),
    ).toBeVisible()
    await expect(
      asked.getByRole('button', { name: '削除する' }),
    ).not.toBeDisabled()
  },
}

const NOT_REMOVED = saying(
  '削除できませんでした。使用中かダウンロード中になっていないかを確認してください。',
)

function theDialogStaysOpen(): Promise<void> {
  return expect(screen.getByRole('alertdialog')).toHaveAttribute(
    'data-state',
    'open',
  )
}

export const 削除の返事を待つあいだは閉じない: Story = {
  args: { status: speechAs(KANARIA_READY) },
  play: async ({ canvasElement }) => {
    const { promise, resolve } = Promise.withResolvers<SpeechModelWrite>()

    remove.mockReturnValueOnce(promise)

    const asked = await askedToRemove(canvasElement)
    const press = asked.getByRole('button', { name: '削除する' })

    await userEvent.click(press)
    await waitFor(() => expect(press).toBeDisabled())
    await userEvent.keyboard('{Escape}')
    await theDialogStaysOpen()
    await userEvent.click(
      document.querySelector('[data-slot="alert-dialog-overlay"]')!,
    )
    await theDialogStaysOpen()

    resolve({ state: 'conflict' })
    await expect(await asked.findByText(NOT_REMOVED)).toBeVisible()
    await waitFor(() => expect(press).not.toBeDisabled())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    const anew = await askedToRemove(canvasElement)

    await expect(anew.queryByText(NOT_REMOVED)).toBeNull()
    await expect(remove).toHaveBeenCalledTimes(1)
  },
}

const heldChoice = fn<Asked>()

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
    const start = within(canvasElement).getByRole('button', {
      name: 'Parakeet 日本語版 をダウンロード',
    })

    await expect(choices).toHaveAttribute('aria-disabled', 'false')
    await userEvent.click(theModel(canvasElement, WHISPER))
    await waitFor(() => expect(theModel(canvasElement, WHISPER)).toBeChecked())
    await expect(choices).toHaveAttribute('aria-disabled', 'true')
    await expect(getComputedStyle(choices).opacity).toBe('0.45')
    await expect(getComputedStyle(start).opacity).toBe('1')
    await expect(getComputedStyle(theModel(canvasElement, CHIBI)).cursor).toBe(
      'not-allowed',
    )
    await expect(
      within(rowOf(canvasElement, KANARIA)).getByText(
        saying('録画を聞き取り中（40 件中 12 件が済み）'),
      ),
    ).toBeVisible()
    await userEvent.click(theModel(canvasElement, CHIBI))
    await userEvent.click(start)
    await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    await expect(heldChoice).toHaveBeenCalledTimes(1)
    await expect(download).not.toHaveBeenCalled()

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

function choosingInVain(
  state: Exclude<SpeechModelWrite['state'], 'ok'>,
  said: string,
): Story {
  return {
    args: {
      status: speechAs(KANARIA_READY),
      actions: { ...ACTIONS, onChooseSpeechModel: async () => ({ state }) },
    },
    play: async ({ canvasElement }) => {
      await afterTheArrival(canvasElement)
      await userEvent.click(theModel(canvasElement, KANARIA))
      await expect(
        await within(canvasElement).findByText(saying(said)),
      ).toBeVisible()
      await expect(theModel(canvasElement, WHISPER)).toBeChecked()
    },
  }
}

export const 保存する前にサインインが切れた: Story = choosingInVain(
  'unauthenticated',
  'サインインが切れているため、保存できませんでした。',
)

export const 選んだモデルがまだ使えない: Story = choosingInVain(
  'conflict',
  '選んだモデルがまだ使えないため、保存できませんでした。',
)

export const 選べなかった知らせは状態が進むと消える: Story = {
  render: () => <Changing first={KANARIA_READY} />,
  play: async ({ canvasElement }) => {
    const said = saying(
      '選んだモデルがまだ使えないため、保存できませんでした。',
    )

    chooseModel.mockImplementationOnce(async () => {
      shown(KANARIA_BEING_CHECKED)

      return { state: 'conflict' }
    })
    await afterTheArrival(canvasElement)
    await userEvent.click(theModel(canvasElement, KANARIA))

    const row = within(rowOf(canvasElement, KANARIA))

    await expect(await row.findByText('確認中')).toBeVisible()
    await expect(within(canvasElement).getByText(said)).toBeVisible()

    shown(KANARIA_BEING_CHECKED_ALONE)
    await waitFor(() =>
      expect(stateOf(rowOf(canvasElement, PARAKEET))).toBeUndefined(),
    )
    await expect(within(canvasElement).getByText(said)).toBeVisible()

    shown(KANARIA_READY)
    await expect(await row.findByText('ダウンロード済み')).toBeVisible()
    await expect(within(canvasElement).queryByText(said)).toBeNull()
  },
}

export const 選べなくなったモデルのフォーカスは名前へ移る: Story = {
  render: () => <Changing first={KANARIA_READY} />,
  play: async ({ canvasElement }) => {
    chooseModel.mockImplementationOnce(async () => {
      shown(WHISPER_IN_USE)

      return { state: 'conflict' }
    })
    await afterTheArrival(canvasElement)

    const user = userEvent.setup()
    const radio = theModel(canvasElement, KANARIA)

    theModel(canvasElement, WHISPER).focus()
    await user.keyboard('{ArrowDown>}')
    await waitFor(() => expect(chooseModel).toHaveBeenCalledWith('kanaria'))
    await user.keyboard('{/ArrowDown}')
    await waitFor(() => expect(radio).toBeDisabled())
    await afterTheArrival(canvasElement)
    await expect(within(canvasElement).getByText(KANARIA)).toHaveFocus()
  },
}

function scrollerOf(element: HTMLElement): HTMLElement {
  const { parentElement } = element

  if (!parentElement) {
    throw new Error('nothing around the row scrolls')
  }

  return parentElement.scrollHeight > parentElement.clientHeight &&
    getComputedStyle(parentElement).overflowY !== 'visible'
    ? parentElement
    : scrollerOf(parentElement)
}

export const フォーカスが名前へ移っても画面は動かない: Story = {
  render: () => <Changing first={KANARIA_DOWNLOADING} />,
  parameters: { screen: { width: 390, height: 560 } },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = rowOf(canvasElement, KANARIA)
    const scroller = scrollerOf(row)

    within(row).getByRole('button').focus()
    await waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0))
    scroller.scrollTop = 0

    shown(KANARIA_BEING_CHECKED)
    await waitFor(() => expect(within(row).getByText(KANARIA)).toHaveFocus())
    await expect(scroller.scrollTop).toBe(0)
  },
}

export const ほかにあるフォーカスは動かさない: Story = {
  render: () => <Changing first={KANARIA_READY} />,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    theModel(canvasElement, WHISPER).focus()
    shown(WHISPER_IN_USE)
    await waitFor(() => expect(theModel(canvasElement, KANARIA)).toBeDisabled())
    await afterTheArrival(canvasElement)
    await expect(theModel(canvasElement, WHISPER)).toHaveFocus()
  },
}

export const キーボードで行き来できる: Story = {
  args: { status: speechAs(KANARIA_HEARING_AGAIN) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const button = (name: string) =>
      within(canvasElement).getByRole('button', { name })
    const stops = [
      button(`${WHISPER} を削除`),
      theModel(canvasElement, KANARIA),
      button(`${PARAKEET} をダウンロード`),
      button(`${CHIBI} を削除`),
    ]

    stops[0].focus()

    for (const stop of stops.slice(1)) {
      await userEvent.tab()
      await expect(stop).toHaveFocus()
    }

    for (const stop of stops.slice(0, -1).reverse()) {
      await userEvent.tab({ shift: true })
      await expect(stop).toHaveFocus()
    }

    await userEvent.tab({ shift: true })
    await expect(
      within(canvasElement).getByRole('radiogroup'),
    ).not.toContainElement(document.activeElement as HTMLElement)
  },
}

function slotted(row: HTMLElement, slot: string): HTMLElement {
  const found = row.querySelector<HTMLElement>(`[data-slot="${slot}"]`)

  if (!found) {
    throw new Error(`nothing is drawn as ${slot}`)
  }

  return found
}

function boxesIn(part: HTMLElement): DOMRect[] {
  return [...part.querySelectorAll('[data-state-say], button')].map((one) =>
    one.getBoundingClientRect(),
  )
}

function middleOf({ top, bottom }: DOMRect): number {
  return (top + bottom) / 2
}

async function theRowStandsInOrder(
  row: HTMLElement,
  stacked: boolean,
): Promise<void> {
  const words = slotted(row, 'speech-model-words').getBoundingClientRect()
  const beside = slotted(row, 'speech-model-state')
  const [first, second] = boxesIn(beside)
  const last = second ?? first
  const name = within(row).getByText(
    (_, element) => element?.tagName === 'LABEL',
  )
  const truncated = beside.querySelector('.truncate')

  await expect(name.getBoundingClientRect().height).toBe(20)
  await expect(last.right).toBeLessThanOrEqual(
    row.getBoundingClientRect().right + 0.5,
  )
  await expect(truncated?.scrollWidth ?? 0).toBeLessThanOrEqual(
    Math.ceil(truncated?.getBoundingClientRect().width ?? 0),
  )

  if (second) {
    await expect(first.right + 8).toBeLessThanOrEqual(second.left)
    await expect(middleOf(first)).toBeCloseTo(middleOf(second), 0)
  }

  if (stacked) {
    await expect(first.top).toBeGreaterThanOrEqual(words.bottom)
  } else {
    await expect(first.left).toBeGreaterThanOrEqual(words.right)
    await expect(middleOf(last)).toBeCloseTo(middleOf(words), 0)
  }
}

function EveryState() {
  return THE_LONGEST_NAME_IN_EVERY_STATE.map((speech, at) => (
    <section key={at} className="mb-5">
      <h2 id={`speech-models-${at}`}>{HEADING}</h2>
      <SpeechModelPanel
        speech={speech}
        labelledBy={`speech-models-${at}`}
        actions={ACTIONS}
      />
    </section>
  ))
}

const ONE_LINE_OF_REASON = 22

async function everyRowStandsInOrder(
  canvasElement: HTMLElement,
  stacked: boolean,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const page = canvasElement.ownerDocument.documentElement
  const rows = within(canvasElement)
    .getAllByRole('radio', { name: WHISPER })
    .map((radio) => radio.closest<HTMLElement>(ROW))
    .filter((row) => row !== null)

  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  await expect(rows.map(stateOf)).toEqual([
    undefined,
    'ダウンロード待ち',
    'ダウンロード中 100%',
    '確認中',
    'ダウンロード済み',
    '使用中',
    'ダウンロード失敗',
  ])

  for (const row of rows) {
    await theRowStandsInOrder(row, stacked)
  }

  const heights = rows.map((row) => row.getBoundingClientRect().height)
  const calm = heights[0]

  await expect(heights.map((height) => Math.round(height - calm))).toEqual([
    0,
    0,
    0,
    0,
    0,
    0,
    ONE_LINE_OF_REASON,
  ])
}

function inEveryState(width: number, stacked: boolean): Story {
  return {
    render: () => <EveryState />,
    parameters: { screen: { width, height: 900 } },
    play: async ({ canvasElement }) => {
      await everyRowStandsInOrder(canvasElement, stacked)
    },
  }
}

export const どの状態でも行が崩れない: Story = inEveryState(1440, false)

export const 狭い画面でも行が崩れない: Story = inEveryState(960, false)

export const タブレットの幅でも行が崩れない: Story = inEveryState(820, true)

export const 電話の幅でも行が崩れない: Story = inEveryState(390, true)

export const 狭い電話の幅でも行が崩れない: Story = inEveryState(360, true)

export const 電話の幅でダウンロードしている: Story = {
  args: { status: speechAs(KANARIA_DOWNLOADING) },
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = rowOf(canvasElement, KANARIA)
    const bar = within(row).getByRole('progressbar').getBoundingClientRect()
    const words = slotted(row, 'speech-model-words').getBoundingClientRect()

    await expect(bar.top).toBeGreaterThanOrEqual(words.bottom)
    await expect(bar.left).toBeCloseTo(words.left, 0)
    await expect(bar.right).toBeCloseTo(row.getBoundingClientRect().right, 0)
  },
}

export const 電話の幅でダウンロードした: Story = {
  args: { status: speechAs(KANARIA_READY) },
  parameters: { screen: { width: 390, height: 844 } },
}

export const 電話の幅で削除を確かめる: Story = {
  args: { status: speechAs(KANARIA_READY) },
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    await askedToRemove(canvasElement)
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
