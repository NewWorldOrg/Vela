import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'

import type { FindingDiscarded, SweepWrite } from '@/repository/integrity'
import type { ThumbnailWrite } from '@/repository/recordings'
import {
  INTEGRITY_CLEAR_FIXTURE,
  INTEGRITY_FIXTURE,
  INTEGRITY_MORE_THAN_FIT_FIXTURE,
  INTEGRITY_THUMBNAIL_MISSING_FIXTURE,
} from '@/stories/fixtures/integrity'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { IntegrityView } from '@/components/integrity/integrity-view'
import { scrollsInsideWithItsHeaderHeld } from '@/stories/scrolls-inside'
import { inTheApp } from '@/stories/frames'
import {
  FROM_600,
  laysRowsAsATable,
  laysRowsAsCards,
  PHONE,
} from '@/stories/rows-as-cards'
import { saying } from '@/stories/saying'

const swept = async (): Promise<SweepWrite> => ({ state: 'ok', findings: 5 })

const thrownAway: string[] = []

async function throwing(findingId: string): Promise<FindingDiscarded> {
  thrownAway.push(findingId)

  return { state: 'ok' }
}

const redrawnFor: string[] = []

async function redrawing(recordingId: string): Promise<ThumbnailWrite> {
  redrawnFor.push(recordingId)

  return { state: 'ok', remake: 'drawn' }
}

const STILL_BEING_WRITTEN =
  'このファイルは書き込み中のため、削除できませんでした。'

const STRAY = INTEGRITY_FIXTURE.findings[0]

const TOO_SOON =
  '直前の整合性チェックから間がないため、実行できませんでした。次に実行できるのは 08/08 03:15 です。'

const tooSoon = async (): Promise<SweepWrite> => ({
  state: 'refused',
  message: TOO_SOON,
})

const meta = {
  title: 'Screens/設定/管理/整合性チェック',
  component: IntegrityView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/integrity' },
    },
    layout: 'fullscreen',
  },
  args: { onRun: swept, onDelete: throwing, onRemake: redrawing },
  decorators: [inTheApp],
} satisfies Meta<typeof IntegrityView>

export default meta
type Story = StoryObj<typeof meta>

export const 食い違いあり: Story = {
  args: { result: INTEGRITY_FIXTURE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    thrownAway.length = 0

    await expect(canvas.getAllByRole('button', { name: '削除' })).toHaveLength(
      1,
    )
    await expect(
      within(
        canvas.getByRole('row', { name: /recording-4790\.m2ts/ }),
      ).queryByRole('button', { name: '削除' }),
    ).toBeNull()

    await userEvent.click(
      within(canvas.getByRole('row', { name: /recording-4812/ })).getByRole(
        'button',
        { name: '削除' },
      ),
    )

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await expect(dialog.getByText(STRAY.path)).toBeVisible()
    await expect(thrownAway).toEqual([])

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(thrownAway).toEqual([STRAY.id]))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  },
}

export const 削除を断られたとき: Story = {
  args: {
    result: INTEGRITY_FIXTURE,
    onDelete: async (): Promise<FindingDiscarded> => ({
      state: 'rejected',
      message: STILL_BEING_WRITTEN,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '削除' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await expect(
      await dialog.findByText(saying(STILL_BEING_WRITTEN)),
    ).toBeVisible()
    await expect(screen.getByRole('alertdialog')).toBeVisible()
  },
}

export const 食い違いなし: Story = { args: { result: INTEGRITY_CLEAR_FIXTURE } }

export const 保存先を読めない: Story = {
  args: {
    result: {
      ...INTEGRITY_FIXTURE,
      roots: [],
      storageProblem: '保存先の空き容量を読めませんでした。',
    },
  },
}

export const 届かないルートがある: Story = {
  args: {
    result: {
      ...INTEGRITY_FIXTURE,
      check: {
        ...INTEGRITY_FIXTURE.check!,
        rootsOutOfReach: 1,
        ledgerRowsInRootsOutOfReach: 8,
      },
    },
  },
}

export const 収まらないほどの食い違い: Story = {
  args: { result: INTEGRITY_MORE_THAN_FIT_FIXTURE },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, 'ファイル', {
      pageStays: true,
    })
  },
}

export const 保存先の空きは丸めて出す: Story = {
  args: { result: INTEGRITY_FIXTURE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('118.3 GB')).toBeVisible()
    await expect(canvas.getByText('448.4 GB')).toBeVisible()
    await expect(canvas.queryByText(/\d{10,} B/)).toBeNull()
  },
}

