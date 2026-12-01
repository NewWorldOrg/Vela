'use client'

import { useEffect, useState } from 'react'

import { romSoundGain } from '@/lib/data-broadcast-sound'
import { RomSounder, audioContextOf, type RomSounds } from '@/lib/rom-sounder'

export function useRomSound(level: number, on: boolean): RomSounds {
  const [sounder] = useState(() => new RomSounder(audioContextOf))

  useEffect(() => () => sounder.close(), [sounder])

  return {
    play: (sound) => sounder.play(sound, romSoundGain(on, level)),
    unlock: () => {
      if (on) {
        sounder.unlock()
      }
    },
  }
}
