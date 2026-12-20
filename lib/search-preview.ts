import { RULE_PARAM, ruleTermsOfSearch, verdictsOfTakes } from '@/lib/rules'
import type { HitJudging, RuleTerms } from '@/lib/rules'
import { SIGNED_OUT } from '@/lib/rules-signed-out'
import type { RawSearchCondition } from '@/lib/search-condition'
import {
  rawSearchConditionOf,
  readSearchCondition,
  searchTermsOf,
  searchTermsQueryOf,
} from '@/lib/search-condition'
import { couldNot } from '@/lib/try-again'
import type { Rule, RulePreview } from '@/repository/rules'

export const SEARCH_PREVIEW_UNREAD = '一致を見られませんでした。'

export const SEARCH_NARROWS_NOTHING =
  '条件が絞り込みになっていないため、一致を見られませんでした。条件を 1 つ以上指定してください。'

export const SEARCH_PREVIEW_PATH = '/search/preview'

export type AskedOfSearch = Record<string, string | string[] | undefined>

export interface SearchWeighing {
  asked: string
}

export type SearchPreviewRead =
  { state: 'ok'; preview: RulePreview } | { state: 'unread'; message: string }

export type ReadSearchPreview = (
  asked: string,
  signal: AbortSignal,
) => Promise<SearchPreviewRead>

export type SearchWeighed =
  | { state: 'none' }
  | { state: 'waiting' }
  | { state: 'ok'; preview: RulePreview; again: boolean }
  | { state: 'unread'; message: string; again: boolean }

export function weighingStill(weighed: SearchWeighed): boolean {
  return (
    weighed.state === 'waiting' || (weighed.state !== 'none' && weighed.again)
  )
}

export function hitJudgingOf(weighed: SearchWeighed): HitJudging | undefined {
  if (weighed.state === 'none') {
    return undefined
  }

  return weighed.state === 'ok'
    ? { state: 'ok', verdicts: verdictsOfTakes(weighed.preview.takes) }
    : { state: weighed.state }
}

export function askedOfQuery(params: URLSearchParams): AskedOfSearch {
  const asked: AskedOfSearch = {}

  for (const key of new Set(params.keys())) {
    const values = params.getAll(key)

    asked[key] = values.length === 1 ? values[0] : values
  }

  return asked
}

export function askedTerms(
  params: AskedOfSearch,
  rule: Rule | undefined,
): RawSearchCondition {
  const raw = rawSearchConditionOf(params)
  const written = searchTermsQueryOf(searchTermsOf(readSearchCondition(raw)))

  return rule && written === ''
    ? rawSearchConditionOf(
        askedOfQuery(new URLSearchParams(searchTermsQueryOf(rule.terms))),
      )
    : raw
}

export function termsToWeigh(
  raw: RawSearchCondition,
  rule: Rule | undefined,
): RuleTerms {
  const terms = ruleTermsOfSearch(searchTermsOf(readSearchCondition(raw)))

  return rule
    ? {
        ...terms,
        marks: rule.terms.marks,
        excludedMarks: rule.terms.excludedMarks,
        beyond: rule.terms.beyond,
      }
    : terms
}

export function searchPreviewAskedOf(
  raw: RawSearchCondition,
  rule: Rule | undefined,
): string {
  return [
    searchTermsQueryOf(searchTermsOf(readSearchCondition(raw))),
    rule ? `${RULE_PARAM}=${encodeURIComponent(rule.id)}` : '',
  ]
    .filter((part) => part !== '')
    .join('&')
}

export async function searchPreviewOver(
  asked: string,
  signal: AbortSignal,
  send: typeof fetch = fetch,
): Promise<SearchPreviewRead> {
  try {
    const answer = await send(`${SEARCH_PREVIEW_PATH}?${asked}`, {
      cache: 'no-store',
      headers: { accept: 'application/json' },
      redirect: 'manual',
      signal,
    })

    if (answer.type === 'opaqueredirect') {
      return { state: 'unread', message: SIGNED_OUT }
    }

    const read = (await answer.json()) as SearchPreviewRead

    return read.state === 'ok' || read.state === 'unread'
      ? read
      : { state: 'unread', message: couldNot(SEARCH_PREVIEW_UNREAD) }
  } catch {
    return { state: 'unread', message: couldNot(SEARCH_PREVIEW_UNREAD) }
  }
}

export const readSearchPreviewFromHere: ReadSearchPreview = (asked, signal) =>
  searchPreviewOver(asked, signal)
