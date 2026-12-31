'use client'

import { useId, useOptimistic, useState, useTransition } from 'react'

import {
  heardSoFarOf,
  isStillMoving,
  megabytesOf,
  percentDownloaded,
  SPEECH_MODEL,
  speechModelRefusalOf,
  whyNotDownloaded,
} from '@/lib/speech-models'
import { SPEECH_MODEL_SLOT } from '@/lib/segments-wording'
import type {
  SpeechModel,
  SpeechModelId,
  SpeechModels,
  SpeechModelWrite,
} from '@/repository/speech-models'
import { StateSay } from '@/components/recordings/state-say'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { InlineAlert } from '@/components/vela/inline-alert'
import { ProgressBar } from '@/components/vela/progress-bar'
import { RefreshTicker } from '@/components/vela/refresh-ticker'
import { Sentences } from '@/components/vela/sentences'
import { SettingsGroup } from '@/components/vela/settings-group'

export type ChooseSpeechModel = (id: SpeechModelId) => Promise<SpeechModelWrite>

export function SpeechModelPanel({
  speech,
  labelledBy,
  onChoose,
}: {
  speech: SpeechModels
  labelledBy: string
  onChoose: ChooseSpeechModel
}) {
  const [chosen, showAsIf] = useOptimistic(speech.chosen)
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const choose = (next: SpeechModelId) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onChoose(next)

      if (result.state !== 'ok') {
        setRefusal(speechModelRefusalOf(result.state))
      }
    })
  }

  return (
    <div aria-busy={pending}>
      <RefreshTicker active={isStillMoving(speech)} />
      <SettingsGroup data-slot={SPEECH_MODEL_SLOT} className="px-4 py-1.5">
        <RadioGroup
          aria-labelledby={labelledBy}
          value={chosen}
          onValueChange={(next) => choose(next as SpeechModelId)}
          className="gap-0"
        >
          {speech.models.map((model) => (
            <ModelRow
              key={model.id}
              model={model}
              onTryAgain={() => choose(model.id)}
            />
          ))}
        </RadioGroup>
      </SettingsGroup>

      <span aria-live="polite">
        {refusal && (
          <InlineAlert tone="warn" className="mt-3">
            {refusal}
          </InlineAlert>
        )}
      </span>
    </div>
  )
}

function ModelRow({
  model,
  onTryAgain,
}: {
  model: SpeechModel
  onTryAgain: () => void
}) {
  const id = useId()
  const { name, maker, accuracy, time } = SPEECH_MODEL[model.id]
  const { standing } = model
  const heardSoFar = heardSoFarOf(standing)

  return (
    <div className="border-b border-hair py-2.5 last:border-b-0">
      <div className="flex min-h-6 items-center gap-3">
        <RadioGroupItem
          id={id}
          value={model.id}
          aria-describedby={`${id}-by`}
        />
        <label
          htmlFor={id}
          className="min-w-0 flex-1 cursor-pointer text-[calc(14.5rem/16)] leading-5 font-medium text-ink"
        >
          {name}
        </label>
        <Standing model={model} />
      </div>
      <p
        id={`${id}-by`}
        className="ml-[calc(30rem/16)] flex flex-wrap gap-x-3 text-sub tabular-nums text-ink-2"
      >
        <span className="whitespace-nowrap">{`聞き取りの正確さ ${accuracy}`}</span>
        <span className="whitespace-nowrap">{`時間 ${time}`}</span>
        <span className="whitespace-nowrap">{`ダウンロード ${megabytesOf(model.bytes)}`}</span>
        <span className="whitespace-nowrap">{maker}</span>
      </p>

      {standing.state === 'downloading' && (
        <ProgressBar
          value={percentDownloaded(standing.received, model.bytes)}
          label={`${name} のダウンロード`}
          className="mt-2 ml-[calc(30rem/16)]"
        />
      )}
      {heardSoFar && (
        <p className="mt-1 ml-[calc(30rem/16)] text-sub tabular-nums text-ink">
          {heardSoFar}
        </p>
      )}
      {standing.state === 'failed' && (
        <div className="mt-1 ml-[calc(30rem/16)] flex items-center justify-between gap-3 text-sub tabular-nums text-ink">
          <div className="min-w-0">
            <Sentences>{whyNotDownloaded(standing)}</Sentences>
          </div>
          <Button size="sm" onClick={onTryAgain}>
            再試行
          </Button>
        </div>
      )}
    </div>
  )
}

function Standing({ model: { standing, bytes } }: { model: SpeechModel }) {
  switch (standing.state) {
    case 'inUse':
      return (
        <StateSay tone="ok" bold>
          使用中
        </StateSay>
      )
    case 'downloading':
      return (
        <StateSay tone="info" className="tabular-nums">
          {`ダウンロード中 ${percentDownloaded(standing.received, bytes)}%`}
        </StateSay>
      )
    case 'failed':
      return (
        <StateSay tone="err" bold>
          ダウンロード失敗
        </StateSay>
      )
    default:
      return null
  }
}
