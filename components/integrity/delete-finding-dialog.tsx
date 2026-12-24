'use client'

import { useState, useTransition } from 'react'

import { signedOut } from '@/lib/signed-out'
import type { FindingDiscarded, IntegrityFinding } from '@/repository/integrity'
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
import { useHeldWhileClosing } from '@/hooks/useHeldWhileClosing'
import { Sentences } from '@/components/vela/sentences'

const SIGNED_OUT = signedOut('操作')

export function DeleteFindingDialog({
  finding,
  onOpenChange,
  onDelete,
}: {
  finding: IntegrityFinding | null
  onOpenChange: (open: boolean) => void
  onDelete: (findingId: string) => Promise<FindingDiscarded>
}) {
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const shown = useHeldWhileClosing(finding, () => setRefusal(undefined))

  const remove = (): void => {
    if (!finding) {
      return
    }

    startTransition(async () => {
      const result = await onDelete(finding.id)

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
    <AlertDialog open={finding !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>このファイルを削除します</AlertDialogTitle>
          {shown && (
            <AlertDialogDescription asChild>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left text-ui">
                <dt className="text-ink-2">ファイル</dt>
                <dd className="font-code break-all text-ink">{shown.path}</dd>
                <dt className="text-ink-2">保存先</dt>
                <dd className="font-code text-ink-2">{shown.root}</dd>
                <dt className="text-ink-2">サイズ</dt>
                <dd className="font-code text-ink-2">{shown.size}</dd>
                <dt className="text-ink-2">検出</dt>
                <dd className="font-code text-ink-2">{shown.noticedAt}</dd>
              </dl>
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <p className="flex items-center gap-2 rounded-md bg-coral-soft px-3.5 py-2.5 text-ui font-medium text-coral">
          <WarningIcon className="size-4 shrink-0" />
          <Sentences>元に戻せません。</Sentences>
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
