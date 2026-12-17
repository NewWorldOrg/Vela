import type { Route } from 'next'

import { isPathActive } from '@/lib/path'
import { RULE_PARAM } from '@/lib/rules'
import { SEARCH_QUERY_KEYS } from '@/lib/search-condition'

export type Origin = 'guide' | 'library' | 'search' | 'reservations'

export interface WayBack {
  readonly from: Origin
  readonly kept: string
}

interface Place {
  readonly home: string
  readonly label: string
  readonly programmes: string
  readonly recordings: string
  readonly keeps: readonly string[]
}

const PLACES: Readonly<Record<Origin, Place>> = {
  guide: {
    home: '/guide',
    label: '番組表',
    programmes: '/guide/programs',
    recordings: '/recordings',
    keeps: [],
  },
  library: {
    home: '/library',
    label: 'ライブラリ',
    programmes: '/guide/programs',
    recordings: '/recordings',
    keeps: [],
  },
  search: {
    home: '/search',
    label: '検索',
    programmes: '/search/programs',
    recordings: '/search/recordings',
    keeps: [...SEARCH_QUERY_KEYS, RULE_PARAM],
  },
  reservations: {
    home: '/reservations',
    label: '予約',
    programmes: '/guide/programs',
    recordings: '/reservations/recordings',
    keeps: ['show'],
  },
}

export const FROM_THE_GUIDE: WayBack = { from: 'guide', kept: '' }

export const FROM_THE_LIBRARY: WayBack = { from: 'library', kept: '' }

type Asked =
  | URLSearchParams
  | Readonly<Record<string, string | readonly string[] | undefined>>

function pairsOf(asked: Asked): [string, string][] {
  if (asked instanceof URLSearchParams) {
    return [...asked.entries()]
  }

  return Object.entries(asked).flatMap(([key, value]) =>
    value === undefined
      ? []
      : (typeof value === 'string' ? [value] : value).map(
          (one): [string, string] => [key, one],
        ),
  )
}

export function wayBackFrom(from: Origin, asked: Asked): WayBack {
  const { keeps } = PLACES[from]
  const kept = new URLSearchParams(
    pairsOf(asked).filter(([key]) => keeps.includes(key)),
  )

  return { from, kept: kept.toString() }
}

function withKept(path: string, kept: string): Route {
  return (kept ? `${path}?${kept}` : path) as Route
}

export function backOf(way: WayBack): { href: Route; label: string } {
  const place = PLACES[way.from]

  return { href: withKept(place.home, way.kept), label: place.label }
}

export function programmeHrefAlong(way: WayBack, key: string): Route {
  return withKept(`${PLACES[way.from].programmes}/${key}`, way.kept)
}

export function recordingHrefAlong(
  way: WayBack,
  id: string,
  own: Readonly<Record<string, string>> = {},
): Route {
  const query = new URLSearchParams(way.kept)

  for (const [key, value] of Object.entries(own)) {
    query.set(key, value)
  }

  return withKept(`${PLACES[way.from].recordings}/${id}`, query.toString())
}

const OPENED_UNDER: readonly { root: string; from: Origin }[] = [
  { root: PLACES.search.programmes, from: 'search' },
  { root: PLACES.search.recordings, from: 'search' },
  { root: PLACES.reservations.recordings, from: 'reservations' },
  { root: PLACES.library.recordings, from: 'library' },
  { root: PLACES.guide.programmes, from: 'guide' },
]

export function wayBackOf(
  pathname: string,
  query: string,
): WayBack | undefined {
  const opened = OPENED_UNDER.find(({ root }) => isPathActive(pathname, root))

  return opened && wayBackFrom(opened.from, new URLSearchParams(query))
}
