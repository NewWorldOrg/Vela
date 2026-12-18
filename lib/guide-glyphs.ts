import { glyphLoadsOf, glyphsOf } from '@/lib/arrival'
import type { Channel } from '@/repository/channels'
import type { Program } from '@/repository/programs'

interface DayGlyphs {
  drawn: string
  titles: string
}

const known = new WeakMap<readonly Program[], DayGlyphs>()

function glyphsOnDay(programs: readonly Program[]): DayGlyphs {
  const read = known.get(programs) ?? {
    drawn: glyphsOf(
      programs.flatMap((p) => [p.title, p.genreLabel, p.description ?? '']),
    ),
    titles: glyphsOf(programs.map((p) => p.title)),
  }

  known.set(programs, read)

  return read
}

export function guideGlyphLoadsOf(
  channels: readonly Channel[],
  days: readonly (readonly Program[])[],
): ReturnType<typeof glyphLoadsOf> {
  const read = days.map(glyphsOnDay)

  return glyphLoadsOf(
    [...channels.map((c) => c.name), ...read.map((day) => day.drawn)],
    read.map((day) => day.titles),
  )
}
