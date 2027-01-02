'use client'

import { useCallback } from 'react'

export function useFocusLeftInTheList<Left extends HTMLElement>(
  headingId: string,
): (left: Left) => () => void {
  return useCallback(
    (left) => () => {
      const page = left.ownerDocument

      if (left.contains(page.activeElement)) {
        page.getElementById(headingId)?.focus({ preventScroll: true })
      }
    },
    [headingId],
  )
}
