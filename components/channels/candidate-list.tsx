'use client'

import { useState, useTransition } from 'react'

import type {
  CandidateRow,
  CandidateTuning,
  WriteResult,
} from '@/repository/services'
import { signedOut } from '@/lib/signed-out'
import { CANDIDATE_UNLOCKED_TERM } from '@/lib/state-terms'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ActionRow } from '@/components/vela/action-row'
import { InlineAlert } from '@/components/vela/inline-alert'
import {
  CheckIcon,
  PlusIcon,
  TrashIcon,
  WarningIcon,
} from '@/components/vela/icons'
import { ProgressBar } from '@/components/vela/progress-bar'
import { AddCandidateDialog } from '@/components/channels/add-candidate-dialog'
import { TermTip } from '@/components/vela/term-tip'
import { useHeldWhileClosing } from '@/hooks/useHeldWhileClosing'
import { Sentences } from '@/components/vela/sentences'

const RECEPTION_BADGE: Record<
  CandidateRow['reception'],
  { variant: 'ok' | 'err' | 'mute'; label: string }
> = {
  locked: { variant: 'ok', label: '受信可' },
  unlocked: { variant: 'err', label: CANDIDATE_UNLOCKED_TERM.label },
  unread: { variant: 'mute', label: '未計測' },
}

const RECEPTION_WITHOUT_FIGURE: Record<CandidateRow['reception'], string> = {
  locked: '品質の数値はこのチューナーから取れません',
  unlocked: '同調しないため測定できていません',
  unread: 'まだ測定していません',
}

function ReceptionBadge({
  reception,
}: {
  reception: CandidateRow['reception']
}) {
  const badge = (
    <Badge variant={RECEPTION_BADGE[reception].variant}>
      {RECEPTION_BADGE[reception].label}
    </Badge>
  )

  if (reception !== 'unlocked') {
    return badge
  }

  return <TermTip term={CANDIDATE_UNLOCKED_TERM}>{badge}</TermTip>
}

function CandidateMeter({ candidate }: { candidate: CandidateRow }) {
  if (candidate.measurement === undefined) {
    return (
      <span className="w-[calc(280rem/16)] max-w-full text-sub text-ink-2">
        {RECEPTION_WITHOUT_FIGURE[candidate.reception]}
      </span>
    )
  }

  return (
    <span className="flex max-w-[calc(280rem/16)] flex-1 items-center gap-[calc(9rem/16)]">
      <ProgressBar
        value={candidate.measurement.percent}
        tone={candidate.measurement.tone}
        label={`${candidate.channel} ${candidate.measurement.value}`}
        className="h-1.5 flex-1"
      />
      <span className="w-16 text-right font-code text-sub tabular-nums text-ink-2">
        {candidate.measurement.value}
      </span>
    </span>
  )
}

function DeleteCandidateDialog({
  candidate,
  onOpenChange,
  onConfirm,
  pending,
}: {
  candidate: CandidateRow | null
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  pending: boolean
}) {
  const shown = useHeldWhileClosing(candidate)

  return (
    <AlertDialog open={candidate !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>この候補チャンネルを削除します</AlertDialogTitle>
          <AlertDialogDescription>
            {shown?.channel} を候補から外します。元に戻せません。
          </AlertDialogDescription>
        </AlertDialogHeader>
        {shown?.selected && (
          <p className="flex items-center gap-2 rounded-md bg-rec-soft px-3.5 py-2.5 text-ui font-medium text-rec-text">
            <WarningIcon className="size-4 shrink-0" />
            <Sentences>現在の選局先です。</Sentences>
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault()
              onConfirm()
            }}
          >
            <TrashIcon />
            削除する
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function CandidateList({
  serviceKey,
  serviceName,
  candidates,
  onSelect,
  onAdd,
  onDelete,
}: {
  serviceKey: string
  serviceName: string
  candidates: CandidateRow[]
  onSelect: (
    serviceKey: string,
    candidateChannelId: string,
  ) => Promise<WriteResult>
  onAdd: (serviceKey: string, tuning: CandidateTuning) => Promise<WriteResult>
  onDelete: (
    serviceKey: string,
    candidateChannelId: string,
  ) => Promise<WriteResult>
}) {
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<CandidateRow | null>(null)

  const toRefusal = (result: WriteResult, verb: string) =>
    result.state === 'unauthenticated'
      ? signedOut(verb)
      : result.state === 'rejected'
        ? result.message
        : undefined

  return (
    <>
      <p className="mb-[calc(9rem/16)] text-cap font-bold text-ink-2">
        候補チャンネル
      </p>
      {candidates.map((candidate) => (
        <div
          key={candidate.id}
          className={
            candidate.selected
              ? 'mb-1.5 flex flex-wrap items-center gap-4 rounded-md bg-accent-tint px-3.5 py-2.5'
              : 'mb-1.5 flex flex-wrap items-center gap-4 rounded-md bg-surface px-3.5 py-2.5'
          }
        >
          <span className="w-[calc(52rem/16)] font-code text-body font-medium tabular-nums">
            {candidate.channel}
          </span>
          <CandidateMeter candidate={candidate} />
          <ReceptionBadge reception={candidate.reception} />
          {candidate.needsRevalidation && (
            <Badge variant="warn" className="font-bold">
              要再検証
            </Badge>
          )}
          {candidate.rotation && (
            <Badge variant="warn" className="font-bold">
              {candidate.rotation.label}
            </Badge>
          )}
          <span className="font-code text-cap tabular-nums whitespace-nowrap text-ink-2">
            発見 {candidate.discovered} · 評価 {candidate.lastSeen}
            {candidate.rotation && ` · ${candidate.rotation.note}`}
          </span>
          <span className="ml-auto flex items-center gap-2">
            {candidate.selected && (
              <span className="inline-flex items-center gap-1.5 px-1 text-note font-semibold whitespace-nowrap text-acc-text">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-accent"
                />
                選択中
              </span>
            )}
            <ActionRow>
              {!candidate.selected && (
                <Button
                  variant="tone"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      setRefusal(undefined)
                      setRefusal(
                        toRefusal(
                          await onSelect(serviceKey, candidate.id),
                          '切り替え',
                        ),
                      )
                    })
                  }
                >
                  <CheckIcon />
                  切り替え
                </Button>
              )}
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                aria-label={`${candidate.channel} を候補から削除`}
                onClick={() => {
                  setRefusal(undefined)
                  setRemoving(candidate)
                }}
              >
                <TrashIcon />
                削除
              </Button>
            </ActionRow>
          </span>
        </div>
      ))}

      <Button
        size="sm"
        className="mt-1.5"
        disabled={pending}
        onClick={() => {
          setRefusal(undefined)
          setAdding(true)
        }}
      >
        <PlusIcon />
        候補チャンネルを手動追加
      </Button>

      <AddCandidateDialog
        serviceKey={serviceKey}
        serviceName={serviceName}
        open={adding}
        onOpenChange={setAdding}
        onAdd={onAdd}
      />

      <DeleteCandidateDialog
        candidate={removing}
        pending={pending}
        onOpenChange={(open) => !open && setRemoving(null)}
        onConfirm={() => {
          const target = removing

          if (target === null) {
            return
          }

          startTransition(async () => {
            const result = await onDelete(serviceKey, target.id)

            setRemoving(null)
            setRefusal(toRefusal(result, '削除'))
          })
        }}
      />

      <span aria-live="polite">
        {refusal && <InlineAlert tone="warn">{refusal}</InlineAlert>}
      </span>
    </>
  )
}
