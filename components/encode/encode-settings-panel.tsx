'use client'

import { useOptimistic, useState, useTransition, type ReactNode } from 'react'

import { NOT_YET_IN_THIS_BUILD, wordFor } from '@/lib/not-yet-in-this-build'
import { REACHED_BY_A_KEYBOARD } from '@/lib/in-full'
import { signedOut } from '@/lib/signed-out'
import type {
  EncodeAutoRun,
  EncodeSettingsDraft,
  EncodeWrite,
} from '@/repository/encode'
import {
  CODEC_OPTIONS,
  DEINTERLACE_OPTIONS,
  ENCODER_CHOICE_LABEL,
  ENCODER_LABEL,
  FEWEST_CORES,
  NOWHERE_SETTLED_TERMS,
  RESOLUTION_OPTIONS,
  STATUS_LABEL,
  type Deinterlace,
  type EncodeCodec,
  type EncodeEncoder,
  type EncodeQualityState,
  type EncodeEncoderChoice,
  type EncodeResolution,
} from '@/repository/encode-terms'
import { cn } from '@/lib/utils'
import {
  fallingBehindSaying,
  isBeingMeasured,
  qualityReasonSaying,
} from '@/lib/encode'
import { EMPTY_VALUE } from '@/lib/empty-value'
import { StateSay } from '@/components/recordings/state-say'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { InfoIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { SettingsGroup } from '@/components/vela/settings-group'
import { TermTip } from '@/components/vela/term-tip'
import { Sentences } from '@/components/vela/sentences'

const SIGNED_OUT = signedOut('保存')

const RUNS_ITSELF = '自動実行'

const CODEC = 'コーデック'

const ENCODER = 'エンコーダ'

const RESOLUTION = '解像度'

const FRAME_RATE = 'フレームレート'

const MOST_CORES = '使用コア数の上限'

const OUTPUT_ROOT = '保存先'

const QUALITY = '画質'

const STILL_AS_DEPLOYED = '既定のまま'

const THE_DEFAULT = '既定'

const RUNS_ITSELF_EXPLAINED = '録画が終わったら、自動でエンコードします。'

const OUTPUT_ROOT_EXPLAINED = 'サーバーの設定で決まります。'

const QUALITY_EXPLAINED =
  '録画を使って、画質を保てる中でいちばん小さくなる値を自動で選びます。'

const MEASURED = '測定'

const WAITING_TO_BE_MEASURED = STATUS_LABEL.queued

const BEING_MEASURED = '測定中'

const CANNOT_BE_MEASURED = '測定できません'

const MEASUREMENT_FAILED = STATUS_LABEL.failed

const NOTHING_TO_MEASURE_WITH = '測定に使う録画がありません'

const MEASURE_AGAIN = '再測定'

const SIGNED_OUT_OF_MEASURING = signedOut('再測定')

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

const NAME_WITH_A_TIP = `${NAME} inline-flex items-center gap-1.5`

const VALUE = 'min-w-0 text-right text-body text-ink-2'

const HINT = 'text-sub tabular-nums text-ink-2'

interface Shown {
  automatically: boolean
  mostCores: number
  codec: EncodeCodec
  encoder: EncodeEncoderChoice
  resolution: EncodeResolution
  deinterlace: Deinterlace
  outputRoot?: string
}

type Change = Partial<Shown>

interface Choice<V extends string> {
  value: V
  label: string
  disabled?: boolean
}

function qualitySaying(
  autoRun: EncodeAutoRun,
  encoder: EncodeEncoder | undefined,
): string {
  if (encoder === undefined) {
    return EMPTY_VALUE
  }

  return encoder === 'software'
    ? `CRF ${autoRun.rateFactor}`
    : `QP ${autoRun.quantiser}`
}

function QualityStanding({
  state,
  measuredAt,
  held,
}: {
  state: EncodeQualityState
  measuredAt?: string
  held: boolean
}) {
  switch (state) {
    case 'measured':
      return (
        <Hint>
          {measuredAt} {MEASURED}
        </Hint>
      )
    case 'notMeasured':
      return <Hint>{THE_DEFAULT}</Hint>
    case 'waiting':
      return held ? (
        <StateSay tone="warn" bold>
          {CANNOT_BE_MEASURED}
        </StateSay>
      ) : (
        <StateSay tone="mute">{WAITING_TO_BE_MEASURED}</StateSay>
      )
    case 'measuring':
      return <StateSay tone="info">{BEING_MEASURED}</StateSay>
    case 'failed':
      return (
        <StateSay tone="err" bold>
          {MEASUREMENT_FAILED}
        </StateSay>
      )
    case 'noSample':
      return <Hint>{NOTHING_TO_MEASURE_WITH}</Hint>
    default:
      return <Hint>{NOT_YET_IN_THIS_BUILD}</Hint>
  }
}

function RowTip({ name, children }: { name: string; children: string }) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip opensOnTap>
        <TooltipTrigger asChild>
          <span
            role="img"
            aria-label={`${name}の説明`}
            tabIndex={0}
            className={cn(
              'inline-flex rounded-full text-ink-2',
              REACHED_BY_A_KEYBOARD,
            )}
          >
            <InfoIcon />
          </span>
        </TooltipTrigger>
        <TooltipContent>{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

function NowhereSettled() {
  const term = NOWHERE_SETTLED_TERMS.nothingIsDefined

  return (
    <TermTip term={term}>
      <StateSay tone="warn" bold>
        {term.label}
      </StateSay>
    </TermTip>
  )
}

function ChoiceRow<V extends string>({
  id,
  name,
  value,
  choices,
  pending,
  hint,
  tip,
  onChoose,
}: {
  id: string
  name: string
  tip?: string
  value: V | undefined
  choices: Choice<V>[]
  pending: boolean
  hint?: ReactNode
  onChoose: (next: V) => void
}) {
  return (
    <div className={ROW}>
      <dt className={NAME_WITH_A_TIP}>
        <label htmlFor={id}>{name}</label>
        {tip && <RowTip name={name}>{tip}</RowTip>}
      </dt>
      <dd className="flex min-w-0 items-center gap-3">
        {hint}
        <Select
          value={value ?? ''}
          disabled={pending}
          onValueChange={(next) => onChoose(next as V)}
        >
          <SelectTrigger
            id={id}
            size="sm"
            aria-disabled={pending}
            className="w-fit min-w-[calc(96rem/16)] tabular-nums aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-surface disabled:opacity-45"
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
      <Sentences>{children}</Sentences>
    </span>
  )
}

export function EncodeSettingsPanel({
  autoRun,
  onSettle,
  onMeasureAgain,
}: {
  autoRun: EncodeAutoRun
  onSettle: (draft: EncodeSettingsDraft) => Promise<EncodeWrite>
  onMeasureAgain: () => Promise<EncodeWrite>
}) {
  const settled: Shown = {
    automatically: autoRun.automatically,
    mostCores: autoRun.mostCores,
    codec: autoRun.codec,
    encoder: autoRun.encoder,
    resolution: autoRun.resolution,
    deinterlace: autoRun.deinterlace,
    outputRoot: autoRun.outputRoot,
  }
  const [shown, showAsIf] = useOptimistic(
    settled,
    (_: Shown, next: Shown) => next,
  )
  const [asked, showAsked] = useOptimistic(false, () => true)
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const settle = (change: Change) => {
    if (pending) {
      return
    }

    const next = { ...shown, ...change }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onSettle({
        automatically: next.automatically,
        mostCores: next.mostCores,
        ...change,
      })

      if (result.state === 'unauthenticated') {
        setRefusal(SIGNED_OUT)
      }

      if (result.state === 'rejected') {
        setRefusal(result.message)
      }
    })
  }

  const inUse =
    settled.encoder === 'auto' ? autoRun.resolvedEncoder : settled.encoder
  const standing: EncodeQualityState = asked ? 'waiting' : autoRun.quality.state
  const measures = inUse !== undefined && inUse !== 'software'
  const cannotAsk = pending || asked || isBeingMeasured(autoRun.quality)
  const why = asked
    ? undefined
    : qualityReasonSaying(autoRun.quality.state, autoRun.quality.reason)
  const shownWhy = inUse === undefined ? undefined : why
  const behind = fallingBehindSaying(autoRun.fallingBehind)

  const measureAgain = () => {
    if (cannotAsk) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsked(undefined)

      const result = await onMeasureAgain()

      if (result.state === 'unauthenticated') {
        setRefusal(SIGNED_OUT_OF_MEASURING)
      }

      if (result.state === 'rejected') {
        setRefusal(result.message)
      }
    })
  }

  const { choices } = autoRun
  const makes = (encoder: EncodeEncoderChoice, codec: EncodeCodec) =>
    choices.encoders
      .find((one) => one.encoder === encoder)
      ?.codecs.includes(codec) ?? false
  const codecs: Choice<EncodeCodec>[] = CODEC_OPTIONS.map((choice) => ({
    ...choice,
    disabled: !makes(shown.encoder, choice.value),
  }))
  const encoders: Choice<EncodeEncoderChoice>[] = choices.encoders.map(
    (one) => ({
      value: one.encoder,
      label: wordFor(ENCODER_CHOICE_LABEL, one.encoder),
    }),
  )
  const withACodecItMakes = (encoder: EncodeEncoderChoice): Change => {
    const made = choices.encoders.find((one) => one.encoder === encoder)?.codecs

    return made === undefined || made.length === 0 || made.includes(shown.codec)
      ? { encoder }
      : { encoder, codec: made[0] }
  }
  const cores: Choice<string>[] = Array.from(
    { length: Math.max(autoRun.coresThisMachineHas - FEWEST_CORES + 1, 1) },
    (_, step) => String(FEWEST_CORES + step),
  ).map((count) => ({ value: count, label: count }))
  const nowhere = autoRun.whereArtefactsGo === 'nothingIsDefined'
  const picksARoot =
    choices.outputRoots.length > 1 ||
    (nowhere && choices.outputRoots.length > 0)
  const rootShown =
    shown.outputRoot !== undefined &&
    choices.outputRoots.includes(shown.outputRoot)
      ? shown.outputRoot
      : undefined

  return (
    <div data-slot="encode-settings" aria-busy={pending}>
      <SettingsGroup>
        <dl>
          <div className={ROW}>
            <dt className={NAME_WITH_A_TIP}>
              <label htmlFor={ID.runsItself}>{RUNS_ITSELF}</label>
              <RowTip name={RUNS_ITSELF}>{RUNS_ITSELF_EXPLAINED}</RowTip>
            </dt>
            <dd>
              <Switch
                id={ID.runsItself}
                checked={shown.automatically}
                disabled={pending}
                aria-disabled={pending}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-45 disabled:opacity-45"
                onCheckedChange={(next) => settle({ automatically: next })}
              />
            </dd>
          </div>

          <ChoiceRow
            id={ID.codec}
            name={CODEC}
            value={shown.codec}
            choices={codecs}
            pending={pending}
            onChoose={(next) => settle({ codec: next })}
          />

          <ChoiceRow
            id={ID.encoder}
            name={ENCODER}
            value={shown.encoder}
            choices={encoders}
            pending={pending}
            hint={
              shown.encoder === 'auto' &&
              autoRun.resolvedEncoder && (
                <Hint>
                  <span data-slot="encoder-in-use">
                    {wordFor(ENCODER_LABEL, autoRun.resolvedEncoder)}
                  </span>
                </Hint>
              )
            }
            onChoose={(next) => settle(withACodecItMakes(next))}
          />

          <ChoiceRow<EncodeResolution>
            id={ID.resolution}
            name={RESOLUTION}
            value={shown.resolution}
            choices={RESOLUTION_OPTIONS}
            pending={pending}
            onChoose={(next) => settle({ resolution: next })}
          />

          <ChoiceRow<Deinterlace>
            id={ID.frameRate}
            name={FRAME_RATE}
            value={shown.deinterlace}
            choices={DEINTERLACE_OPTIONS}
            pending={pending}
            onChoose={(next) => settle({ deinterlace: next })}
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
            onChoose={(next) => settle({ mostCores: Number(next) })}
          />

          {picksARoot ? (
            <ChoiceRow
              id={ID.outputRoot}
              name={OUTPUT_ROOT}
              value={rootShown}
              choices={choices.outputRoots.map((root) => ({
                value: root,
                label: root,
              }))}
              pending={pending}
              hint={nowhere && <NowhereSettled />}
              tip={OUTPUT_ROOT_EXPLAINED}
              onChoose={(next) => settle({ outputRoot: next })}
            />
          ) : (
            <div className={ROW}>
              <dt className={NAME_WITH_A_TIP}>
                {OUTPUT_ROOT}
                <RowTip name={OUTPUT_ROOT}>{OUTPUT_ROOT_EXPLAINED}</RowTip>
              </dt>
              <dd className={VALUE} data-slot="where-artefacts-go">
                {nowhere ? <NowhereSettled /> : autoRun.outputRoot}
              </dd>
            </div>
          )}

          <div className={ROW}>
            <dt className={cn(NAME_WITH_A_TIP, 'min-w-fit whitespace-nowrap')}>
              {QUALITY}
              <RowTip name={QUALITY}>{QUALITY_EXPLAINED}</RowTip>
            </dt>
            <dd
              data-slot="encode-quality"
              className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1"
            >
              {inUse !== undefined && (
                <span data-slot="quality-standing" className="inline-flex">
                  <QualityStanding
                    state={standing}
                    measuredAt={autoRun.quality.measuredAt}
                    held={why !== undefined}
                  />
                </span>
              )}
              <span
                data-slot="quality-value"
                className="text-body tabular-nums text-ink-2"
              >
                {qualitySaying(autoRun, inUse)}
              </span>
              {measures && (
                <Button
                  variant="tone"
                  size="sm"
                  aria-disabled={cannotAsk}
                  className="aria-disabled:cursor-not-allowed"
                  onClick={measureAgain}
                >
                  {MEASURE_AGAIN}
                </Button>
              )}
            </dd>
          </div>
        </dl>
      </SettingsGroup>

      {!autoRun.stored && (
        <p className="mx-4 mt-2 text-note text-ink-2">{STILL_AS_DEPLOYED}</p>
      )}

      {shownWhy && (
        <InlineAlert
          data-slot="quality-reason"
          tone={autoRun.quality.state === 'failed' ? 'danger' : 'warn'}
          className="mt-3"
        >
          {shownWhy}
        </InlineAlert>
      )}

      {behind && (
        <InlineAlert
          data-slot="encode-falling-behind"
          tone="warn"
          className="mt-3"
        >
          {behind}
        </InlineAlert>
      )}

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
