'use client'

import {
  useId,
  useState,
  useTransition,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'

import {
  canBeChosen,
  heardSoFarOf,
  megabytesOf,
  percentDownloaded,
  pressOf,
  SPEECH_MODEL,
  speechModelRefusalOf,
  whyNotDownloaded,
  type SpeechModelAsked,
  type SpeechModelPress,
} from '@/lib/speech-models'
import type {
  SpeechModel,
  SpeechModelId,
  SpeechModelStanding,
  SpeechModelWrite,
} from '@/repository/speech-models'
import { useFocusLeftInTheList } from '@/hooks/useFocusLeftInTheList'
import { StateSay } from '@/components/recordings/state-say'
import { Button } from '@/components/ui/button'
import { RadioGroupItem } from '@/components/ui/radio-group'
import { InlineAlert } from '@/components/vela/inline-alert'
import { ProgressBar } from '@/components/vela/progress-bar'
import { Sentences } from '@/components/vela/sentences'
import { Spinner } from '@/components/vela/spinner'
import { RemoveModelDialog } from '@/components/segments/remove-model-dialog'

type AskOfAModel = (id: SpeechModelId) => Promise<SpeechModelWrite>

export interface SpeechModelRowActions {
  onDownloadSpeechModel: AskOfAModel
  onCallOffSpeechModel: AskOfAModel
  onRemoveSpeechModel: AskOfAModel
}

interface Refused {
  message: string
  during: SpeechModelStanding['state']
}

interface Press {
  word: string
  variant: 'process' | 'danger' | 'redo'
  named: (name: string) => string
}

const PRESS: Record<SpeechModelPress, Press> = {
  download: {
    word: 'ダウンロード',
    variant: 'process',
    named: (name) => `${name} をダウンロード`,
  },
  callOff: {
    word: '中止',
    variant: 'danger',
    named: (name) => `${name} のダウンロードを中止`,
  },
  tryAgain: {
    word: '再試行',
    variant: 'redo',
    named: (name) => `${name} のダウンロードを再試行`,
  },
  remove: {
    word: '削除',
    variant: 'danger',
    named: (name) => `${name} を削除`,
  },
}

function pressOnceWhileHeld(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault()
  }
}

