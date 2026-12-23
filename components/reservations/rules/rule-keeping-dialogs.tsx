'use client'

import type { RuleKeeping } from '@/hooks/useRuleKeeping'
import type { Rule } from '@/repository/rules'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { TrashIcon, WarningIcon } from '@/components/vela/icons'
import { Count } from '@/components/reservations/rules/count'
import { Excluded } from '@/components/reservations/rules/excluded'
import { Sentences } from '@/components/vela/sentences'

const NAMED = 'text-title font-semibold wrap-anywhere text-ink'

export function RuleKeepingDialogs({
  rule,
  keeping,
}: {
  rule?: Rule
  keeping: RuleKeeping
}) {
  return (
    <>
      {rule && (
        <AlertDialog open={keeping.retiring} onOpenChange={keeping.setRetiring}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>このルールを削除します</AlertDialogTitle>
              <AlertDialogDescription className={NAMED}>
                <span data-as-written>{rule.name}</span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-1.5 text-ui text-ink-2">
              {keeping.leaving ? (
                <span>
                  引っ込む予約 <Count value={keeping.leaving.sweeping} /> 件
                </span>
              ) : (
                <Sentences>件数を数えています。</Sentences>
              )}
            </div>
            <p className="flex items-center gap-2 rounded-md bg-rec-soft px-3.5 py-2.5 text-ui font-medium text-rec-text">
              <WarningIcon className="size-4 shrink-0" />
              <Sentences>削除したルールは元に戻せません。</Sentences>
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel>キャンセル</AlertDialogCancel>
              <AlertDialogAction
                variant="danger"
                disabled={keeping.pending || !keeping.leaving}
                onClick={(event) => {
                  event.preventDefault()
                  keeping.remove()
                }}
              >
                <TrashIcon />
                削除する
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <Dialog open={keeping.confirming} onOpenChange={keeping.setConfirming}>
        <DialogContent onInteractOutside={(event) => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle>このルールを保存します</DialogTitle>
            <DialogDescription className={NAMED}>
              <span data-as-written>{keeping.naming}</span>
            </DialogDescription>
          </DialogHeader>

          {keeping.impact ? (
            <div className="flex flex-col gap-1.5 text-ui text-ink-2">
              <span>
                新しく作られる予約 <Count value={keeping.impact.making} /> 件
              </span>
              <span>
                引っ込む予約 <Count value={keeping.impact.withdrawing} /> 件
              </span>
              <span>
                このルールに付け替わる予約{' '}
                <Count value={keeping.impact.changingHands} /> 件
              </span>
              <Excluded excluded={keeping.impact.excluded} as="span" />
            </div>
          ) : (
            <span className="text-ui text-ink-2">
              <Sentences>件数を数えています。</Sentences>
            </span>
          )}

          <DialogFooter>
            <Button variant="tone" onClick={() => keeping.setConfirming(false)}>
              キャンセル
            </Button>
            <Button
              disabled={keeping.pending || !keeping.impact}
              onClick={keeping.save}
            >
              保存する
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
