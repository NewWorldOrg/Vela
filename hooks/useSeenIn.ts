'use client'

import { useEffect, useEffectEvent, type RefObject } from 'react'

export function useSeenIn(
  root: RefObject<HTMLElement | null>,
  target: RefObject<HTMLElement | null>,
  watching: boolean,
  onSeen: (seen: boolean) => void,
  margin?: string,
) {
  const said = useEffectEvent(onSeen)

  useEffect(() => {
    if (!watching || !target.current) {
      return
    }

    const watcher = new IntersectionObserver(
      (entries) => said(entries.some(({ isIntersecting }) => isIntersecting)),
      { root: root.current, rootMargin: margin },
    )

    watcher.observe(target.current)

    return () => watcher.disconnect()
  }, [root, target, watching, margin])
}
