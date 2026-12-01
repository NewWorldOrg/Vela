'use client'

import { useEffect } from 'react'

import { holdsOldViewingCookies, type ViewingCarry } from '@/lib/viewing'

let tried = false

export function ViewingCarryOver({
  carry,
}: {
  carry: () => Promise<ViewingCarry>
}) {
  useEffect(() => {
    if (tried || !holdsOldViewingCookies(document.cookie)) {
      return
    }

    tried = true
    void carry()
  }, [carry])

  return null
}
