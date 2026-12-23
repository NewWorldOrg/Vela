import {
  foundByLearningOf,
  skippableRecordingsOf,
  type Theme,
} from '@/lib/segment-detection'
import type {
  SkippableRecordings,
  SkippableThemes,
} from '@/repository/segment-status'
import {
  VALUE_FACE,
  ValueRow,
  ValueRows,
} from '@/components/segments/value-rows'
import { Surface } from '@/components/vela/surface'

export const SKIPPABLE_RECORDINGS_SLOT = 'skippable-recordings'

export function SkippableRecordingsPanel({
  skippable: { recordings, cm, opening, ending },
}: {
  skippable: SkippableRecordings
}) {
  return (
    <Surface data-slot={SKIPPABLE_RECORDINGS_SLOT} className={VALUE_FACE}>
      <ValueRows>
        <ValueRow name="CM">{skippableRecordingsOf(recordings, cm)}</ValueRow>
        <ThemeRow name="OP" recordings={recordings} themes={opening} />
        <ThemeRow name="ED" recordings={recordings} themes={ending} />
      </ValueRows>
    </Surface>
  )
}

function ThemeRow({
  name,
  recordings,
  themes,
}: {
  name: Theme
  recordings: number
  themes: SkippableThemes
}) {
  return (
    <ValueRow name={name} beneath={foundByLearningOf(themes)}>
      {skippableRecordingsOf(recordings, themes.recordings)}
    </ValueRow>
  )
}
