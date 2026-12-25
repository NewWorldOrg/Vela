import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect } from 'storybook/test'

import { Surface } from '@/components/vela/surface'
import { Tile, TileMeta, TileTitle } from '@/components/vela/tile'
import { TintMetric, TintPanel } from '@/components/vela/tint-panel'
import { SectionHeading } from '@/components/vela/section-heading'
import { EmptyState } from '@/components/vela/empty-state'
import { Button } from '@/components/ui/button'
import { MarkCup, MarkPanel, MarkStar } from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Components/枠組み/面と空状態',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const 面: Story = {
  render: () => (
    <div className="mx-auto max-w-[720px] p-6">
      <SectionHeading>Surface(枠なしの面)</SectionHeading>
      <Surface>
        <h3 className="heading mb-0.5 text-ui">枠で囲わない情報のまとまり</h3>
        <p className="text-sub text-ink-2">
          <Sentences>ただの情報は面を敷くだけ。線も影も与えない。</Sentences>
        </p>
      </Surface>

      <SectionHeading className="mt-7">Tile(押せるタイル)</SectionHeading>
      <div className="flex flex-wrap gap-2.5">
        <Tile>
          <TileTitle>チューナー</TileTitle>
          <TileMeta>4 本 / 3 本 稼働</TileMeta>
        </Tile>
        <Tile>
          <TileTitle>今日の予約</TileTitle>
          <TileMeta>6 件</TileMeta>
        </Tile>
        <Tile disabled>
          <TileTitle>エンコード待ち</TileTitle>
          <TileMeta>取得できません</TileMeta>
        </Tile>
      </div>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          線と影を持つのは押せるものだけ。ポインタを載せると 1px
          持ち上がり、押すと沈む。
        </Sentences>
      </p>

      <SectionHeading className="mt-7">TintPanel(パステルの面)</SectionHeading>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-[9px]">
        <TintPanel tint="lavender">
          <TintMetric label="チューナー" value="3 / 4" unit="稼働中" />
        </TintPanel>
        <TintPanel tint="salmon">
          <TintMetric label="今日の予約" value="6" unit="件" />
        </TintPanel>
        <TintPanel tint="butter">
          <TintMetric label="録画" value="248" unit="本" />
        </TintPanel>
      </div>
    </div>
  ),
}

export const 空状態: Story = {
  render: () => (
    <div className="mx-auto grid max-w-[720px] gap-3 p-6 sm:grid-cols-2">
      <EmptyState action={<Button>スキャンを実行</Button>}>
        データがありません
      </EmptyState>
      <EmptyState action={<Button>チューナーを追加</Button>}>
        チューナーがまだ登録されていません。
        デバイスを接続すると、自動検出された候補がここに表示されます。
      </EmptyState>
      <EmptyState>条件に一致する録画はありません。</EmptyState>
      <EmptyState>予約はまだありません。</EmptyState>
    </div>
  ),
}

export const 空状態の四通り: Story = {
  render: () => (
    <div className="mx-auto grid max-w-[900px] gap-3 p-6 sm:grid-cols-2">
      <EmptyState />
      <EmptyState title="まだ録画がありません" />
      <EmptyState
        title="条件に合う録画がありません"
        action={
          <Button variant="tone" size="sm">
            条件を解除
          </Button>
        }
      />
      <EmptyState
        title="未完了の予約がありません"
        action={
          <Button variant="tone" size="sm">
            条件を解除
          </Button>
        }
      >
        放送が終わった予約は、すべての予約に残っています。
      </EmptyState>
    </div>
  ),
}

export const 列の中の空状態: Story = {
  render: () => (
    <div className="flex w-[900px] flex-col p-6">
      <EmptyState title="条件に合う録画がありません" className="max-w-[560px]">
        条件を解除すると、すべての録画が表示されます。
      </EmptyState>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const box = canvasElement.querySelector('[data-slot="empty-state"]')

    await expect(box?.getBoundingClientRect().width).toBe(560)
  },
}
