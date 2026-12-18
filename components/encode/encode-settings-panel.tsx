'use client'

import { useOptimistic, useState, useTransition, type ReactNode } from 'react'

import { EMPTY_VALUE } from '@/lib/empty-value'
import {
  ENCODER_LEFT_TO_THE_MACHINE,
  ENCODER_LEFT_TO_THE_MACHINE_LABEL,
  qualitySaying,
  type EncodeSettings,
  type EncodeSettingsDraft,
  type EncoderChoice,
} from '@/lib/encode-settings'
import {
  NOT_YET_IN_THIS_BUILD,
  shapeFor,
  wordFor,
} from '@/lib/not-yet-in-this-build'
import {
  NOT_YET_IN_THIS_BUILD_TERM,
  RECORDING_OUTCOME_TERMS,
} from '@/lib/state-terms'
import { signedOut } from '@/lib/signed-out'
import type { EncodeAutoRun, EncodeWrite } from '@/repository/encode'
import {
  CODEC_OPTIONS,
  DEINTERLACE_OPTIONS,
  ENCODER_LABEL,
  FEWEST_CORES,
  RESOLUTION_OPTIONS,
  type Deinterlace,
  type EncodeCodec,
  type EncodeResolution,
} from '@/repository/encode-terms'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'
import { SettingsGroup } from '@/components/vela/settings-group'

const SIGNED_OUT = signedOut('保存')

const RUNS_ITSELF = '自動実行'

const CODEC = 'コーデック'

const ENCODER = 'エンコーダ'

const RESOLUTION = '解像度'

const FRAME_RATE = 'フレームレート'

const MOST_CORES = '使用コア数の上限'

const SUBJECT = '対象'

const OUTPUT_ROOT = '置き場所'

const QUALITY = '画質'

const MEASURED = '測定'

const STILL_AS_DEPLOYED = '既定のまま'

const THE_DEFAULT = '既定'

const ID = {
  runsItself: 'encode-settings-runs-itself',
  codec: 'encode-settings-codec',
  encoder: 'encode-settings-encoder',
  resolution: 'encode-settings-resolution',
  frameRate: 'encode-settings-frame-rate',
  mostCores: 'encode-settings-most-cores',
  outputRoot: 'encode-settings-output-root',
}

const ROW =
  'flex min-h-14 items-center gap-4 border-b border-hair px-4 py-2 last:border-b-0'

const NAME =
  'min-w-0 flex-1 text-[calc(14.5rem/16)] leading-5 font-medium text-ink'

const VALUE = 'min-w-0 text-right text-body text-ink-2'

const HINT = 'text-sub tabular-nums text-ink-2'

interface Choice<V extends string> {
  value: V
  label: string
  disabled?: boolean
}

function subjectSaying(subject: EncodeAutoRun['subject']): string {
  if (subject.length === 0) {
    return NOT_YET_IN_THIS_BUILD
  }

  return subject
    .map(
      (one) =>
        shapeFor(RECORDING_OUTCOME_TERMS, one, NOT_YET_IN_THIS_BUILD_TERM)
          .label,
    )
    .join('・')
}

