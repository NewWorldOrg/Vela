import { unstable_rethrow } from 'next/navigation'
import type { NextRequest } from 'next/server'

import { entryOf, roughDraftOf } from '@/lib/rule-entry'
import {
  RULE_PARAM,
  RULE_UNREAD,
  ruleNarrowsAnything,
  ruleOfAsked,
} from '@/lib/rules'
import { SIGNED_OUT } from '@/lib/rules-signed-out'
import {
  SEARCH_NARROWS_NOTHING,
  SEARCH_PREVIEW_UNREAD,
  askedOfQuery,
  askedTerms,
  termsToWeigh,
} from '@/lib/search-preview'
import type { SearchPreviewRead } from '@/lib/search-preview'
import { couldNot } from '@/lib/try-again'
import { listRules, previewRule } from '@/repository/rules'

async function readPreview(
  params: URLSearchParams,
): Promise<SearchPreviewRead> {
  const asked = askedOfQuery(params)
  const id = params.get(RULE_PARAM) ?? undefined
  const rules = id
    ? await listRules()
        .then((listed) => listed.items)
        .catch((error: unknown) => {
          unstable_rethrow(error)

          return undefined
        })
    : []
  const opened = ruleOfAsked(id, rules)

  if (opened.state === 'unread') {
    return { state: 'unread', message: RULE_UNREAD }
  }

  const rule = opened.state === 'editing' ? opened.rule : undefined
  const terms = termsToWeigh(askedTerms(asked, rule), rule)

  if (!ruleNarrowsAnything(terms)) {
    return { state: 'unread', message: SEARCH_NARROWS_NOTHING }
  }

  const read = await previewRule(roughDraftOf(entryOf(rule, terms)), rule?.id)

  if (read.state === 'ok') {
    return { state: 'ok', preview: read.data }
  }

  return {
    state: 'unread',
    message: read.state === 'unauthenticated' ? SIGNED_OUT : read.message,
  }
}

export async function GET(request: NextRequest): Promise<Response> {
  const read = await readPreview(request.nextUrl.searchParams).catch(
    (error: unknown): SearchPreviewRead => {
      unstable_rethrow(error)

      return { state: 'unread', message: couldNot(SEARCH_PREVIEW_UNREAD) }
    },
  )

  return Response.json(read, { headers: { 'cache-control': 'no-store' } })
}
