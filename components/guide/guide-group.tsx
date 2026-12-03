'use client'

import { Fragment, memo } from 'react'

import { fallsWithin, type GuidePiece, type MinuteRange } from '@/lib/guide'
import { cn } from '@/lib/utils'
import type { Program } from '@/repository/programs'
import { cellTimeOf, remOfMinutes } from '@/lib/guide-metrics'
import { ProgramCell } from '@/components/guide/program-cell'
import { ReservePlus } from '@/components/guide/reserve-plus'
import type { GridReserving } from '@/components/guide/guide-grid'

export const COLUMN_FLEX = '1 1 0'

const PLUS_MIN_DURATION = 15

function onAirUntil(
  piece: GuidePiece<Program>,
  nowMin: number,
): string | undefined {
  const into = Math.min(nowMin, piece.startMin + piece.durationMin)

  return into > piece.startMin ? remOfMinutes(into - piece.startMin) : undefined
}

export const GuideGroup = memo(function GuideGroup({
  columns,
  joined,
  filled,
  pieces,
  from,
  to,
  nowMin,
  selectedId,
  onSelect,
  reserving,
}: {
  columns: number
  joined: boolean
  filled: boolean
  pieces?: GuidePiece<Program>[]
  from: number
  to: number
  nowMin?: number
  selectedId?: string
  onSelect: (program: Program) => void
  reserving?: GridReserving
}) {
  const minutes: MinuteRange = { from, to }

  return (
    <div
      data-guide-group
      data-columns={columns}
      style={{
        flex: `${columns} 1 0`,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      }}
      className={cn(
        !filled ? 'invisible' : joined && 'joins',
        'relative grid min-w-0 [contain:size_layout_style]',
      )}
    >
      {pieces
        ?.filter((piece) => fallsWithin(minutes, piece))
        .map((piece) => {
          const p = piece.program
          const time = cellTimeOf(p, nowMin)
          const area = `${piece.column + 1} / span ${piece.span}`

          return (
            <Fragment key={`${p.id}|${piece.column}|${piece.startMin}`}>
              <ProgramCell
                program={p}
                piece={piece}
                time={time}
                splitAt={
                  nowMin !== undefined && time === 'onAir'
                    ? onAirUntil(piece, nowMin)
                    : undefined
                }
                selected={p.id === selectedId}
                onSelect={onSelect}
              />
              {reserving &&
                piece.head &&
                time === 'ahead' &&
                !p.booking &&
                !p.watch &&
                p.durationMin >= PLUS_MIN_DURATION && (
                  <ReservePlus
                    programmeId={p.id}
                    title={p.title}
                    {...reserving}
                    style={{
                      top: `calc(${remOfMinutes(piece.startMin)} + 8px)`,
                      gridColumn: area,
                    }}
                  />
                )}
            </Fragment>
          )
        })}
    </div>
  )
})
