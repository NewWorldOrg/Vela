import type { Route } from 'next'
import { permanentRedirect } from 'next/navigation'

import { NEW_RULE, RULE_PARAM, ruleSearchHref } from '@/lib/rules'
import {
  rawSearchConditionOf,
  readSearchCondition,
  searchQueryOf,
} from '@/lib/search-condition'

type Asked = Record<string, string | string[] | undefined>

function searchOf(params: Asked): Route {
  const asked = params[RULE_PARAM]

  if (typeof asked === 'string' && asked !== NEW_RULE) {
    return ruleSearchHref(asked)
  }

  const query = searchQueryOf(readSearchCondition(rawSearchConditionOf(params)))

  return (query ? `/search?${query}` : '/search') as Route
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Asked>
}) {
  permanentRedirect(searchOf(await searchParams))
}
