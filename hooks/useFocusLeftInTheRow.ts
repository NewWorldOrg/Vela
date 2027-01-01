'use client'

import { useCallback } from 'react'

import { DISK_LINE_SLOT, DISK_NAME_SLOT } from '@/lib/storage'

function nameBeside(pressed: HTMLElement): HTMLElement | null | undefined {
  return pressed
    .closest(`[data-slot="${DISK_LINE_SLOT}"]`)
    ?.querySelector<HTMLElement>(`[data-slot="${DISK_NAME_SLOT}"]`)
}

export function useFocusLeftInTheRow(): (
  pressed: HTMLButtonElement,
) => () => void {
  return useCallback(
    (pressed) => () => {
      if (pressed === pressed.ownerDocument.activeElement) {
        nameBeside(pressed)?.focus({ preventScroll: true })
      }
    },
    [],
  )
}
