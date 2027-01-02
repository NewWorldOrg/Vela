'use client'

import { useState, useTransition } from 'react'

import { speechModelRefusalOf } from '@/lib/speech-models'
import type { SpeechModelWrite } from '@/repository/speech-models'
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
import { TrashIcon } from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'
import { Spinner } from '@/components/vela/spinner'

export function RemoveModelDialog({
  name,
  open,
  onOpenChange,
  onRemove,
  onCloseAutoFocus,
}: {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onRemove: () => Promise<SpeechModelWrite>
  onCloseAutoFocus: (event: Event) => void
}) {
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const turn = (next: boolean) => {
    if (pending) {
      return
    }

    setRefusal(undefined)
    onOpenChange(next)
  }

  const remove = () =>
    startTransition(async () => {
      setRefusal(undefined)

      const result = await onRemove()

      if (result.state === 'ok') {
        onOpenChange(false)

        return
      }

      setRefusal(speechModelRefusalOf(result.state, '削除'))
    })

  return (
    <AlertDialog open={open} onOpenChange={turn}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>このモデルを削除します</AlertDialogTitle>
          <AlertDialogDescription>
            <b className="block font-bold text-ink">{name}</b>
            <Sentences>もう一度使うときは、ダウンロードし直します。</Sentences>
          </AlertDialogDescription>
        </AlertDialogHeader>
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
            {pending ? <Spinner size="control" /> : <TrashIcon />}
            削除する
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
