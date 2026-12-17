import {
  MARGIN_RANGE,
  PRIORITY_RANGE,
  wholeNumber,
  withinMargin,
  withinPriority,
} from '@/lib/reservations'
import type { RuleConditionBeyond, RuleMark, RuleTerms } from '@/lib/rules'
import {
  RULE_DEFAULT_PRIORITY,
  RULE_NAME_LONGEST,
  RULE_PERIOD_LONGEST_DAYS,
  ruleNarrowsAnything,
  withinRuleName,
  withinRulePeriod,
} from '@/lib/rules'
import { draftOf } from '@/lib/search-draft'
import type { SearchDraft } from '@/lib/search-draft'
import type { SearchTerms } from '@/repository/search-options'
import type { RuleDraft } from '@/repository/rules'

export const NOTHING_NARROWS =
  'キーワード・除外キーワード・ジャンル・サブジャンル・種別・チャンネル・曜日・期間・番組マーク・除外する番組マークのうち、1 つ以上を指定してください。'

const PERIOD_OUT_OF_RANGE = `期間は開始日から終了日へ向かう最長 ${RULE_PERIOD_LONGEST_DAYS} 日の範囲で指定できます。`

export type RuleEntryField =
  'name' | 'terms' | 'period' | 'priority' | 'before' | 'after'

export interface RuleEntryProblem {
  field: RuleEntryField
  text: string
}

export interface RuleTermsEntry extends SearchDraft {
  marks: RuleMark[]
  excludedMarks: RuleMark[]
  beyond: RuleConditionBeyond[]
}

export interface RuleKeepingEntry {
  name: string
  priority: string
  before: string
  after: string
  enabled: boolean
  encodeWhenRecorded: boolean
}

export interface RuleEntry extends RuleTermsEntry, RuleKeepingEntry {}

type RuleKept = Omit<RuleDraft, 'terms'>

export function termsEntryOf(terms: RuleTerms): RuleTermsEntry {
  return {
    q: terms.q ?? '',
    exclude: terms.exclude ?? '',
    fields: terms.fields,
    genres: terms.genres,
    subgenres: terms.subgenres,
    kind: terms.kind,
    channels: terms.channels,
    days: terms.days,
    marks: terms.marks,
    excludedMarks: terms.excludedMarks,
    from: terms.from,
    to: terms.to,
    beyond: terms.beyond,
  }
}

export function keepingEntryOf(
  rule: RuleKept | undefined,
  name = '',
): RuleKeepingEntry {
  return {
    name: rule?.name ?? name,
    priority: String(rule?.priority ?? RULE_DEFAULT_PRIORITY),
    before: String(rule?.marginBeforeSeconds ?? 0),
    after: String(rule?.marginAfterSeconds ?? 0),
    enabled: rule?.enabled ?? true,
    encodeWhenRecorded: rule?.encodeWhenRecorded ?? true,
  }
}

export function entryOf(
  rule: RuleKept | undefined,
  terms: RuleTerms,
): RuleEntry {
  return { ...termsEntryOf(terms), ...keepingEntryOf(rule) }
}

export function termsOfEntry(entry: RuleTermsEntry): RuleTerms {
  return {
    q: entry.q.trim() || undefined,
    exclude: entry.exclude.trim() || undefined,
    fields: entry.fields,
    genres: entry.genres,
    subgenres: entry.subgenres,
    kind: entry.kind,
    channels: entry.channels,
    days: entry.days,
    marks: entry.marks,
    excludedMarks: entry.excludedMarks,
    from: entry.from,
    to: entry.to,
    beyond: entry.beyond,
  }
}

export function termsProblemOf(terms: RuleTerms): RuleEntryProblem | undefined {
  if (!ruleNarrowsAnything(terms)) {
    return { field: 'terms', text: NOTHING_NARROWS }
  }

  if (!withinRulePeriod(terms.from, terms.to)) {
    return { field: 'period', text: PERIOD_OUT_OF_RANGE }
  }

  return undefined
}

function numberWithin(
  value: string,
  within: (number: number) => boolean,
  orElse: number,
): number {
  const number = wholeNumber(value)

  return number !== undefined && within(number) ? number : orElse
}

export function suggestedRuleName(keyword: string): string {
  return keyword.trim().slice(0, RULE_NAME_LONGEST).trim()
}

function ruleNameOf(entry: RuleEntry): string {
  return entry.name.trim() || suggestedRuleName(entry.q)
}

export function roughDraftOf(entry: RuleEntry): RuleDraft {
  return {
    name: ruleNameOf(entry),
    terms: termsOfEntry(entry),
    priority: numberWithin(
      entry.priority,
      withinPriority,
      RULE_DEFAULT_PRIORITY,
    ),
    enabled: entry.enabled,
    marginBeforeSeconds: numberWithin(entry.before, withinMargin, 0),
    marginAfterSeconds: numberWithin(entry.after, withinMargin, 0),
    encodeWhenRecorded: entry.encodeWhenRecorded,
  }
}

export type DraftReading =
  | { state: 'drafted'; draft: RuleDraft }
  | { state: 'wrong'; problem: RuleEntryProblem }

const MARGINS: ('before' | 'after')[] = ['before', 'after']

export function draftedOf(entry: RuleEntry): DraftReading {
  if (!withinRuleName(ruleNameOf(entry))) {
    return {
      state: 'wrong',
      problem: {
        field: 'name',
        text: `ルール名は 1 〜 ${RULE_NAME_LONGEST} 文字です。`,
      },
    }
  }

  const narrowed = termsProblemOf(termsOfEntry(entry))

  if (narrowed) {
    return { state: 'wrong', problem: narrowed }
  }

  const priority = wholeNumber(entry.priority)

  if (priority === undefined || !withinPriority(priority)) {
    return {
      state: 'wrong',
      problem: {
        field: 'priority',
        text: `優先度は ${PRIORITY_RANGE.least} 〜 ${PRIORITY_RANGE.most} の半角数字です。`,
      },
    }
  }

  for (const field of MARGINS) {
    const seconds = wholeNumber(entry[field])

    if (seconds === undefined || !withinMargin(seconds)) {
      return {
        state: 'wrong',
        problem: {
          field,
          text: `マージンは ${MARGIN_RANGE.least} 〜 ${MARGIN_RANGE.most} 秒の半角数字です。`,
        },
      }
    }
  }

  return { state: 'drafted', draft: roughDraftOf(entry) }
}

export function termsEntryOfSearch(terms: SearchTerms): RuleTermsEntry {
  return { ...draftOf(terms), marks: [], excludedMarks: [], beyond: [] }
}

export function termsEntryOfAsked(
  asked: SearchTerms,
  rule: RuleTerms | undefined,
): RuleTermsEntry {
  const fromTheUrl = termsEntryOfSearch(asked)

  return rule
    ? {
        ...fromTheUrl,
        marks: rule.marks,
        excludedMarks: rule.excludedMarks,
        beyond: rule.beyond,
      }
    : fromTheUrl
}

export function searchDraftOfEntry(entry: RuleTermsEntry): SearchDraft {
  return {
    q: entry.q,
    exclude: entry.exclude,
    fields: entry.fields,
    genres: entry.genres,
    subgenres: entry.subgenres,
    kind: entry.kind,
    channels: entry.channels,
    days: entry.days,
    from: entry.from,
    to: entry.to,
  }
}
