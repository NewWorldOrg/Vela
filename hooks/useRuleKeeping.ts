'use client'

import { useState, useTransition } from 'react'

import { SIGNED_OUT } from '@/lib/rules-signed-out'
import type {
  Rule,
  RuleDraft,
  RuleImpact,
  RuleRetirement,
  RuleWrite,
} from '@/repository/rules'

export interface RuleKeepingActions {
  onSave: (id: string | undefined, draft: RuleDraft) => Promise<RuleWrite<Rule>>
  onDelete: (id: string) => Promise<RuleWrite<RuleRetirement>>
  onImpact: (draft: RuleDraft, id?: string) => Promise<RuleWrite<RuleImpact>>
}

export interface RuleKeeping {
  pending: boolean
  refusal?: string
  refuse: (result: RuleWrite<unknown>) => void
  naming?: string
  impact?: RuleImpact
  leaving?: RuleImpact
  confirming: boolean
  setConfirming: (open: boolean) => void
  retiring: boolean
  setRetiring: (open: boolean) => void
  weigh: () => void
  save: () => void
  retire: () => void
  remove: () => void
}

function draftOf(rule: Rule): RuleDraft {
  return {
    name: rule.name,
    terms: rule.terms,
    priority: rule.priority,
    enabled: rule.enabled,
    marginBeforeSeconds: rule.marginBeforeSeconds,
    marginAfterSeconds: rule.marginAfterSeconds,
    encodeWhenRecorded: rule.encodeWhenRecorded,
  }
}

function refusalOf(result: RuleWrite<unknown>): string | undefined {
  if (result.state === 'ok') {
    return undefined
  }

  return result.state === 'unauthenticated' ? SIGNED_OUT : result.message
}

export function useRuleKeeping({
  rule,
  actions,
  drafted,
  onSaved,
  onDeleted,
}: {
  rule?: Rule
  actions?: RuleKeepingActions
  drafted: () => RuleDraft | undefined
  onSaved: (saved: Rule) => void
  onDeleted: () => void
}): RuleKeeping {
  const [refusal, setRefusal] = useState<string>()
  const [naming, setNaming] = useState<string>()
  const [impact, setImpact] = useState<RuleImpact>()
  const [leaving, setLeaving] = useState<RuleImpact>()
  const [confirming, setConfirming] = useState(false)
  const [retiring, setRetiring] = useState(false)
  const [pending, startTransition] = useTransition()

  const refuse = (result: RuleWrite<unknown>): void =>
    setRefusal(refusalOf(result))

  const weigh = (): void => {
    const draft = drafted()

    if (!draft || !actions) {
      return
    }

    setNaming(draft.name)
    setImpact(undefined)
    setConfirming(true)

    startTransition(async () => {
      const result = await actions.onImpact(draft, rule?.id)

      refuse(result)

      if (result.state === 'ok') {
        setImpact(result.data)

        return
      }

      setConfirming(false)
    })
  }

  const save = (): void => {
    const draft = drafted()

    if (!draft || !actions) {
      setConfirming(false)

      return
    }

    startTransition(async () => {
      const result = await actions.onSave(rule?.id, draft)

      setConfirming(false)
      refuse(result)

      if (result.state === 'ok') {
        onSaved(result.data)
      }
    })
  }

  const retire = (): void => {
    if (!rule || !actions) {
      return
    }

    setLeaving(undefined)
    setRetiring(true)

    startTransition(async () => {
      const result = await actions.onImpact(draftOf(rule), rule.id)

      refuse(result)

      if (result.state === 'ok') {
        setLeaving(result.data)

        return
      }

      setRetiring(false)
    })
  }

  const remove = (): void => {
    if (!rule || !actions) {
      return
    }

    startTransition(async () => {
      const result = await actions.onDelete(rule.id)

      setRetiring(false)

      if (result.state === 'ok') {
        onDeleted()

        return
      }

      refuse(result)
    })
  }

  return {
    pending,
    refusal,
    refuse,
    naming,
    impact,
    leaving,
    confirming,
    setConfirming,
    retiring,
    setRetiring,
    weigh,
    save,
    retire,
    remove,
  }
}
