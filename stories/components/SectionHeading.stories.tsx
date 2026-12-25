import type { Meta, StoryObj } from '@storybook/nextjs'

import { PageHeading } from '@/components/vela/page-heading'
import { SectionHeading } from '@/components/vela/section-heading'
import { Surface } from '@/components/vela/surface'
import { Button } from '@/components/ui/button'
import {
  MarkCup,
  MarkDoubleCircle,
  MarkSlashes,
  MarkStar,
  PlusIcon,
} from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Components/見出しと文字/節の見出し',
  component: SectionHeading,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof SectionHeading>

export default meta
type Story = StoryObj<typeof meta>

export const 配色: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>配色</SectionHeading>
      <Surface className="mb-5">
        <p className="text-sub text-ink-2">
          <Sentences>
            セクション見出しの前に小さなマークを置き、後ろは破線の罫で埋める。
          </Sentences>
        </p>
      </Surface>
      <SectionHeading>触感</SectionHeading>
      <Surface className="mb-5">
        <p className="text-sub text-ink-2">
          <Sentences>同じ形を使い回さず、区画ごとに変える。</Sentences>
        </p>
      </Surface>
      <SectionHeading>装飾</SectionHeading>
      <Surface className="mb-5">
        <p className="text-sub text-ink-2">
          <Sentences>装飾は情報を持つものだけ。</Sentences>
        </p>
      </Surface>
      <SectionHeading>パステルの面</SectionHeading>
      <Surface>
        <p className="text-sub text-ink-2">
          <Sentences>区切りは実線一辺倒にしない。</Sentences>
        </p>
      </Surface>
    </div>
  ),
}

export const ページの見出し: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <PageHeading
        description="接続されたチューナーデバイスの一覧と稼働状態"
        action={
          <Button size="sm">
            <PlusIcon />
            チューナーを追加
          </Button>
        }
      >
        チューナー
      </PageHeading>
    </div>
  ),
}
