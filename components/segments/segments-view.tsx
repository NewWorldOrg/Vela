import {
  LEARNING_EXPLAINED,
  SKIPPABLE_EXPLAINED,
} from '@/lib/segment-detection'
import { SPEECH_MODEL_SLOT, THEME_LEARNING_SLOT } from '@/lib/segments-wording'
import { SPEECH_MODELS_EXPLAINED } from '@/lib/speech-models'
import type { SegmentStatus } from '@/repository/segment-status'
import type { Reading } from '@/repository/system'
import { Crumb, CrumbCurrent } from '@/components/vela/crumb'
import { PageHeading } from '@/components/vela/page-heading'
import { RowTip } from '@/components/vela/row-tip'
import { SectionHeading } from '@/components/vela/section-heading'
import {
  SKIPPABLE_RECORDINGS_SLOT,
  SkippableRecordingsPanel,
} from '@/components/segments/skippable-recordings-panel'
import {
  ThemeLearningPanel,
  type SettleSkipThreshold,
} from '@/components/segments/theme-learning-panel'
import {
  SpeechModelPanel,
  type ChooseSpeechModel,
} from '@/components/segments/speech-model-panel'
import { UnreadSurface } from '@/components/segments/unread-surface'

const SEGMENTS = 'CM・OP・ED の検出'

const SKIPPABLE = '飛ばすボタンが出る録画'

const SKIPPABLE_NAME = 'skippable-recordings-name'

const LEARNING = 'アニメの OP・ED の自動学習'

const LEARNING_NAME = 'theme-learning-name'

const SPEECH = 'CM の見分けに使う音声認識モデル'

const SPEECH_NAME = 'speech-model-name'

const LATER = 'mt-[calc(26rem/16)]'

export interface SegmentsActions {
  onSettleSkipThreshold: SettleSkipThreshold
  onChooseSpeechModel: ChooseSpeechModel
}

export function SegmentsView({
  status,
  actions,
}: {
  status: Reading<SegmentStatus>
  actions: SegmentsActions
}) {
  return (
    <>
      <Crumb>
        設定 / <CrumbCurrent>{SEGMENTS}</CrumbCurrent>
      </Crumb>
      <PageHeading>{SEGMENTS}</PageHeading>

      <section className="mt-5">
        <SectionHeading aria-labelledby={SKIPPABLE_NAME}>
          <span id={SKIPPABLE_NAME}>{SKIPPABLE}</span>
          <RowTip name={SKIPPABLE}>{SKIPPABLE_EXPLAINED}</RowTip>
        </SectionHeading>
        {status.state === 'ok' ? (
          <SkippableRecordingsPanel skippable={status.value.skippable} />
        ) : (
          <UnreadSurface slot={SKIPPABLE_RECORDINGS_SLOT} reading={status} />
        )}
      </section>

      <section className={LATER}>
        <SectionHeading aria-labelledby={LEARNING_NAME}>
          <span id={LEARNING_NAME}>{LEARNING}</span>
          <RowTip name={LEARNING}>{LEARNING_EXPLAINED}</RowTip>
        </SectionHeading>
        {status.state === 'ok' ? (
          <ThemeLearningPanel
            learning={status.value.learning}
            skipThreshold={status.value.skipThreshold}
            onSettleSkipThreshold={actions.onSettleSkipThreshold}
          />
        ) : (
          <UnreadSurface slot={THEME_LEARNING_SLOT} reading={status} />
        )}
      </section>

      <SpeechSection status={status} onChoose={actions.onChooseSpeechModel} />
    </>
  )
}

function SpeechSection({
  status,
  onChoose,
}: {
  status: Reading<SegmentStatus>
  onChoose: ChooseSpeechModel
}) {
  const speech = status.state === 'ok' ? status.value.speech : undefined

  if (status.state === 'ok' && !speech) {
    return null
  }

  return (
    <section className={LATER}>
      <SectionHeading aria-labelledby={SPEECH_NAME}>
        <span id={SPEECH_NAME}>{SPEECH}</span>
        <RowTip name={SPEECH}>{SPEECH_MODELS_EXPLAINED}</RowTip>
      </SectionHeading>
      {speech && (
        <SpeechModelPanel
          speech={speech}
          labelledBy={SPEECH_NAME}
          onChoose={onChoose}
        />
      )}
      {status.state !== 'ok' && (
        <UnreadSurface slot={SPEECH_MODEL_SLOT} reading={status} />
      )}
    </section>
  )
}
