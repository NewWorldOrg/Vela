'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function RowOpening({
  open,
  id,
  className,
  children,
}: {
  open: boolean
  id?: string
  className?: string
  children: ReactNode
}) {
  const [drawn, setDrawn] = useState(open)
  const ref = useRef<HTMLDivElement>(null)

  if (open && !drawn) {
    setDrawn(true)
  }

  useEffect(() => {
    if (open) {
      return
    }

    const frame = requestAnimationFrame(() => {
      if ((ref.current?.getAnimations().length ?? 0) === 0) {
        setDrawn(false)
      }
    })

    return () => cancelAnimationFrame(frame)
  }, [open])

  if (!drawn) {
    return null
  }

  return (
    <div
      ref={ref}
      id={id}
      data-slot="row-opening"
      data-state={open ? 'open' : 'closed'}
      inert={!open}
      aria-hidden={open ? undefined : true}
      data-cursor-shut={open ? undefined : 'the row is closing'}
      onTransitionEnd={(event) => {
        if (!open && event.target === event.currentTarget) {
          setDrawn(false)
        }
      }}
      className={cn('row-opens', className)}
    >
      {children}
    </div>
  )
}
