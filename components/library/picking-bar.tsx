'use client'

import { useEffect, useRef, useState, type Ref } from 'react'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { CloseIcon } from '@/components/vela/icons'
import { iconButtonVariants } from '@/components/vela/icon-button'
import {
  type PickedAction,
  type PickingControls,
  whatItDoes,
} from '@/components/library/picked-actions'
import { PickedCount } from '@/components/library/picked-count'
import { PickedPress } from '@/components/library/picked-press'

type Press = Pick<PickedAction, 'enabled' | 'reason'>

function pressesOf(actions: readonly PickedAction[]): Press[] {
  return actions.map(({ enabled, reason }) => ({ enabled, reason }))
}

function sameAs(said: readonly Press[], now: readonly Press[]): boolean {
  return (
    said.length === now.length &&
    said.every(
      ({ enabled, reason }, at) =>
        enabled === now[at].enabled && reason === now[at].reason,
    )
  )
}

export function PickingBar({
  shown,
  count,
  everyPicked,
  onEvery,
  onClose,
  actions,
  subject,
  closeRef,
  className,
}: PickingControls & {
  shown: boolean
  onClose: () => void
  closeRef?: Ref<HTMLButtonElement>
  className?: string
}) {
  const [drawn, setDrawn] = useState(shown)
  const [said, setSaid] = useState({
    count,
    everyPicked,
    presses: pressesOf(actions),
  })
  const barRef = useRef<HTMLDivElement>(null)

  if (shown && !drawn) {
    setDrawn(true)
  }

  if (
    shown &&
    (said.count !== count ||
      said.everyPicked !== everyPicked ||
      !sameAs(said.presses, actions))
  ) {
    setSaid({ count, everyPicked, presses: pressesOf(actions) })
  }

  useEffect(() => {
    const bar = barRef.current

    if (!bar || shown) {
      return
    }

    const { animationName, display } = getComputedStyle(bar)

    if (animationName === 'none' || display === 'none') {
      setDrawn(false)
    }
  }, [shown])

  if (!drawn) {
    return null
  }

  return (
    <div
      ref={barRef}
      role={shown ? 'toolbar' : undefined}
      aria-label={shown ? whatItDoes(subject) : undefined}
      aria-hidden={shown ? undefined : true}
      inert={!shown}
      data-slot="picking-bar"
      data-state={shown ? 'open' : 'closed'}
      onAnimationEnd={(event) => {
        if (!shown && event.target === event.currentTarget) {
          setDrawn(false)
        }
      }}
      className={cn(
        'fixed inset-x-0 bottom-[24px] z-50 mx-auto flex w-fit max-w-[calc(100vw-32rem/16)] items-center rounded-full bg-raised py-2 pr-2 pl-2 shadow-[0_0_0_1px_var(--hair),var(--lift)] [--from-y:calc(16rem/16)] data-[state=closed]:disappears data-[state=open]:appears',
        className,
      )}
    >
      <button
        ref={closeRef}
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className={cn(
          iconButtonVariants({ variant: 'quiet' }),
          'mr-3.5 size-10 bg-surface text-ink not-disabled:hover:bg-surface-2 not-disabled:hover:text-ink dark:bg-surface-3 dark:not-disabled:hover:bg-surface-2 [&_svg]:size-[calc(18rem/16)]',
        )}
      >
        <CloseIcon />
      </button>
      <PickedCount
        count={said.count}
        subject={subject}
        className="min-w-[calc(118rem/16)] text-section font-bold whitespace-nowrap"
      />
      <Button
        variant="tone"
        className="ml-5 dark:bg-surface-3"
        onClick={onEvery}
      >
        {said.everyPicked ? 'すべて外す' : 'すべて選択'}
      </Button>
      {actions.map((action, at) => (
        <PickedPress
          key={action.label}
          action={action}
          enabled={said.presses[at]?.enabled ?? false}
          reason={said.presses[at]?.reason}
          className={cn(
            'ml-3',
            action.variant === 'tone' && 'dark:bg-surface-3',
          )}
        />
      ))}
    </div>
  )
}
