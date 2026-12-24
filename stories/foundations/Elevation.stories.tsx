import type { Meta, StoryObj } from '@storybook/nextjs'

import { Button } from '@/components/ui/button'
import { Surface } from '@/components/vela/surface'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Foundations/面と影',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const 一覧: Story = {
  render: () => (
    <div className="mx-auto grid max-w-[760px] gap-6 px-10 py-8">
      <Surface>
        <h2 className="heading text-heading">面</h2>
        <p className="mt-1 text-body text-ink-2">
          <Sentences>まとまりは面の濃淡で分け、枠も影も付けない。</Sentences>
        </p>
      </Surface>
      <div className="flex flex-wrap items-center gap-3">
        <Button>予約を追加</Button>
        <Button variant="tone">外部プレイヤーで再生</Button>
        <Button variant="tone">チューナーへ</Button>
      </div>
      <div className="w-fit rounded-lg bg-raised p-4 shadow-lift">
        <p className="text-body">
          <Sentences>浮くものだけが影を持つ。</Sentences>
        </p>
      </div>
    </div>
  ),
}
