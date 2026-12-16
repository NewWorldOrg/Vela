import type { Recording } from '@/repository/recordings'
import type { Reservation } from '@/repository/reservations'
import type { Rule } from '@/repository/rules'

export const FIRST_FEW = 5

export function firstFew<T>(items: readonly T[], all: boolean): readonly T[] {
  return all ? items : items.slice(0, FIRST_FEW)
}

export type ReservationMark = 'booked' | 'recording' | 'conflict'

export function wordsOf(q: string | undefined): string[] {
  return (q ?? '').split(/\s+/).filter((word) => word !== '')
}

function foldedOf(text: string): string {
  return text.normalize('NFKC').toLocaleLowerCase()
}

export function holdsWords(
  text: string | undefined,
  words: readonly string[],
): boolean {
  const folded = foldedOf(text ?? '')

  return words.every((word) => folded.includes(foldedOf(word)))
}

function msOf(at: string | undefined): number {
  return at ? new Date(at).getTime() : Number.NaN
}

const STILL_TO_COME: readonly Reservation['standing'][] = [
  'scheduled',
  'conflict',
  'recording',
]

export function reservationsAhead(
  reservations: readonly Reservation[],
  words: readonly string[],
  now: Date,
): Reservation[] {
  return reservations
    .filter(
      (one) =>
        STILL_TO_COME.includes(one.standing) &&
        msOf(one.span?.endAt) > now.getTime() &&
        holdsWords(one.title, words),
    )
    .sort((a, b) => msOf(a.span?.startAt) - msOf(b.span?.startAt))
}

export function reservationMarkOf(reservation: Reservation): ReservationMark {
  if (reservation.standing === 'conflict') {
    return 'conflict'
  }

  return reservation.standing === 'recording' ? 'recording' : 'booked'
}

export function recordingsHolding(
  recordings: readonly Recording[],
  words: readonly string[],
): Recording[] {
  return recordings.filter((one) => holdsWords(one.title, words))
}

export function rulesHolding(
  rules: readonly Rule[],
  words: readonly string[],
): Rule[] {
  return rules.filter(
    (one) => holdsWords(one.name, words) || holdsWords(one.terms.q, words),
  )
}
