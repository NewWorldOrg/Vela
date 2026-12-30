import type { Metadata } from 'next'

import {
  RULE_PARAM,
  RULE_UNREAD,
  ruleNarrowsAnything,
  ruleOfAsked,
} from '@/lib/rules'
import { readSearchCondition } from '@/lib/search-condition'
import {
  askedTerms,
  searchPreviewAskedOf,
  termsToWeigh,
} from '@/lib/search-preview'
import type { AskedOfSearch } from '@/lib/search-preview'
import { wordsOf } from '@/lib/search-sections'
import { RULES_EVENT, RESERVATIONS_EVENT } from '@/repository/events'
import { listReservations } from '@/repository/reservations'
import { listRules } from '@/repository/rules'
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
import { stopTheRecordingOf } from '../library/actions'
import { applyRules, dropRule, saveRule, weighRule } from './actions'
import { SearchView } from '@/components/search/search-view'

export const metadata: Metadata = { title: '番組検索' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<AskedOfSearch>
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
  const [result, offer, listing] = await Promise.all([
    searchPrograms(raw, notices.watches),
    notices.offer,
    words.length > 0
      ? listReservations({ show: 'all' }).catch(() => undefined)
      : undefined,
  ])

  return (
    <RefreshOnSignal events={[RULES_EVENT, RESERVATIONS_EVENT]}>
      <SearchView
        result={result}
        onReserve={reserveProgramme}
        onCancel={dropProgrammeReservation}
        onRestore={restoreProgrammeReservation}
        onStop={stopTheRecordingOf}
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
                weighing: ruleNarrowsAnything(termsToWeigh(raw, rule))
                  ? { asked: searchPreviewAskedOf(raw, rule) }
                  : undefined,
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
    </RefreshOnSignal>
  )
}
