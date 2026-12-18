import { wordFor } from '@/lib/not-yet-in-this-build'
import type { EncodeScreen } from '@/repository/encode'
import {
  CODEC_LABEL,
  ENCODER_LABEL,
  type Deinterlace,
  type EncodeCodec,
  type EncodeEncoder,
  type EncodeResolution,
} from '@/repository/encode-terms'

export const ENCODER_LEFT_TO_THE_MACHINE = 'auto'

export type EncoderChoice = typeof ENCODER_LEFT_TO_THE_MACHINE | EncodeEncoder

export const ENCODER_LEFT_TO_THE_MACHINE_LABEL = '自動'

export interface EncodeQuality {
  rateFactor: number
  quantiser: number
  measuredAt?: string
}

export interface EncodeSettingsOffered {
  codecs: EncodeCodec[]
  encoders: EncodeEncoder[]
  outputRoots: string[]
}

export interface EncodeSettings {
  codec: EncodeCodec
  encoder: EncoderChoice
  encoderInUse: EncodeEncoder
  resolution: EncodeResolution
  deinterlace: Deinterlace
  outputRoot: string
  offered: EncodeSettingsOffered
  quality: EncodeQuality
}

export interface EncodeSettingsDraft {
  automatically: boolean
  mostCores: number
  codec: EncodeCodec
  encoder: EncoderChoice
  resolution: EncodeResolution
  deinterlace: Deinterlace
  outputRoot: string
}

export interface EncodeJobMade {
  codec: EncodeCodec
  encoder?: EncodeEncoder
}

export function qualitySaying(
  quality: EncodeQuality,
  encoder: EncodeEncoder,
): string {
  return encoder === 'software'
    ? `CRF ${quality.rateFactor}`
    : `QP ${quality.quantiser}`
}

export function jobMadeSaying(made: EncodeJobMade): string {
  const codec = wordFor(CODEC_LABEL, made.codec)

  return made.encoder === undefined
    ? codec
    : `${codec}・${wordFor(ENCODER_LABEL, made.encoder)}`
}

export function settingsFromTheDefinitions(
  screen: Pick<
    EncodeScreen,
    'profiles' | 'profileDefaults' | 'destinations' | 'roots'
  >,
): EncodeSettings {
  const destination = screen.destinations.find((one) => !one.retired)
  const profile =
    screen.profiles.find((one) => one.id === destination?.defaultProfileId) ??
    screen.profileDefaults

  return {
    codec: profile.codec,
    encoder: ENCODER_LEFT_TO_THE_MACHINE,
    encoderInUse: 'software',
    resolution: profile.resolution,
    deinterlace: profile.deinterlace,
    outputRoot: destination?.outputRoot ?? screen.roots[0] ?? '',
    offered: {
      codecs: Object.keys(CODEC_LABEL) as EncodeCodec[],
      encoders: ['software'],
      outputRoots: screen.roots,
    },
    quality: {
      rateFactor: profile.rateFactor,
      quantiser: profile.quantiser,
    },
  }
}
