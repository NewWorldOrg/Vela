'use client'

import { useState, useTransition } from 'react'

import { signedOut } from '@/lib/signed-out'
import type { RecordingStopped } from '@/repository/recordings'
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
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/vela/icon-button'
import { StopIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Sentences } from '@/components/vela/sentences'
import { Spinner } from '@/components/vela/spinner'
import { useToast } from '@/components/vela/toasts'

const SIGNED_OUT = signedOut('停止')

export function StopRecordingDialog({
  title,
  open,
  onOpenChange,
  onStop,
}: {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onStop: () => Promise<RecordingStopped>
}) {
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const say = useToast()

  const turn = (next: boolean) => {
    setRefusal(undefined)
    onOpenChange(next)
  }

  const stop = () =>
    startTransition(async () => {
      setRefusal(undefined)

      const result = await onStop()

      if (result.state === 'ok') {
        onOpenChange(false)
        say({ text: '録画を停止しました', title })

        return
      }

      setRefusal(
        result.state === 'unauthenticated' ? SIGNED_OUT : result.message,
      )
    })

  return (
    <AlertDialog open={open} onOpenChange={turn}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>この録画を停止します</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>
              <b data-as-written className="block font-bold text-ink">
                {title}
              </b>
              <Sentences>
                ここまでの録画は残ります。停止したあとの放送は録画されません。
              </Sentences>
            </div>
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
              stop()
            }}
          >
            {pending ? <Spinner size="control" /> : <StopIcon />}
            停止する
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function StopRecording({
  title,
  onStop,
  look = 'button',
  size,
  className,
}: {
  title: string
  onStop: () => Promise<RecordingStopped>
  look?: 'button' | 'row'
  size?: 'sm'
  className?: string
}) {
  const [asking, setAsking] = useState(false)

  return (
    <>
      {look === 'row' ? (
        <IconButton
          variant="quiet"
          aria-label="録画を停止"
          className={className}
          onClick={() => setAsking(true)}
        >
          <StopIcon />
        </IconButton>
      ) : (
        <Button
          variant="danger"
          size={size}
          className={className}
          onClick={() => setAsking(true)}
        >
          <StopIcon />
          録画を停止
        </Button>
      )}
      <StopRecordingDialog
        title={title}
        open={asking}
        onOpenChange={setAsking}
        onStop={onStop}
      />
    </>
  )
}
