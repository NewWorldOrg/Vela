'use client'

import { useOptimistic, useState, useTransition } from 'react'

import {
  hasFailed,
  isStillHearing,
  isStillMoving,
  speechModelRefusalOf,
  tabStopOf,
} from '@/lib/speech-models'
import { SPEECH_MODEL_SLOT } from '@/lib/segments-wording'
import type {
  SpeechModelId,
  SpeechModelStanding,
  SpeechModels,
  SpeechModelWrite,
} from '@/repository/speech-models'
import { RadioGroup } from '@/components/ui/radio-group'
import { InlineAlert } from '@/components/vela/inline-alert'
import { ReadAgain } from '@/components/vela/read-again'
import { SettingsGroup } from '@/components/vela/settings-group'
import {
  SpeechModelRow,
  type SpeechModelRowActions,
} from '@/components/segments/speech-model-row'

export interface SpeechModelActions extends SpeechModelRowActions {
  onChooseSpeechModel: (id: SpeechModelId) => Promise<SpeechModelWrite>
}

interface Refused {
  id: SpeechModelId
  message: string
  during?: SpeechModelStanding['state']
}

export function SpeechModelPanel({
  speech,
  labelledBy,
  actions,
}: {
  speech: SpeechModels
  labelledBy: string
  actions: SpeechModelActions
}) {
  const [chosen, showAsIf] = useOptimistic(speech.chosen)
  const [refused, setRefused] = useState<Refused>()
  const [pending, startTransition] = useTransition()
  const moving = isStillMoving(speech)
  const tabStop = tabStopOf({ ...speech, chosen })
  const standing = speech.models.find(({ id }) => id === refused?.id)?.standing
    .state

  if (refused && !pending && refused.during !== standing) {
    setRefused(refused.during ? undefined : { ...refused, during: standing })
  }

  const choose = (next: SpeechModelId) => {
    if (pending) {
      return
    }

    setRefused(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await actions.onChooseSpeechModel(next)

      if (result.state !== 'ok') {
        setRefused({
          id: next,
          message: speechModelRefusalOf(result.state, '保存'),
        })
      }
    })
  }

  return (
    <div aria-busy={pending}>
      {moving && <ReadAgain everyMs={5000} />}
      {!moving && (hasFailed(speech) || isStillHearing(speech)) && (
        <ReadAgain />
      )}
      <SettingsGroup data-slot={SPEECH_MODEL_SLOT} className="px-4">
        <RadioGroup
          aria-labelledby={labelledBy}
          value={chosen}
          aria-disabled={pending}
          tabIndex={-1}
          onValueChange={(next) => choose(next as SpeechModelId)}
          className="gap-0 aria-disabled:opacity-45 aria-disabled:**:cursor-not-allowed"
        >
          {speech.models.map((model) => (
            <SpeechModelRow
              key={model.id}
              model={model}
              chosen={speech.chosen}
              tabStop={model.id === tabStop}
              held={pending}
              actions={actions}
            />
          ))}
        </RadioGroup>
      </SettingsGroup>

      <span aria-live="polite">
        {refused && (
          <InlineAlert tone="warn" className="mt-3">
            {refused.message}
          </InlineAlert>
        )}
      </span>
    </div>
  )
}