function ChoiceRow<V extends string>({
  id,
  name,
  value,
  choices,
  pending,
  hint,
  onChoose,
}: {
  id: string
  name: string
  value: V
  choices: Choice<V>[]
  pending: boolean
  hint?: ReactNode
  onChoose: (next: V) => void
}) {
  return (
    <div className={ROW}>
      <dt className={NAME}>
        <label htmlFor={id}>{name}</label>
      </dt>
      <dd className="flex min-w-0 items-center gap-3">
        {hint}
        <Select value={value} onValueChange={(next) => onChoose(next as V)}>
          <SelectTrigger
            id={id}
            size="sm"
            aria-disabled={pending}
            className="w-fit min-w-[calc(96rem/16)] tabular-nums aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-surface"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {choices.map((choice) => (
              <SelectItem
                key={choice.value}
                value={choice.value}
                disabled={choice.disabled}
                className="tabular-nums"
              >
                {choice.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </dd>
    </div>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <span data-slot="field-hint" className={HINT}>
      {children}
    </span>
  )
}

export function EncodeSettingsPanel({
  autoRun,
  settings,
  onSettle,
}: {
  autoRun: EncodeAutoRun
  settings: EncodeSettings
  onSettle: (draft: EncodeSettingsDraft) => Promise<EncodeWrite>
}) {
  const settled: EncodeSettingsDraft = {
    automatically: autoRun.automatically,
    mostCores: autoRun.mostCores,
    codec: settings.codec,
    encoder: settings.encoder,
    resolution: settings.resolution,
    deinterlace: settings.deinterlace,
    outputRoot: settings.outputRoot,
  }
  const [shown, showAsIf] = useOptimistic(
    settled,
    (_: EncodeSettingsDraft, next: EncodeSettingsDraft) => next,
  )
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const settle = (next: EncodeSettingsDraft) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onSettle(next)

      if (result.state === 'unauthenticated') {
        setRefusal(SIGNED_OUT)
      }

      if (result.state === 'rejected') {
        setRefusal(result.message)
      }
    })
  }

  const { offered, quality } = settings
  const codecs: Choice<EncodeCodec>[] = CODEC_OPTIONS.map((choice) => ({
    ...choice,
    disabled: !offered.codecs.includes(choice.value),
  }))
  const encoders: Choice<EncoderChoice>[] = [
    {
      value: ENCODER_LEFT_TO_THE_MACHINE,
      label: ENCODER_LEFT_TO_THE_MACHINE_LABEL,
    },
    ...offered.encoders.map((one) => ({
      value: one,
      label: wordFor(ENCODER_LABEL, one),
    })),
  ]
  const cores: Choice<string>[] = Array.from(
    { length: Math.max(autoRun.coresThisMachineHas - FEWEST_CORES + 1, 1) },
    (_, step) => String(FEWEST_CORES + step),
  ).map((count) => ({ value: count, label: count }))
  const leftToTheMachine = shown.encoder === ENCODER_LEFT_TO_THE_MACHINE
  const encoderInUse =
    shown.encoder === ENCODER_LEFT_TO_THE_MACHINE
      ? settings.encoderInUse
      : shown.encoder

  return (
    <div data-slot="encode-settings" aria-busy={pending}>
      <SettingsGroup>
        <dl>
          <div className={ROW}>
            <dt className={NAME}>
              <label htmlFor={ID.runsItself}>{RUNS_ITSELF}</label>
            </dt>
            <dd>
              <Switch
                id={ID.runsItself}
                checked={shown.automatically}
                aria-disabled={pending}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
                onCheckedChange={(next) =>
                  settle({ ...shown, automatically: next })
                }
              />
            </dd>
          </div>

          <ChoiceRow
            id={ID.codec}
            name={CODEC}
            value={shown.codec}
            choices={codecs}
            pending={pending}
            onChoose={(next) => settle({ ...shown, codec: next })}
          />

          <ChoiceRow
            id={ID.encoder}
            name={ENCODER}
            value={shown.encoder}
            choices={encoders}
            pending={pending}
            hint={
              leftToTheMachine && (
                <span data-slot="encoder-in-use" className={HINT}>
                  {wordFor(ENCODER_LABEL, settings.encoderInUse)}
                </span>
              )
            }
            onChoose={(next) => settle({ ...shown, encoder: next })}
          />

          <ChoiceRow<EncodeResolution>
            id={ID.resolution}
            name={RESOLUTION}
            value={shown.resolution}
            choices={RESOLUTION_OPTIONS}
            pending={pending}
            onChoose={(next) => settle({ ...shown, resolution: next })}
          />

          <ChoiceRow<Deinterlace>
            id={ID.frameRate}
            name={FRAME_RATE}
            value={shown.deinterlace}
            choices={DEINTERLACE_OPTIONS}
            pending={pending}
            onChoose={(next) => settle({ ...shown, deinterlace: next })}
          />

          <ChoiceRow
            id={ID.mostCores}
            name={MOST_CORES}
            value={String(shown.mostCores)}
            choices={cores}
            pending={pending}
            hint={
              !autoRun.stored && (
                <Hint>
                  {THE_DEFAULT} {autoRun.mostCores}
                </Hint>
              )
            }
            onChoose={(next) => settle({ ...shown, mostCores: Number(next) })}
          />

          <div className={ROW}>
            <dt className={NAME}>{SUBJECT}</dt>
            <dd className={VALUE}>{subjectSaying(autoRun.subject)}</dd>
          </div>

          {offered.outputRoots.length > 1 ? (
            <ChoiceRow
              id={ID.outputRoot}
              name={OUTPUT_ROOT}
              value={shown.outputRoot}
              choices={offered.outputRoots.map((root) => ({
                value: root,
                label: root,
              }))}
              pending={pending}
              onChoose={(next) => settle({ ...shown, outputRoot: next })}
            />
          ) : (
            <div className={ROW}>
              <dt className={NAME}>{OUTPUT_ROOT}</dt>
              <dd className={VALUE} data-slot="output-root">
                {settings.outputRoot || EMPTY_VALUE}
              </dd>
            </div>
          )}

          <div className={ROW}>
            <dt className={NAME}>{QUALITY}</dt>
            <dd
              data-slot="encode-quality"
              className="flex min-w-0 items-center gap-3"
            >
              <Hint>
                {quality.measuredAt
                  ? `${quality.measuredAt} ${MEASURED}`
                  : THE_DEFAULT}
              </Hint>
              <span className="text-body tabular-nums text-ink-2">
                {qualitySaying(quality, encoderInUse)}
              </span>
            </dd>
          </div>
        </dl>
      </SettingsGroup>

      <p className="mx-4 mt-2 text-note tabular-nums text-ink-2">
        {autoRun.stored && autoRun.updatedAt
          ? `${autoRun.updatedAt} 更新`
          : STILL_AS_DEPLOYED}
      </p>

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
