import type { Metadata } from 'next'

import {
  RULE_PARAM,
  RULE_UNREAD,
  ruleNarrowsAnything,
  ruleOfAsked,
  ruleTermsOfSearch,
} from '@/lib/rules'
import type { RuleTerms } from '@/lib/rules'
import { entryOf, roughDraftOf } from '@/lib/rule-entry'
import type { RawSearchCondition } from '@/lib/search-condition'
import {
  rawSearchConditionOf,
  readSearchCondition,
  searchTermsOf,
  searchTermsQueryOf,
} from '@/lib/search-condition'
import { wordsOf } from '@/lib/search-sections'
import { RULES_EVENT, RESERVATIONS_EVENT } from '@/repository/events'
import { listReservations } from '@/repository/reservations'
import type { Rule, RulePreview } from '@/repository/rules'
import { listRules, previewRule } from '@/repository/rules'
import { searchPrograms } from '@/repository/search'
import { readSingleNotices } from '@/repository/notifications'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import {
  dropProgrammeReservation,
  reserveProgramme,
  restoreProgrammeReservation,
  unwatchProgramme,
  watchProgramme,
} from '../guide/actions'
import { applyRules, dropRule, saveRule, weighRule } from './actions'
import { SearchView } from '@/components/search/search-view'

export const metadata: Metadata = { title: '番組検索' }

type Asked = Record<string, string | string[] | undefined>

function rawOfQuery(query: string): RawSearchCondition {
  const params = new URLSearchParams(query)
  const asked: Asked = {}

  for (const key of new Set(params.keys())) {
    const values = params.getAll(key)

    asked[key] = values.length === 1 ? values[0] : values
  }

  return rawSearchConditionOf(asked)
}

function askedTerms(params: Asked, rule: Rule | undefined): RawSearchCondition {
  const raw = rawSearchConditionOf(params)
  const written = searchTermsQueryOf(searchTermsOf(readSearchCondition(raw)))

  return rule && written === ''
    ? rawOfQuery(searchTermsQueryOf(rule.terms))
    : raw
}

function termsToWeigh(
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

async function previewOf(
  terms: RuleTerms,
  rule: Rule | undefined,
): Promise<RulePreview | undefined> {
  if (!ruleNarrowsAnything(terms)) {
    return undefined
  }

  const read = await previewRule(roughDraftOf(entryOf(rule, terms)), rule?.id)

  return read.state === 'ok' ? read.data : undefined
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Asked>
}) {
  const params = await searchParams
  const asked = params[RULE_PARAM]
  const read = await listRules()
    .then((listed) => listed.items)
    .catch(() => undefined)
  const rules = read ?? []
  const opened = ruleOfAsked(
    typeof asked === 'string' ? asked : undefined,
    read,
  )
  const rule = opened.state === 'editing' ? opened.rule : undefined
  const raw = askedTerms(params, rule)
  const words = wordsOf(readSearchCondition(raw).q)
  const notices = readSingleNotices()
  const [result, offer, preview, listing] = await Promise.all([
    searchPrograms(raw, notices.watches),
    notices.offer,
    opened.state === 'unread'
      ? undefined
      : previewOf(termsToWeigh(raw, rule), rule).catch(() => undefined),
    words.length > 0
      ? listReservations({ show: 'all' }).catch(() => undefined)
      : undefined,
  ])

  return (
    <>
      <RefreshOnSignal events={[RULES_EVENT, RESERVATIONS_EVENT]} />
      <SearchView
        result={result}
        onReserve={reserveProgramme}
        onCancel={dropProgrammeReservation}
        onRestore={restoreProgrammeReservation}
        noticing={{
          offer,
          onWatch: watchProgramme,
          onUnwatch: unwatchProgramme,
        }}
        refusal={opened.state === 'unread' ? RULE_UNREAD : undefined}
        saving={
          opened.state === 'unread'
            ? undefined
            : {
                rule,
                preview,
                actions: {
                  onSave: saveRule,
                  onDelete: dropRule,
                  onImpact: weighRule,
                },
              }
        }
        besides={{
          reservations: listing?.items ?? [],
          recordings: listing?.everyRecording ?? [],
          rules,
          onApply: applyRules,
        }}
      />
    </>
  )
}
