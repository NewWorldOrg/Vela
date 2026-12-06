'use client'

import { FOLD_SPELLING, SETTINGS_MENU_FOLDED } from '@/lib/stored-flag'
import { useStoredFlag } from '@/hooks/useStoredFlag'

export function useSettingsMenuFolded(
  stored: boolean,
): [boolean, (next: boolean) => void] {
  return useStoredFlag(SETTINGS_MENU_FOLDED, FOLD_SPELLING, stored)
}