export function SpeechModelRow({
  model,
  chosen,
  tabStop,
  held,
  actions,
}: {
  model: SpeechModel
  chosen: string
  tabStop: boolean
  held: boolean
  actions: SpeechModelRowActions
}) {
  const id = useId()
  const nameId = `${id}-name`
  const pressId = `${id}-press`
  const { name, maker, accuracy, time } = SPEECH_MODEL[model.id]
  const { standing } = model
  const [refused, setRefused] = useState<Refused>()
  const [removing, setRemoving] = useState(false)
  const [pending, startTransition] = useTransition()
  const leavesFocusToTheName = useFocusLeftInTheList<HTMLButtonElement>(nameId)
  const choosable = canBeChosen(model, chosen)
  const heardSoFar = heardSoFarOf(model, chosen)
  const offered = pressOf(model, chosen)
  const press = offered && PRESS[offered]

  if (refused && refused.during !== standing.state) {
    setRefused(undefined)
  }

  const ask = (write: AskOfAModel, asked: SpeechModelAsked) =>
    startTransition(async () => {
      const result = await write(model.id)

      if (result.state !== 'ok') {
        setRefused({
          message: speechModelRefusalOf(result.state, asked),
          during: standing.state,
        })
      }
    })

  const answer = ({ detail }: MouseEvent) => {
    if (held || pending || detail > 1) {
      return
    }

    setRefused(undefined)

    switch (offered) {
      case 'remove':
        return setRemoving(true)
      case 'callOff':
        return ask(actions.onCallOffSpeechModel, '中止')
      default:
        return ask(actions.onDownloadSpeechModel, 'ダウンロード')
    }
  }

  const leaveFocusInTheRow = (event: Event) => {
    event.preventDefault()
    ;(
      document.getElementById(pressId) ?? document.getElementById(nameId)
    )?.focus({ preventScroll: true })
  }

  return (
    <div
      data-slot="speech-model-row"
      className="@container/line border-b border-hair last:border-b-0"
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pt-3 pb-2.5 @[36rem]/line:grid-cols-[auto_minmax(0,1fr)_calc(244rem/16)] @[36rem]/line:pb-1">
        <RadioGroupItem
          ref={choosable ? leavesFocusToTheName : undefined}
          id={id}
          value={model.id}
          disabled={!choosable}
          tabIndex={tabStop ? 0 : -1}
          aria-describedby={`${id}-by`}
          className="mt-px"
        />
        <div
          data-slot="speech-model-words"
          className="min-w-0 text-sub tabular-nums text-ink-2"
        >
          <label
            id={nameId}
            htmlFor={id}
            tabIndex={-1}
            data-off={choosable ? undefined : ''}
            className="block cursor-pointer rounded-xs text-[calc(14.5rem/16)] leading-5 font-medium text-ink outline-none focus-visible:shadow-ring data-off:cursor-not-allowed"
          >
            {name}
          </label>
          <p id={`${id}-by`} className="flex flex-wrap gap-x-3">
            <span className="whitespace-nowrap">{`聞き取りの正確さ ${accuracy}`}</span>
            <span className="whitespace-nowrap">{`時間 ${time}`}</span>
            <span className="whitespace-nowrap">{`容量 ${megabytesOf(model.bytes)}`}</span>
            <span className="whitespace-nowrap">{maker}</span>
          </p>
          {heardSoFar && <p className="mt-1 text-ink">{heardSoFar}</p>}
          {standing.state === 'failed' && (
            <p className="mt-1 text-ink">
              <Sentences>{whyNotDownloaded(standing)}</Sentences>
            </p>
          )}
        </div>
        <div
          data-slot="speech-model-state"
          className="col-start-2 row-start-3 flex min-h-[calc(34*var(--px))] min-w-0 items-center justify-between gap-3 @[36rem]/line:col-start-3 @[36rem]/line:row-start-1 @[36rem]/line:justify-end"
        >
          <span
            aria-live={standing.state === 'downloading' ? 'off' : 'polite'}
            className="flex min-w-0"
          >
            <Standing model={model} />
          </span>
          {press && (
            <Button
              ref={leavesFocusToTheName}
              id={pressId}
              variant={press.variant}
              size="sm"
              aria-label={press.named(name)}
              aria-disabled={held || pending}
              className={held ? 'aria-disabled:opacity-100' : undefined}
              onClick={answer}
              onKeyDown={pressOnceWhileHeld}
            >
              {pending && <Spinner size="control" />}
              {press.word}
            </Button>
          )}
        </div>
        <div className="col-start-2 -col-end-1 row-start-2 flex h-3 items-center">
          {standing.state === 'downloading' && (
            <ProgressBar
              value={percentDownloaded(standing.received, model.bytes)}
              label={`${name} のダウンロード`}
              className="w-full"
            />
          )}
        </div>
        <span aria-live="polite" className="col-span-full">
          {refused && (
            <InlineAlert tone="warn" className="mt-2.5 @[36rem]/line:mb-1.5">
              {refused.message}
            </InlineAlert>
          )}
        </span>
      </div>
      <RemoveModelDialog
        name={name}
        open={removing}
        onOpenChange={setRemoving}
        onRemove={() => actions.onRemoveSpeechModel(model.id)}
        onCloseAutoFocus={leaveFocusInTheRow}
      />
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
    case 'ready':
      return <StateSay tone="ok">ダウンロード済み</StateSay>
    case 'checking':
      return <StateSay tone="info">確認中</StateSay>
    case 'waiting':
      return <StateSay>ダウンロード待ち</StateSay>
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
