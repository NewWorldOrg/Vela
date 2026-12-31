'use client'

import type { KeyboardEvent, ReactElement } from 'react'
import { useEffect, useId, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import type { Route } from 'next'
import { usePathname, useRouter } from 'next/navigation'

import { RULE_PARAM, ruleNarrowsAnything } from '@/lib/rules'
import {
  draftedOf,
  keepingEntryOf,
  searchDraftOfEntry,
  termsEntryOfAsked,
  termsEntryOfSearch,
  termsOfEntry,
} from '@/lib/rule-entry'
import type {
  RuleEntryProblem,
  RuleKeepingEntry,
  RuleTermsEntry,
} from '@/lib/rule-entry'
import type { RuleDraft } from '@/repository/rules'
import { useRuleKeeping } from '@/hooks/useRuleKeeping'
import { useSearchPreview } from '@/hooks/useSearchPreview'
import {
  hitJudgingOf,
  weighingStill,
  type ReadSearchPreview,
} from '@/lib/search-preview'
import { InlineAlert } from '@/components/vela/inline-alert'
import { cn } from '@/lib/utils'
import type { SearchOutcome, SearchResult } from '@/repository/search'
import {
  EMPTY_SEARCH_CONDITION,
  SEARCH_PER_PAGE_OPTIONS,
  SEARCH_SORT_OPTIONS,
  searchQueryOf,
  searchTermsOf,
  searchTermsQueryOf,
  searchViewingOf,
} from '@/repository/search-options'
import type {
  SearchCondition,
  SearchSort,
  SearchTerms,
  SearchViewing,
} from '@/repository/search-options'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { EmptyState } from '@/components/vela/empty-state'
import {
  WAITING_LABEL,
  WaitingRows,
  waitsWhile,
} from '@/components/vela/waiting-rows'
import { IconButton } from '@/components/vela/icon-button'
import { Pager } from '@/components/vela/pager'
import {
  ChevronLeftIcon,
  CloseIcon,
  LinkIcon,
  SearchIcon,
} from '@/components/vela/icons'
import { ScreenMain } from '@/components/vela/screen-main'
import { pressable } from '@/lib/tactile'
import { PhoneBarLead } from '@/components/vela/phone-bar-lead'
import { BarSearchHolding } from '@/components/vela/bar-search'
import { OnAnUprightPhone } from '@/components/vela/on-an-upright-phone'
import { PhoneSearchHits } from '@/components/search/phone-search-hits'
import { HitDetail } from '@/components/search/hit-detail'
import { SearchHits } from '@/components/search/search-hits'
import { ConditionChips } from '@/components/search/condition-chips'
import { termsOf, type SearchDraft } from '@/lib/search-draft'
import { SidewaysPanes } from '@/components/vela/sideways-panes'
import { useToast } from '@/components/vela/toasts'
import { usePhoneOnItsSide } from '@/hooks/usePhone'
import type {
  Reserving,
  RuleSaving,
  SearchBesides,
} from '@/components/search/search-view'
import type { SearchHit } from '@/repository/search'
import {
  firstFew,
  recordingsHolding,
  reservationsAhead,
  rulesHolding,
  wordsOf,
} from '@/lib/search-sections'
import {
  RecordingsSection,
  ReservationsSection,
  SearchSection,
} from '@/components/search/search-sections'
import { RulesSection } from '@/components/search/rules-section'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { RuleTermsFields } from '@/components/reservations/rules/rule-terms-fields'
import { RuleKeepingDialogs } from '@/components/reservations/rules/rule-keeping-dialogs'
import {
  RuleSaveActions,
  SearchRuleSave,
  type RuleWeighing,
} from '@/components/search/search-rule-save'
import { wayBackFrom } from '@/lib/way-back'
import { AlongTheWay } from '@/components/vela/way-back'

const SETTLES_AFTER_MS = 500

const BACK_TO_THE_GUIDE = cn(
  'tap-target flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink outline-none hover:bg-surface-2 focus-visible:shadow-ring [&_svg]:size-4',
  pressable,
)

const THE_COLUMN =
  'hidden min-[1000px]:sticky min-[1000px]:top-[calc(var(--top-bar)+16rem/16)] min-[1000px]:block min-[1000px]:max-h-[calc(100svh-var(--top-bar)-32rem/16-env(safe-area-inset-bottom))] min-[1000px]:overflow-y-auto min-[1000px]:overscroll-contain min-[1000px]:[scrollbar-gutter:stable]'

function addressedBy(href: string): URLSearchParams {
  const at = href.indexOf('?')

  return new URLSearchParams(at < 0 ? '' : href.slice(at + 1))
}

function insteadOfHits(
  waiting: boolean,
  outcome: SearchOutcome,
): ReactElement | null {
  if (waiting && outcome.state !== 'searched') {
    return <WaitingRows rows={6} className="mt-6" aria-label={WAITING_LABEL} />
  }

  if (outcome.state === 'idle') {
    return (
      <EmptyState
        title="まだ検索結果がありません"
        titleLevel={2}
        className="mt-10 max-w-[calc(560rem/16)]"
      />
    )
  }

  if (outcome.state === 'refused') {
    return (
      <EmptyState
        title="この条件では検索できません"
        titleLevel={2}
        className="mt-10 max-w-[calc(560rem/16)]"
      >
        {outcome.message}
      </EmptyState>
    )
  }

  return null
}

function holdBackTheEnterThatSettlesAConversion(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.nativeEvent.isComposing) {
    event.preventDefault()
  }
}

