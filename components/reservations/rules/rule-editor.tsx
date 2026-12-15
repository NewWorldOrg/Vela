'use client'

import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useTransition,
} from 'react'
import type { Route } from 'next'
import Link from 'next/link'

import { formatMoment } from '@/lib/format'
import { RULE_TAKES_SHOWN, ruleNarrowsAnything } from '@/lib/rules'
import type { RuleEntry, RuleEntryProblem } from '@/lib/rule-entry'
import {
  draftedOf,
  entryOf,
  roughDraftOf,
  termsOfEntry,
  termsProblemOf,
} from '@/lib/rule-entry'
import { cn } from '@/lib/utils'
import type { GuideChannel } from '@/repository/programs'
import type {
  Rule,
  RuleDraft,
  RulePreview,
  RuleTerms,
} from '@/repository/rules'
import {
  SEARCH_DEFAULT_PER_PAGE,
  SEARCH_DEFAULT_SORT,
  searchQueryOf,
} from '@/repository/search-options'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'
import { EmptyState } from '@/components/vela/empty-state'
import {
  Field,
  FieldError,
  FieldLabel,
  RequiredMark,
} from '@/components/vela/field'
import { TrashIcon } from '@/components/vela/icons'
import type { RuleActions } from '@/components/reservations/rules-view'
import { useRuleKeeping } from '@/hooks/useRuleKeeping'
import { Count } from '@/components/reservations/rules/count'
import { Excluded } from '@/components/reservations/rules/excluded'
import { RuleLabel } from '@/components/reservations/rules/rule-label'
import {
  ON_THE_PANEL,
  RuleTermsFields,
} from '@/components/reservations/rules/rule-terms-fields'
import { RuleKeepingFields } from '@/components/reservations/rules/rule-keeping-fields'
import { RuleKeepingDialogs } from '@/components/reservations/rules/rule-keeping-dialogs'

const MATCHES_SETTLE_MS = 500

