'use client'

import { useId, useState, useTransition, type FormEvent } from 'react'

import { REACHED_BY_A_KEYBOARD } from '@/lib/in-full'
import {
  SKIP_THRESHOLD_EXPLAINED,
  skipThresholdProblem,
  skipThresholdRefusalOf,
  skipThresholdToSend,
  thresholdOf,
} from '@/lib/segment-detection'
import { cn } from '@/lib/utils'
import type { SkipThreshold } from '@/repository/segment-status'
import type { SkipThresholdWrite } from '@/repository/segments'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { FieldError } from '@/components/vela/field'
import { InfoIcon } from '@/components/vela/icons'
import { Spinner } from '@/components/vela/spinner'
import { Surface } from '@/components/vela/surface'
import {
  VALUE_FACE,
  ValueRow,
  ValueRows,
} from '@/components/segments/value-rows'
import { SKIP_THRESHOLD_SLOT } from '@/lib/segments-wording'

const THRESHOLD = '閾値'

const THRESHOLD_EXPLAINED = `${THRESHOLD}の説明`

function ThresholdTip() {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip opensOnTap>
        <TooltipTrigger asChild>
          <span
            role="img"
            aria-label={THRESHOLD_EXPLAINED}
            tabIndex={0}
            className={cn(
              'inline-flex rounded-full text-ink-2',
              REACHED_BY_A_KEYBOARD,
            )}
          >
            <InfoIcon />
          </span>
        </TooltipTrigger>
        <TooltipContent>{SKIP_THRESHOLD_EXPLAINED}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export type SettleSkipThreshold = (
  threshold: number,
) => Promise<SkipThresholdWrite>

export function SkipThresholdPanel({
  threshold,
  onSettle,
}: {
  threshold: SkipThreshold
  onSettle: SettleSkipThreshold
}) {
  const [editing, setEditing] = useState(false)
  const [typed, setTyped] = useState('')
  const [checking, setChecking] = useState(false)
  const [refusal, setRefusal] = useState<string>()
  const [returned, setReturned] = useState(false)
  const [pending, startTransition] = useTransition()
  const id = useId()
  const errorId = `${id}-error`
  const said = (checking ? skipThresholdProblem(typed) : undefined) ?? refusal
  const { current } = threshold

  const edit = () => {
    setTyped(thresholdOf(current))
    setChecking(false)
    setRefusal(undefined)
    setEditing(true)
  }

  const leave = () => {
    setEditing(false)
    setChecking(false)
    setRefusal(undefined)
    setReturned(true)
  }

  const retype = (next: string) => {
    setTyped(next)
    setRefusal(undefined)
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!editing || pending) {
      return
    }

    setChecking(true)
    setRefusal(undefined)

    if (skipThresholdProblem(typed) !== undefined) {
      return
    }

    const next = skipThresholdToSend(typed)

    startTransition(async () => {
      const result = await onSettle(next)

      if (result.state === 'ok') {
        leave()

        return
      }

      setRefusal(skipThresholdRefusalOf(result.state))
    })
  }

  return (
    <Surface data-slot={SKIP_THRESHOLD_SLOT} className={VALUE_FACE}>
      <form noValidate onSubmit={save}>
        <div className="flex items-center gap-3">
          <ValueRows className="flex-1">
            <ValueRow
              name={
                <span className="inline-flex items-center gap-1.5">
                  {editing ? (
                    <label htmlFor={id}>{THRESHOLD}</label>
                  ) : (
                    THRESHOLD
                  )}
                  <ThresholdTip />
                </span>
              }
            >
              {editing ? (
                <span className="flex items-center font-sans">
                  <Input
                    id={id}
                    inputMode="decimal"
                    autoComplete="off"
                    autoFocus
                    areaClassName="w-[calc(110rem/16)]"
                    className="tabular-nums"
                    value={typed}
                    readOnly={pending}
                    aria-invalid={said ? true : undefined}
                    aria-describedby={said ? errorId : undefined}
                    onChange={(event) => retype(event.target.value)}
                  />
                </span>
              ) : (
                thresholdOf(current)
              )}
            </ValueRow>
          </ValueRows>
          {!editing && (
            <Button
              key="change"
              type="button"
              variant="tone"
              size="sm"
              autoFocus={returned}
              onClick={edit}
            >
              変更
            </Button>
          )}
        </div>
        <span aria-live="polite">
          {editing && said && (
            <FieldError id={errorId} className="mt-2.5">
              {said}
            </FieldError>
          )}
        </span>
        {editing && (
          <div className="mt-1 flex flex-wrap items-center justify-end gap-2.5 border-t border-hair pt-3 pb-1">
            <Button
              type="button"
              variant="tone"
              disabled={pending}
              onClick={leave}
            >
              キャンセル
            </Button>
            <Button type="submit" aria-disabled={pending}>
              {pending && <Spinner size="control" />}
              保存する
            </Button>
          </div>
        )}
      </form>
    </Surface>
  )
}
