'use client'

import { useCallback } from 'react'

export function useFocusLeftInTheList(
  headingId: string,
): (row: HTMLDivElement) => () => void {
  return useCallback(
    (row) => () => {
      const page = row.ownerDocument

      if (row.contains(page.activeElement)) {
        page.getElementById(headingId)?.focus()
      }
    },
    [headingId],
  )
}