export function RuleEditor({
  rule,
  terms,
  channels,
  actions,
  onOpen,
  onClose,
}: {
  rule?: Rule
  terms: RuleTerms
  channels: GuideChannel[]
  actions: RuleActions
  onOpen: (id: string) => void
  onClose: () => void
}) {
  const id = useId()
  const [entry, setEntry] = useState<RuleEntry>(() => entryOf(rule, terms))
  const [problem, setProblem] = useState<RuleEntryProblem>()
  const [preview, setPreview] = useState<RulePreview>()
  const [shownFor, setShownFor] = useState<string>()
  const [, startPreviewing] = useTransition()

  const asks = useRef(0)

  const amend = (part: Partial<RuleEntry>): void => {
    setEntry((previous) => ({ ...previous, ...part }))
  }

  const asked: RuleTerms = termsOfEntry(entry)
  const conditions = JSON.stringify(asked)
  const stale = preview !== undefined && shownFor !== conditions
  const written = searchQueryOf({
    ...asked,
    sort: SEARCH_DEFAULT_SORT,
    perPage: SEARCH_DEFAULT_PER_PAGE,
    page: 1,
  })
  const searched = (written ? `/search?${written}` : '/search') as Route

  const drafted = (): RuleDraft | undefined => {
    const read = draftedOf(entry)

    if (read.state === 'wrong') {
      setProblem(read.problem)

      return undefined
    }

    setProblem(undefined)

    return read.draft
  }

  const keeping = useRuleKeeping({
    rule,
    actions,
    drafted,
    onSaved: (saved) => {
      if (!rule) {
        onOpen(saved.id)
      }
    },
    onDeleted: onClose,
  })

  const rehearse = useEffectEvent((opening: boolean): void => {
    if (opening && !ruleNarrowsAnything(asked)) {
      return
    }

    const narrowed = termsProblemOf(asked)

    if (narrowed) {
      setProblem(narrowed)

      return
    }

    setProblem((named) =>
      named?.field === 'terms' || named?.field === 'period' ? undefined : named,
    )

    const draft = roughDraftOf(entry)
    const askedFor = conditions

    asks.current += 1

    const ask = asks.current

    startPreviewing(async () => {
      const result = await actions.onPreview(draft, rule?.id)

      if (ask !== asks.current) {
        return
      }

      keeping.refuse(result)

      if (result.state === 'ok') {
        setPreview(result.data)
        setShownFor(askedFor)
      }
    })
  })

  const lookedFor = useRef<string>(undefined)

  useEffect(() => {
    if (lookedFor.current === undefined) {
      lookedFor.current = conditions
      rehearse(true)

      return
    }

    if (lookedFor.current === conditions) {
      return
    }

    const timer = setTimeout(() => {
      lookedFor.current = conditions
      rehearse(false)
    }, MATCHES_SETTLE_MS)

    return () => clearTimeout(timer)
  }, [conditions])

  return (
    <section
      aria-label={rule ? rule.name : '新しいルール'}
      className="min-w-0 rounded-xl bg-surface px-6 pt-5 pb-6 phone:-mx-1 phone:px-4"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="min-w-0 flex-1 text-section font-bold text-ink">
          {rule ? rule.name : '新しいルール'}
        </h2>
        <span className="flex items-center gap-2.5">
          <FieldLabel
            htmlFor={`${id}-enabled`}
            className="text-ui font-medium text-ink-2"
          >
            有効
          </FieldLabel>
          <Switch
            id={`${id}-enabled`}
            checked={entry.enabled}
            onCheckedChange={(next) => amend({ enabled: next })}
          />
        </span>
      </div>
      {rule && (
        <p className="mt-1 text-sub text-ink-2">
          作成 <span className="font-code">{formatMoment(rule.createdAt)}</span>
        </p>
      )}

      <div className="mt-5 flex flex-col gap-[calc(18rem/16)]">
        <Field>
          <RuleLabel htmlFor={`${id}-name`}>
            ルール名
            <RequiredMark />
          </RuleLabel>
          <Input
            id={`${id}-name`}
            value={entry.name}
            aria-invalid={problem?.field === 'name' || undefined}
            aria-describedby={
              problem?.field === 'name' ? `${id}-name-error` : undefined
            }
            onChange={(event) => amend({ name: event.target.value })}
            className={ON_THE_PANEL}
          />
          <span aria-live="polite">
            {problem?.field === 'name' && (
              <FieldError id={`${id}-name-error`}>{problem.text}</FieldError>
            )}
          </span>
        </Field>

        <RuleTermsFields
          entry={entry}
          amend={amend}
          channels={channels}
          problem={problem}
        />
      </div>

      <RuleKeepingFields
        entry={entry}
        amend={amend}
        problem={problem}
        className="mt-6 border-t border-hair pt-5"
      />

      <section
        aria-labelledby="rule-matches"
        className="mt-6 border-t border-hair pt-5"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 id="rule-matches" className="text-ui font-semibold text-ink">
            {preview ? (
              <>
                この条件に一致する今後の番組{' '}
                <span className="font-code">{preview.matched}</span> 件
              </>
            ) : (
              'この条件に一致する今後の番組'
            )}
          </h3>
          <Button variant="tone" size="sm" asChild className="ml-auto">
            <Link href={searched}>番組検索へ</Link>
          </Button>
        </div>

        {preview && (
          <div className={cn('mt-2 flex flex-col gap-3', stale && 'grayscale')}>
            <span
              className={cn(
                'block text-sub text-ink-2',
                stale && '[&_b]:text-ink-2',
              )}
            >
              一致 <Count value={preview.matched} /> 件 / 新しく作られる{' '}
              <Count value={preview.making} /> 件 / 予約済み{' '}
              <Count value={preview.alreadyReserved} /> 件 / 競合{' '}
              <Count value={preview.contended} /> 件
            </span>
            <Excluded excluded={preview.excluded} as="p" />
            {preview.takes.length === 0 ? (
              <EmptyState usher={null} title="条件に合う番組がありません" />
            ) : (
              <>
                <ul className="flex flex-col">
                  {preview.takes.map((take) => (
                    <li
                      key={take.id}
                      className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 gap-y-0.5 border-b border-hair py-2.5 last:border-b-0 max-[700px]:grid-cols-[minmax(0,1fr)_auto]"
                    >
                      <span className="font-code text-ui whitespace-nowrap text-ink-2 max-[700px]:col-span-2">
                        {take.whenLabel}
                      </span>
                      <span className="min-w-0 text-ui font-semibold text-ink">
                        {take.title}
                      </span>
                      <span className="flex items-center justify-end gap-2.5">
                        <span className="text-ui whitespace-nowrap text-ink-2">
                          {take.channelName}
                        </span>
                        {take.alreadyReserved ? (
                          <Badge variant="mute">予約済み</Badge>
                        ) : take.verdict === 'contended' ? (
                          <Badge variant="err">競合</Badge>
                        ) : (
                          <Badge variant="ok">確保</Badge>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                {preview.matched > preview.takes.length && (
                  <p className="text-note text-ink-2">
                    先の <Count value={RULE_TAKES_SHOWN} />{' '}
                    件だけを載せています。
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <Button disabled={keeping.pending} onClick={keeping.weigh}>
          保存
        </Button>
        {rule && (
          <Button
            variant="danger"
            disabled={keeping.pending}
            onClick={keeping.retire}
          >
            <TrashIcon />
            削除
          </Button>
        )}
        <Button
          variant="tone"
          disabled={keeping.pending}
          onClick={onClose}
          className="ml-auto"
        >
          閉じる
        </Button>
      </div>

      <span aria-live="polite">
        {keeping.refusal && (
          <InlineAlert tone="warn" className="mt-2.5">
            {keeping.refusal}
          </InlineAlert>
        )}
      </span>

      <RuleKeepingDialogs rule={rule} keeping={keeping} />
    </section>
  )
}
