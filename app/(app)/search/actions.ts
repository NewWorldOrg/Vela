'use server'

import { revalidatePath } from 'next/cache'

import type {
  Rule,
  RuleApplication,
  RuleDraft,
  RuleImpact,
  RulePreview,
  RuleRetirement,
  RuleWrite,
} from '@/repository/rules'
import {
  applyRulesNow,
  createRule,
  deleteRule,
  impactOfRule,
  previewRule,
  replaceRule,
  switchRule,
} from '@/repository/rules'

const SEARCH = '/search'

const RESERVATIONS = '/reservations'

const RULES = '/reservations/rules'

function written(): void {
  revalidatePath(SEARCH)
  revalidatePath(RESERVATIONS)
  revalidatePath(RULES)
}

export async function saveRule(
  id: string | undefined,
  draft: RuleDraft,
): Promise<RuleWrite<Rule>> {
  const result = id ? await replaceRule(id, draft) : await createRule(draft)

  written()

  return result
}

export async function dropRule(id: string): Promise<RuleWrite<RuleRetirement>> {
  const result = await deleteRule(id)

  written()

  return result
}

export async function turnRule(
  id: string,
  enabled: boolean,
): Promise<RuleWrite<number>> {
  const result = await switchRule(id, enabled)

  written()

  return result
}

export async function rehearseRule(
  draft: RuleDraft,
  id?: string,
): Promise<RuleWrite<RulePreview>> {
  return previewRule(draft, id)
}

export async function weighRule(
  draft: RuleDraft,
  id?: string,
): Promise<RuleWrite<RuleImpact>> {
  return impactOfRule(draft, id)
}

export async function applyRules(
  id: string,
): Promise<RuleWrite<RuleApplication>> {
  const result = await applyRulesNow(id)

  written()

  return result
}