function SweepRefusedThenAStrayThrownAway() {
  const [result, setResult] = useState(INTEGRITY_FIXTURE)

  return (
    <IntegrityView
      result={result}
      onRun={tooSoon}
      onRemake={redrawing}
      onDelete={async (findingId): Promise<FindingDiscarded> => {
        setResult((held) => ({
          ...held,
          findings: held.findings.filter((one) => one.id !== findingId),
        }))

        return { state: 'ok' }
      }}
    />
  )
}

export const 断りは片付いたあとまで残らない: Story = {
  args: { result: INTEGRITY_FIXTURE },
  render: () => <SweepRefusedThenAStrayThrownAway />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: '整合性チェックを実行' }),
    )
    await expect(await canvas.findByText(saying(TOO_SOON))).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: '削除' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))

    await waitFor(() => expect(canvas.queryByText(saying(TOO_SOON))).toBeNull())
    await expect(
      canvas.getByText(saying(`${STRAY.path} を削除しました。`)),
    ).toBeVisible()
  },
}

export const サムネイルが無い: Story = {
  args: { result: INTEGRITY_THUMBNAIL_MISSING_FIXTURE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const missing = within(
      canvas.getByRole('row', { name: /recording-4755\.jpg/ }),
    )

    redrawnFor.length = 0

    await afterTheArrival(canvasElement)
    await expect(
      missing.getByText('サムネイルは作成済みだが画像ファイルがない'),
    ).toBeVisible()
    await expect(missing.queryByRole('button', { name: '削除' })).toBeNull()

    const redraw = missing.getByRole('button', { name: '再生成' })

    await expect(redraw).toHaveAttribute('data-size', 'sm')
    await expect(
      within(
        canvas.getByRole('row', { name: /recording-4812\.jpg/ }),
      ).queryByRole('button', { name: '再生成' }),
    ).toBeNull()

    await userEvent.click(redraw)

    await waitFor(() => expect(redrawnFor).toEqual(['4755']))
    await expect(
      await canvas.findByText(
        saying('recording-4755.jpg のサムネイルを再生成しました。'),
      ),
    ).toBeVisible()
  },
}

export const サムネイルを作り直せなかったとき: Story = {
  args: {
    result: INTEGRITY_THUMBNAIL_MISSING_FIXTURE,
    onRemake: async (): Promise<ThumbnailWrite> => ({
      state: 'ok',
      remake: 'outOfReach',
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '再生成' }))
    await expect(
      await canvas.findByText(
        saying(
          '録画ファイルに到達できないため、サムネイルを再生成できませんでした。',
        ),
      ),
    ).toBeVisible()
  },
}

export const 削除の形: Story = {
  args: { result: INTEGRITY_FIXTURE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const remove = canvas.getByRole('button', { name: '削除' })

    await expect(remove).toHaveAttribute('data-variant', 'danger')
    await expect(remove).toHaveAttribute('data-size', 'sm')
    await expect(remove.querySelector('svg')).not.toBeNull()
    await expect(remove.textContent).toContain('削除')

    const box = remove.getBoundingClientRect()

    await expect(Math.round(box.width)).toBeGreaterThan(Math.round(box.height))

    const reasons = canvas
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[1])

    await expect(reasons.length).toBeGreaterThan(1)

    for (const reason of reasons) {
      await expect(reason.querySelector('[data-slot="badge"]')).toBeNull()
      await expect(reason.textContent?.trim()).not.toBe('')
    }
  },
}

export const 指標タイルの面: Story = {
  args: { result: INTEGRITY_FIXTURE },
  play: async ({ canvasElement }) => {
    const tiles = [
      ...canvasElement.querySelectorAll<HTMLElement>(
        '[data-slot="metric-tile"]',
      ),
    ]

    await expect(tiles.length).toBeGreaterThan(3)

    const grounds = tiles.map((tile) => getComputedStyle(tile).backgroundColor)

    await expect(new Set(grounds).size).toBe(1)

    const behind = tiles[0].parentElement?.parentElement

    if (!behind) {
      throw new Error('the tiles are not on a card')
    }

    await expect(grounds[0]).not.toBe(getComputedStyle(behind).backgroundColor)
    await expect(grounds[0]).not.toBe('rgba(0, 0, 0, 0)')
  },
}

export const 狭い幅で収まらないほどの食い違い: Story = {
  args: { result: INTEGRITY_MORE_THAN_FIT_FIXTURE },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, 'ファイル', {
      pageStays: true,
    })
  },
}

export const 電話の幅では一行をカードに組む: Story = {
  args: 食い違いあり.args,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await laysRowsAsCards(canvasElement)
  },
}

export const 幅600pxからは表のまま: Story = {
  name: '幅600pxからは表のまま',
  args: 食い違いあり.args,
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await laysRowsAsATable(canvasElement)
  },
}