const QUIET_CHOICE =
  'h-8 w-fit gap-1 rounded-full bg-surface pr-2.5 pl-3 text-ui font-medium text-ink transition-[background-color,transform] duration-[140ms] ease-toy enabled:hover:bg-surface-2 enabled:active:scale-[0.98] [&_svg]:size-3.5'

export function SearchScreen({
  result,
  onReserve,
  onCancel,
  onRestore,
  onStop,
  noticing,
  saving,
  refusal,
  besides,
  onAsk,
  onReadPreview,
}: Reserving & {
  result: SearchResult
  saving?: RuleSaving
  refusal?: string
  besides?: SearchBesides
  onAsk?: (key: string) => void
  onReadPreview: ReadSearchPreview
}) {
  const sideways = usePhoneOnItsSide()
  const [chosenId, choose] = useState<string>()
  const formId = useId()
  const router = useRouter()
  const pathname = usePathname()
  const say = useToast()
  const { condition, channels, outcome } = result

  const rule = saving?.rule
  const saveId = useId()

  const [entry, setEntry] = useState<RuleTermsEntry>(() =>
    termsEntryOfAsked(searchTermsOf(condition), rule?.terms),
  )
  const [keep, setKeep] = useState<RuleKeepingEntry>(() => keepingEntryOf(rule))
  const [problem, setProblem] = useState<RuleEntryProblem>()
  const [sheetOpen, setSheetOpen] = useState(false)
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(settling.current), [])

  const draft: SearchDraft = searchDraftOfEntry(entry)

  const [waiting, startWaiting] = useTransition()

  const hrefOf = (next: SearchCondition, ruleId = rule?.id): Route => {
    const written = [
      searchQueryOf(next),
      ruleId ? `${RULE_PARAM}=${encodeURIComponent(ruleId)}` : '',
    ]
      .filter((part) => part !== '')
      .join('&')

    return (written ? `${pathname}?${written}` : pathname) as Route
  }

  const go = (next: SearchCondition, push = false): void => {
    const navigate = push ? router.push : router.replace

    startWaiting(() => navigate(hrefOf(next), { scroll: false }))
  }

  const askingOf = (terms: SearchTerms): SearchCondition => ({
    ...terms,
    ...searchViewingOf(condition),
    page: 1,
  })

  const amend = (part: Partial<SearchDraft>): void =>
    setEntry((previous) => ({ ...previous, ...part }))

  const settle = (part: Partial<SearchDraft> = {}): void => {
    const next = { ...entry, ...part }
    const terms = termsOf(searchDraftOfEntry(next))

    setEntry(next)

    if (
      searchTermsQueryOf(terms) !== searchTermsQueryOf(searchTermsOf(condition))
    ) {
      go(askingOf(terms), true)
    }
  }

  const show = (part: Partial<SearchViewing>, push = false): void =>
    go({ ...condition, ...part }, push)

  const clear = (): void => {
    setEntry(termsEntryOfSearch(searchTermsOf(EMPTY_SEARCH_CONDITION)))
    go(EMPTY_SEARCH_CONDITION)
  }

  const ask = (next: RuleTermsEntry): void => {
    const terms = termsOf(searchDraftOfEntry(next))
    const key = searchTermsQueryOf(terms)

    if (key === searchTermsQueryOf(searchTermsOf(condition))) {
      return
    }

    onAsk?.(key)
    go(askingOf(terms))
  }

  const amendInTheColumn = (part: Partial<RuleTermsEntry>): void => {
    const next = { ...entry, ...part }

    setEntry(next)
    clearTimeout(settling.current)
    settling.current = setTimeout(() => {
      settling.current = undefined
      ask(next)
    }, SETTLES_AFTER_MS)
  }

  const askNow = (): void => {
    if (settling.current === undefined) {
      return
    }

    clearTimeout(settling.current)
    settling.current = undefined
    ask(entry)
  }

  const amendKeep = (part: Partial<RuleKeepingEntry>): void =>
    setKeep((previous) => ({ ...previous, ...part }))

  const drafted = (): RuleDraft | undefined => {
    const read = draftedOf({ ...entry, ...keep })

    if (read.state === 'wrong') {
      setProblem(read.problem)

      return undefined
    }

    setProblem(undefined)

    return read.draft
  }

  const keeping = useRuleKeeping({
    rule,
    actions: saving?.actions,
    drafted,
    onSaved: (saved) => {
      setSheetOpen(false)

      if (!rule) {
        startWaiting(() =>
          router.replace(hrefOf(condition, saved.id), { scroll: false }),
        )
      }
    },
    onDeleted: () =>
      startWaiting(() =>
        router.replace(hrefOf(condition, undefined), { scroll: false }),
      ),
  })

  const terms: SearchTerms = termsOf(draft)
  const asking = askingOf(terms)
  const found = outcome.state === 'searched' ? outcome.found : undefined
  const instead = insteadOfHits(waiting, outcome)
  const written: string = searchQueryOf(asking)
  const href: string = hrefOf(asking)
  const narrowing: boolean = ruleNarrowsAnything(termsOfEntry(entry))
  const weighed = useSearchPreview(saving?.weighing?.asked, onReadPreview)
  const matched =
    (weighed.state === 'ok' ? weighed.preview.matched : found?.total) ?? 0
  const judging = hitJudgingOf(weighed)
  const weighing: RuleWeighing = {
    still: weighingStill(weighed),
    unread: weighed.state === 'unread' ? weighed.message : undefined,
  }
  const words = (found ? condition.q : undefined)?.split(/\s+/) ?? []
  const chosen =
    found?.hits.find((hit) => hit.id === chosenId) ?? found?.hits[0]

  const hitsOf = (all: boolean | undefined): ReactElement | null => {
    if (!found) {
      return null
    }

    if (found.hits.length === 0) {
      return (
        <EmptyState
          title="条件に合う番組がありません"
          className="mt-6 max-w-[calc(560rem/16)]"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" variant="tone" onClick={clear}>
                条件を解除
              </Button>
              <Button size="sm" variant="tone" asChild>
                <Link href="/guide">番組表へ</Link>
              </Button>
            </div>
          }
        />
      )
    }

    const shownHits = [...firstFew(found.hits, all !== false)]

    return (
      <>
        {sideways && (
          <SidewaysPanes
            detailLabel="番組の詳細"
            list={
              <>
                <PhoneSearchHits
                  hits={shownHits}
                  words={words}
                  saving={saveButton}
                  judging={judging}
                  onReserve={onReserve}
                  onCancel={onCancel}
                  onRestore={onRestore}
                  onStop={onStop}
                  chosenId={chosen?.id}
                  onChoose={(hit) => choose(hit.id)}
                  className="mx-0"
                />
                {found.lastPage > 1 && (
                  <Pager
                    total={found.total}
                    page={found.page}
                    lastPage={found.lastPage}
                    onPage={(page) => show({ page }, true)}
                    className="mx-4 my-3"
                  />
                )}
              </>
            }
            detail={
              chosen && (
                <HitDetail
                  hit={chosen}
                  words={words}
                  onReserve={onReserve}
                  noticing={noticing}
                />
              )
            }
          />
        )}
        <OnAnUprightPhone>
          <PhoneSearchHits
            hits={found.hits}
            unfolded={all}
            words={words}
            saving={saveButton}
            judging={judging}
            onReserve={onReserve}
            onCancel={onCancel}
            onRestore={onRestore}
            onStop={onStop}
          />
        </OnAnUprightPhone>
        <div className="phone:hidden">
          <SearchHits
            hits={found.hits}
            unfolded={all}
            words={words}
            onReserve={onReserve}
            onCancel={onCancel}
            onRestore={onRestore}
            onStop={onStop}
            judging={judging}
          />
        </div>
      </>
    )
  }

  const asked = found ? wordsOf(condition.q) : []
  const now = new Date()

  const besidesOf = (around: SearchBesides): ReactElement | null => {
    if (asked.length === 0) {
      return null
    }

    const reservations = reservationsAhead(around.reservations, asked, now)
    const recordings = recordingsHolding(around.recordings, asked)
    const rules = rulesHolding(around.rules, asked)

    if (reservations.length + recordings.length + rules.length === 0) {
      return null
    }

    return (
      <>
        {reservations.length > 0 && (
          <ReservationsSection
            reservations={reservations}
            words={asked}
            onCancel={onCancel}
            onRestore={onRestore}
            onStop={onStop}
          />
        )}
        {recordings.length > 0 && (
          <RecordingsSection recordings={recordings} words={asked} />
        )}
        {rules.length > 0 && (
          <RulesSection
            rules={rules}
            words={asked}
            channels={channels}
            onApply={around.onApply}
          />
        )}
      </>
    )
  }

  const others = besides ? besidesOf(besides) : null

  const everyRule =
    besides && outcome.state === 'idle' && !waiting ? (
      <RulesSection
        alone
        rules={besides.rules}
        words={[]}
        channels={channels}
        onApply={besides.onApply}
      />
    ) : null

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href}`)
      say({ text: 'コピーしました' })
    } catch {
      say({ text: 'コピーできません' })
    }
  }

  const conditions = (place: string) => (
    <ConditionChips
      draft={draft}
      channels={channels}
      amend={amend}
      settle={settle}
      formId={formId}
      clear={written !== '' ? clear : undefined}
      className={place}
    />
  )

  const saveButton = saving && (
    <Button
      variant="tone"
      size="sm"
      className="ml-auto"
      onClick={() => setSheetOpen(true)}
    >
      ルールとして保存
    </Button>
  )

  const clearWords = draft.q !== '' && (
    <button
      type="button"
      aria-label="キーワードを消す"
      onClick={() => amend({ q: '' })}
      className={cn(
        'tap-target flex size-[calc(22rem/16)] shrink-0 items-center justify-center rounded-full bg-surface-2 text-ink-2 outline-none focus-visible:shadow-ring [&_svg]:size-3',
        pressable,
      )}
    >
      <CloseIcon />
    </button>
  )

  const tools = (
    <>
      <IconButton
        aria-label="この条件の URL をコピー"
        title="この条件の URL をコピー"
        className="size-10"
        onClick={() => void copy()}
      >
        <LinkIcon />
      </IconButton>
      {saving && (
        <Button
          variant="tone"
          className="min-[1000px]:hidden"
          onClick={() => setSheetOpen(true)}
        >
          ルールとして保存
        </Button>
      )}
    </>
  )
  const sectioned = !everyRule && !instead && found !== undefined
  const sortControls = (
    <span className="flex items-center gap-2 phone:hidden">
      {found && found.hits.length > 0 && (
        <>
          <Select
            value={condition.sort}
            onValueChange={(value) =>
              show({ sort: value as SearchSort, page: 1 })
            }
          >
            <SelectTrigger
              size="sm"
              aria-label="並び替え"
              className={QUIET_CHOICE}
            >
              {
                SEARCH_SORT_OPTIONS.find((o) => o.value === condition.sort)
                  ?.label
              }
            </SelectTrigger>
            <SelectContent>
              {SEARCH_SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(condition.perPage)}
            onValueChange={(value) => show({ perPage: Number(value), page: 1 })}
          >
            <SelectTrigger
              size="sm"
              aria-label="表示件数"
              className={QUIET_CHOICE}
            >
              {condition.perPage} 件ずつ
            </SelectTrigger>
            <SelectContent>
              {SEARCH_PER_PAGE_OPTIONS.map((count) => (
                <SelectItem key={count} value={String(count)}>
                  {count} 件ずつ
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      )}
      {tools}
    </span>
  )

  return (
    <AlongTheWay way={wayBackFrom('search', addressedBy(hrefOf(condition)))}>
      <ScreenMain
        width="reading"
        className="px-3.5 pt-3.5 pb-16 min-[701px]:px-6 min-[1366px]:px-10 upright:pt-0.5 sideways:pt-0"
      >
        <BarSearchHolding words={condition.q ?? ''} />
        <PhoneBarLead>
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-surface pr-2 pl-3.5 text-ink-2 focus-within:shadow-ring sideways:max-w-[calc(240rem/16)] sideways:shrink-0">
            <SearchIcon className="size-4 shrink-0" />
            <input
              form={formId}
              type="search"
              enterKeyHint="search"
              aria-label="キーワード"
              autoFocus={outcome.state === 'idle'}
              value={draft.q}
              onChange={(event) => amend({ q: event.target.value })}
              className="h-full min-w-0 flex-1 bg-transparent text-body text-ink caret-accent outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {clearWords}
          </label>
          {sideways &&
            conditions(
              'min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_88%,transparent)]',
            )}
        </PhoneBarLead>
        <OnAnUprightPhone>
          {conditions(
            '-mx-3.5 mb-2 overflow-x-auto px-3.5 pt-0.5 pb-1 [scrollbar-width:none]',
          )}
        </OnAnUprightPhone>

        <h1 className="sr-only">番組検索</h1>
        <div className="min-[1000px]:mt-2 min-[1000px]:grid min-[1000px]:grid-cols-[calc(380rem/16)_minmax(0,1fr)] min-[1000px]:items-start min-[1000px]:gap-8 sideways:flex sideways:min-h-0 sideways:flex-1 sideways:flex-col">
          <div data-slot="search-column" className={THE_COLUMN}>
            <div className="rounded-xl bg-surface px-5 pt-4 pb-5">
              {refusal && (
                <InlineAlert tone="warn" className="mb-4">
                  {refusal}
                </InlineAlert>
              )}
              {rule && (
                <h2 className="mb-4 text-section font-bold text-ink">
                  編集中: {rule.name}
                </h2>
              )}
              <div className="grid gap-y-[calc(18rem/16)]">
                <RuleTermsFields
                  entry={entry}
                  amend={amendInTheColumn}
                  onLeave={askNow}
                  channels={channels}
                  problem={problem}
                  stacked
                />
              </div>
              {saving && (
                <section
                  aria-labelledby={rule ? undefined : `${saveId}-heading`}
                  aria-label={rule ? `編集中: ${rule.name}` : undefined}
                  className="mt-6 border-t border-hair pt-5"
                >
                  {!rule && (
                    <h2
                      id={`${saveId}-heading`}
                      className="mb-4 text-title font-bold text-ink"
                    >
                      ルールとして保存
                    </h2>
                  )}
                  <SearchRuleSave
                    rule={rule}
                    keep={keep}
                    keyword={entry.q}
                    amend={amendKeep}
                    problem={problem}
                    narrowing={narrowing}
                    matched={matched}
                    weighing={weighing}
                    keeping={keeping}
                    actionsApart
                  />
                </section>
              )}
              {saving && (
                <RuleSaveActions
                  rule={rule}
                  narrowing={narrowing}
                  matched={matched}
                  weighing={weighing}
                  keeping={keeping}
                  pinned
                />
              )}
            </div>
          </div>
          <div className="min-w-0 sideways:flex sideways:min-h-0 sideways:flex-1 sideways:flex-col">
            <form
              id={formId}
              role="search"
              className="mt-2 flex items-center gap-3.5 phone:hidden min-[1000px]:hidden"
              onKeyDown={holdBackTheEnterThatSettlesAConversion}
              onSubmit={(event) => {
                event.preventDefault()
                go(asking, true)
              }}
            >
              <Link
                href="/guide"
                aria-label="番組表へ"
                className={BACK_TO_THE_GUIDE}
              >
                <ChevronLeftIcon />
              </Link>
              <label className="flex h-[calc(52rem/16)] max-w-[calc(760rem/16)] min-w-0 flex-1 items-center gap-2.5 rounded-full bg-surface pr-3.5 pl-5 text-ink-2 transition-shadow duration-[140ms] ease-toy focus-within:shadow-[0_0_0_2px_var(--bg),0_0_0_4px_var(--ink)]">
                <SearchIcon className="size-5 shrink-0" />
                <input
                  type="search"
                  enterKeyHint="search"
                  aria-label="キーワード"
                  autoFocus={outcome.state === 'idle'}
                  value={draft.q}
                  onChange={(event) => amend({ q: event.target.value })}
                  className="h-full min-w-0 flex-1 bg-transparent text-heading text-ink caret-accent outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {clearWords}
              </label>
              <button type="submit" hidden>
                検索
              </button>
            </form>
            {conditions('mt-4 flex-wrap phone:hidden min-[1000px]:hidden')}
            {rule && (
              <p className="mt-4 text-ui font-semibold text-ink phone:mt-1 min-[1000px]:hidden">
                編集中: {rule.name}
              </p>
            )}

            {!sectioned && (
              <div className="mt-[calc(22rem/16)] flex max-w-[calc(1180rem/16)] flex-wrap items-center gap-x-2 gap-y-2 phone:hidden">
                <div className="ml-auto flex items-center gap-2">{tools}</div>
              </div>
            )}

            {everyRule ??
              instead ??
              (found && (
                <div className="mt-[calc(22rem/16)] phone:mt-0 sideways:flex sideways:min-h-0 sideways:flex-1 sideways:flex-col">
                  <div className="flex flex-col gap-10 phone:gap-8">
                    <SearchSection
                      name="broadcasts"
                      title="これからの放送"
                      count={found.total}
                      listed={found.hits.length}
                      aside={sortControls}
                      waiting={waiting}
                      startsOpen={found.page > 1}
                      alone={!others}
                      below={
                        found.lastPage > 1 && (
                          <Pager
                            total={found.total}
                            page={found.page}
                            lastPage={found.lastPage}
                            onPage={(page) => show({ page }, true)}
                            className="mt-6 max-w-[calc(1180rem/16)] upright:mt-4 sideways:hidden"
                          />
                        )
                      }
                    >
                      {hitsOf}
                    </SearchSection>
                    {others && (
                      <div
                        {...waitsWhile(waiting)}
                        className={cn(
                          'flex flex-col gap-10 phone:gap-8',
                          waitsWhile(waiting).className,
                        )}
                      >
                        {others}
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
        {saving && (
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetContent side="bottom" aria-describedby={undefined}>
              <SheetHeader className="pr-12">
                <SheetTitle>
                  {rule ? `編集中: ${rule.name}` : 'ルールとして保存'}
                </SheetTitle>
              </SheetHeader>
              <SheetBody className="max-h-[70svh] pb-[calc(13rem/16+env(safe-area-inset-bottom))]">
                <SearchRuleSave
                  rule={rule}
                  keep={keep}
                  keyword={entry.q}
                  amend={amendKeep}
                  problem={problem}
                  narrowing={narrowing}
                  matched={matched}
                  weighing={weighing}
                  keeping={keeping}
                  onSheet
                />
              </SheetBody>
            </SheetContent>
          </Sheet>
        )}
        <RuleKeepingDialogs rule={rule} keeping={keeping} />
      </ScreenMain>
    </AlongTheWay>
  )
}
