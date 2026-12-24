import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, screen, userEvent, within } from 'storybook/test'

import {
  CANDIDATE_UNLOCKED_TERM,
  END_UNDECIDED_TERM,
  RECORDING_IN_PROGRESS_TERM,
  RECORDING_OUTCOME_TERMS,
  RESERVATION_RECEPTION_TERM,
  RESERVATION_STANDING_TERMS,
  type StateTerm,
} from '@/lib/state-terms'
import { STREAM_OUTCOME_LABEL } from '@/lib/collection'
import { Badge } from '@/components/ui/badge'
import { SectionHeading } from '@/components/vela/section-heading'
import { Surface } from '@/components/vela/surface'
import { ChipDot } from '@/components/vela/chip-dot'
import { StatusDot } from '@/components/vela/status-dot'
import { StatusText } from '@/components/vela/status-text'
import { RecordingInProgressChip } from '@/components/vela/recording-in-progress-chip'
import { MarkDots, MarkPill, SignalIcon } from '@/components/vela/icons'
import { TermTip } from '@/components/vela/term-tip'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Components/状態と知らせ/状態の表示',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const BASE: [string, string, string, string][] = [
  ['ok', '正常', '受信・録画が期待どおりに動作している', 'accent'],
  ['warn', '警告', '動作は継続しているが品質・条件が低下している', 'warn'],
  ['err', '異常', '受信不能・録画失敗など、対応が必要', 'rec'],
  ['off', '停止', '無効化済みの状態。エラーではない', 'ink-3'],
]

export const 点と文字: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>ドット+テキスト(基本形)</SectionHeading>
      <Surface className="py-0.5">
        {BASE.map(([tone, label, desc, token]) => (
          <div
            key={tone}
            className="flex flex-wrap items-center gap-x-[11px] gap-y-1 border-b border-dashed border-line py-[11px] last:border-b-0"
          >
            <StatusDot tone={tone as 'ok' | 'warn' | 'err' | 'off'} />
            <b className="heading w-[3.4em] shrink-0 text-ui">{label}</b>
            <span className="min-w-0 flex-1 text-sub text-ink-2">
              <Sentences>{desc}</Sentences>
            </span>
            <span className="shrink-0 rounded-full bg-surface-2 px-2.5 font-code text-micro text-ink-2">
              {token}
            </span>
          </div>
        ))}
      </Surface>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          重要な状態も点滅させず、静的な色+形で示す。ドット径 7px。
        </Sentences>
      </p>
    </div>
  ),
}

export const チップ: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>チップ型バッジ</SectionHeading>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="selected">選択中</Badge>
        <Badge variant="info">予約済み</Badge>
        <Badge variant="recording">
          <ChipDot />
          録画中
        </Badge>
        <Badge variant="warn">停止準備中</Badge>
        <Badge variant="warn">要確認</Badge>
        <Badge variant="warn">要再検証</Badge>
        <Badge variant="err">受信不可</Badge>
        <Badge variant="ok">受信可</Badge>
        <Badge variant="sky">{STREAM_OUTCOME_LABEL.basicOnly}</Badge>
        <Badge>ワンセグ</Badge>
        <Badge variant="mute">未計測</Badge>
      </div>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          うまくいっている状態は緑、失敗は赤、注意は琥珀、良し悪しを言わない状態は無彩。
        </Sentences>
      </p>

      <SectionHeading className="mt-7">
        区分チップ(TV / ワンセグ / データ)
      </SectionHeading>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui text-ink-2">TV</span>
        <span className="text-ui text-ink-2">ワンセグ</span>
        <span className="text-ui text-ink-2">データ</span>
      </div>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          区分は状態ではないため、文字は ink-2
          のまま。彩度を抑えた面色の差だけで識別する。
        </Sentences>
      </p>
    </div>
  ),
}

export const 録画中: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>録画中</SectionHeading>
      <div className="flex flex-wrap items-center gap-2">
        <RecordingInProgressChip />
        <RecordingInProgressChip mark="ledger" />
      </div>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          ライブラリ・予約一覧・録画詳細はこの一つを使う。録画詳細だけが台帳の印を伴う。
        </Sentences>
      </p>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const chips = canvas.getAllByText(RECORDING_IN_PROGRESS_TERM.label, {
      selector: '[data-slot="badge"]',
    })

    await expect(chips).toHaveLength(2)

    for (const chip of chips) {
      await expect(chip.closest('[data-slot="badge"]')).toHaveAttribute(
        'data-variant',
        'recording',
      )
    }

    await userEvent.hover(chips[0])
    await expect(await screen.findByRole('tooltip')).toHaveTextContent(
      RECORDING_IN_PROGRESS_TERM.explanation,
    )
  },
}

export const 適用例: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>適用例</SectionHeading>
      <p className="mb-0.5 text-sub text-ink-2">
        <Sentences>
          一覧の行ではドット+テキストを基本にし、チップは補助情報に限る。
        </Sentences>
      </p>
      <Surface className="py-0.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-dashed border-line py-3 text-ui">
          <span className="font-code tabular-nums">PX-Q3U4 #1</span>
          <StatusText tone="ok">受信中</StatusText>
          <Badge variant="recording">
            <ChipDot />
            録画中
          </Badge>
          <span className="ml-auto font-code text-sub whitespace-nowrap tabular-nums text-ink-2">
            CNR 32.4 dB
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 py-3 text-ui">
          <span className="font-medium">
            <span className="font-code tabular-nums">011</span> みなと総合1
          </span>
          <span className="text-ui text-ink-2">TV</span>
          <Badge variant="info">予約済み</Badge>
        </div>
      </Surface>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          チップは 11.5px / 999px 角丸。soft 面上の文字はコントラスト 4.5:1
          以上を維持する。
        </Sentences>
      </p>
    </div>
  ),
}

export const 状態バッジの説明: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>吹き出しの付く語</SectionHeading>
      <p className="mb-3 text-note leading-[1.7] text-ink-2">
        <Sentences>
          ここでの意味が普段の読みより狭い語にだけ付ける。自明な語には付けない。
        </Sentences>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {TIPPED.map(([key, term]) => (
          <TermTip key={key} term={term}>
            <Badge variant="outline">{term.label}</Badge>
          </TermTip>
        ))}
      </div>

      <SectionHeading className="mt-7">付けない語</SectionHeading>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="ok">受信可</Badge>
        <Badge variant="mute">未計測</Badge>
        <Badge variant="outline">未実施</Badge>
        <Badge variant="ok">良好</Badge>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const [, term] = TIPPED[0]

    await userEvent.hover(canvas.getByText(term.label))
    await expect(await screen.findByRole('tooltip')).toHaveTextContent(
      term.explanation,
    )

    await expect(
      canvas.getByText('受信可').closest('[data-slot="term-tip"]'),
    ).toBeNull()
  },
}

const TIPPED: [string, StateTerm][] = [
  ...Object.entries(RESERVATION_STANDING_TERMS),
  ['終了未定', END_UNDECIDED_TERM],
  ['受信不可(予約)', RESERVATION_RECEPTION_TERM],
  ['受信不可(候補ch)', CANDIDATE_UNLOCKED_TERM],
  ['完全', RECORDING_OUTCOME_TERMS.complete],
]
