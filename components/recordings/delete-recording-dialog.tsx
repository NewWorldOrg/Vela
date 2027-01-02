'use client'

import { EMPTY_VALUE } from '@/lib/empty-value'
import { useState, useTransition } from 'react'

import { formatBytes } from '@/lib/format'
import { signedOut } from '@/lib/signed-out'
import { diskSaid } from '@/lib/storage'
import type { Recording, RecordingDiscarded } from '@/repository/recordings'
import type { RecordingDisk } from '@/repository/storage'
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
import { InlineAlert } from '@/components/vela/inline-alert'
import { TrashIcon, WarningIcon } from '@/components/vela/icons'
import { FileMissingChip } from '@/components/recordings/file-missing-chip'
import { OutcomeChip } from '@/components/recordings/outcome-chip'
import { QualityChip } from '@/components/recordings/quality-chip'
import { WHEN_LABELS } from '@/lib/when-terms'
import { useHeldWhileClosing } from '@/hooks/useHeldWhileClosing'
import { Sentences } from '@/components/vela/sentences'

function observationOf(recording: Recording): string | undefined {
  return recording.fileMissing ? '実ファイルなし' : recording.sizeObservedAt
}

const SIGNED_OUT = signedOut('操作')

export function DeleteRecordingDialog({
  recording,
  disks,
  onOpenChange,
  onDelete,
}: {
  recording: Recording | null
  disks?: readonly RecordingDisk[]
  onOpenChange: (open: boolean) => void
  onDelete: (id: string) => Promise<RecordingDiscarded>
}) {
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const shown = useHeldWhileClosing(recording, () => setRefusal(undefined))

  const remove = (): void => {
    if (!recording) {
      return
    }

    startTransition(async () => {
      const result = await onDelete(recording.id)

      if (result.state === 'ok') {
        setRefusal(undefined)
        onOpenChange(false)

        return
      }

      setRefusal(
        result.state === 'unauthenticated' ? SIGNED_OUT : result.message,
      )
    })
  }

  return (
    <AlertDialog open={recording !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>この録画を削除します</AlertDialogTitle>
          {shown && (
            <AlertDialogDescription asChild>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left text-ui">
                <dt className="text-ink-2">番組</dt>
                <dd className="font-bold text-ink">{shown.title}</dd>
                <dt className="text-ink-2">チャンネル</dt>
                <dd className="text-ink-2">{shown.channel}</dd>
                <dt className="text-ink-2">{WHEN_LABELS.recorded}</dt>
                <dd className="font-code text-ink-2">{shown.recordedRange}</dd>
                <dt className="text-ink-2">サイズ</dt>
                <dd className="font-code text-ink-2">
                  {shown.sizeBytes == null
                    ? EMPTY_VALUE
                    : formatBytes(shown.sizeBytes)}
                  {observationOf(shown) && ` (${observationOf(shown)})`}
                </dd>
                <dt className="text-ink-2">結果と品質</dt>
                <dd>
                  <OutcomeChip recording={shown} />{' '}
                  {shown.fileMissing && <FileMissingChip />}{' '}
                  <QualityChip recording={shown} />
                </dd>
                <dt className="text-ink-2">ファイル</dt>
                <dd className="font-code text-ink-2">
                  {`${diskSaid(shown.disk, disks)}/${shown.fileName}`}
                </dd>
              </dl>
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <p className="flex items-start gap-2 rounded-md bg-coral-soft px-3.5 py-2.5 text-ui font-medium text-coral">
          <WarningIcon className="mt-0.5 size-4 shrink-0" />
          <Sentences>録画ファイルも削除されます。元に戻せません。</Sentences>
        </p>
        <span aria-live="polite">
          {refusal && <InlineAlert tone="warn">{refusal}</InlineAlert>}
        </span>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>キャンセル</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault()
              remove()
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
