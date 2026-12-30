'use client'

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'
import Link from 'next/link'
import type { Route } from 'next'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { addressWith } from '@/lib/path'
import {
  guideLayoutOf,
  isOnAir,
  NONE_SHOWN_BEFORE,
  type ShownColumns,
  withColumnsShown,
} from '@/lib/guide'
import type { GuideMover } from '@/lib/guide-days'
import type { ReadGuideDay } from '@/lib/guide-day-read'
import { yetToStart, type Noticing } from '@/lib/notifications'
import { cn } from '@/lib/utils'
import { useSubChannelsFolded } from '@/hooks/useSubChannelsFolded'
import { CHANNEL_KINDS } from '@/repository/channels'
import type {
  CollectNowResult,
  CollectScope,
  CollectionStatus,
  RebuildResult,
} from '@/repository/collection'
import type {
  GuideDay,
  GuideResult,
  Program,
  ProgramExtras,
} from '@/repository/programs'
import type {
  ReservationRevision,
  ReservationWrite,
} from '@/repository/reservations'
import type { RecordingStopped } from '@/repository/recordings'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/vela/banner'
import { EmptyState } from '@/components/vela/empty-state'
import { BAND_CONTROL, BAND_PRESS } from '@/lib/band'
import { pressable } from '@/lib/tactile'
import { DatePager } from '@/components/vela/date-pager'
import { PhoneBarButton } from '@/components/vela/phone-bar-button'
import { PhoneBarLead } from '@/components/vela/phone-bar-lead'
import { PhoneBarLink } from '@/components/vela/phone-bar-link'
import { PhoneBarTools } from '@/components/vela/phone-bar-tools'
import { OnAPhone } from '@/components/vela/on-a-phone'
import { ReserveCircle } from '@/components/guide/reserve-circle'
import { SegmentedControl } from '@/components/vela/segmented-control'
import { SubChannelToggle } from '@/components/vela/sub-channel-toggle'
import {
  AntennaIcon,
  ChevronDownIcon,
  ClockIcon,
  FilterIcon,
  SearchIcon,
} from '@/components/vela/icons'
import { CollectionDrawer } from '@/components/guide/collection-drawer'
import { GuideGrid } from '@/components/guide/guide-grid'
import { guideGlyphLoadsOf } from '@/lib/guide-glyphs'
import { ProgramPanel } from '@/components/guide/program-panel'
import { ProgramBooking } from '@/components/guide/program-booking'
import { ProgramDetailBody } from '@/components/guide/program-detail-body'
import { ChannelStrip } from '@/components/guide/channel-strip'
import { ChannelDayList } from '@/components/guide/channel-day-list'
import { useLaidGuide } from '@/hooks/useLaidGuide'
import { usePhoneUpright } from '@/hooks/usePhone'
import { ScreenMain } from '@/components/vela/screen-main'
import {
  FilterFoldButton,
  foldedFiltersOf,
} from '@/components/vela/filter-fold-button'
import { Sentences } from '@/components/vela/sentences'

export function GuideView({
  guide,
  collection,
  onCollectNow,
  onRebuild,
  onReserve,
  onCancel,
  onRestore,
  onRevise,
  onStop,
  onReadExtras,
  onReadDay,
  partial = false,
  noticing,
  subChannelsFolded = false,
}: {
  onRestore?: (id: string) => Promise<ReservationWrite>
  guide: GuideResult
  collection: CollectionStatus
  onCollectNow: (scope: CollectScope) => Promise<CollectNowResult>
  onRebuild: () => Promise<RebuildResult>
  onReserve: (programmeId: string) => Promise<ReservationWrite>
  onCancel: (id: string) => Promise<ReservationWrite>
  onRevise: (
    id: string,
    revision: ReservationRevision,
  ) => Promise<ReservationWrite>
  onStop: (id: string) => Promise<RecordingStopped>
  onReadExtras: (
    kind: string,
    date: string,
    id: string,
    channelId: string,
  ) => Promise<ProgramExtras | undefined>
  onReadDay: ReadGuideDay
  partial?: boolean
  noticing?: Noticing
  subChannelsFolded?: boolean
}) {
  const router = useRouter()
  const [waiting, startWaiting] = useTransition()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selected, setSelected] = useState<Program | null>(null)
  const [folded, fold] = useSubChannelsFolded(subChannelsFolded)
  const mover = useRef<GuideMover | null>(null)
  const lookedAt = useRef<number | null>(null)
  const laid = useLaidGuide({
    guide,
    partial,
    waiting,
    onReadDay,
    moverRef: mover,
    lookedAtRef: lookedAt,
  })
  const { continuous, day, dayOf, programs } = laid
  const [shownBefore, showBefore] = useState<ShownColumns>({
    kind: guide.kind,
    ids: NONE_SHOWN_BEFORE,
  })
  const layout = useMemo(
    () =>
      guideLayoutOf(
        guide.channels,
        programs,
        folded,
        continuous && shownBefore.kind === guide.kind
          ? shownBefore.ids
          : undefined,
      ),
    [guide.channels, guide.kind, programs, folded, continuous, shownBefore],
  )
  const shownNow = withColumnsShown(shownBefore, guide.kind, layout.channels)

  if (continuous && shownNow !== shownBefore) {
    showBefore(shownNow)
  }

  const foldable = layout.foldable
  const glyphLoads = useMemo(
    () => guideGlyphLoadsOf(guide.channels, laid.dayPrograms),
    [guide.channels, laid.dayPrograms],
  )

  const shown = selected
    ? (programs.find(
        (one) => one.id === selected.id && one.channelId === selected.channelId,
      ) ?? selected)
    : null
  const [panelOpen, setPanelOpen] = useState(false)
  const [collectionOpen, setCollectionOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [daysOpen, setDaysOpen] = useState(false)
  const [nowAsked, setNowAsked] = useState(0)
  const askNow = () => setNowAsked((asked) => asked + 1)
  const phone = usePhoneUpright()
  const [listedId, setListedId] = useState<string>()
  const listed =
    layout.channels.find((c) => c.id === listedId) ?? layout.channels[0]
  const listedPrograms = useMemo(
    () =>
      guide.programs
        .filter((p) => p.channelId === listed?.id)
        .sort((a, b) => a.startMin - b.startMin),
    [guide.programs, listed?.id],
  )
  const toolsId = useId()
  const daysId = useId()
  const narrowed =
    (guide.kind === 'terrestrial' ? 0 : 1) + (foldable && folded ? 1 : 0)
  const foldedOnAPhone = foldedFiltersOf(toolsOpen, 'handheld')

  const [extras, setExtras] = useState<
    Record<string, ProgramExtras | 'failed'>
  >({})
  const asked = useRef(new Set<string>())
  const extrasKeyOf = useCallback(
    (program: Program) => [guide.kind, program.channelId, program.id].join('|'),
    [guide.kind],
  )

  const select = useCallback(
    (program: Program) => {
      setSelected(program)
      setPanelOpen(true)

      const key = extrasKeyOf(program)

      if (program.items !== undefined || asked.current.has(key)) {
        return
      }

      const failed = (): void => {
        asked.current.delete(key)
        setExtras((was) => ({ ...was, [key]: 'failed' }))
      }

      asked.current.add(key)
      setExtras((was) => {
        const { [key]: _, ...rest } = was

        return rest
      })
      onReadExtras(
        guide.kind,
        dayOf(program).date,
        program.id,
        program.channelId,
      )
        .then((found) => {
          if (found === undefined) {
            failed()

            return
          }

          setExtras((was) => ({ ...was, [key]: found }))
        })
        .catch(failed)
    },
    [extrasKeyOf, onReadExtras, guide.kind, dayOf],
  )

  const patch = useCallback(
    (next: Record<string, string | null>) => {
      startWaiting(() =>
        router.replace(
          addressWith(pathname, searchParams.toString(), next) as Route,
          { scroll: false },
        ),
      )
    },
    [router, pathname, searchParams],
  )

  const dayIndex = guide.days.findIndex((one) => one.date === day.date)
  const prev = dayIndex > 0 ? guide.days[dayIndex - 1] : undefined
  const next = dayIndex >= 0 ? guide.days[dayIndex + 1] : undefined
  const toDay = (to: GuideDay) => {
    if (continuous) {
      mover.current?.toDay(to.date)
    } else {
      patch({ date: to.isToday ? null : to.date })
    }
  }
  const toKind = (kind: string) =>
    patch({
      kind: kind === 'terrestrial' ? null : kind,
      ...(continuous && { date: day.isToday ? null : day.date }),
    })

  const loaded = shown ? extras[extrasKeyOf(shown)] : undefined
  const detailed =
    shown && typeof loaded === 'object' ? { ...shown, ...loaded } : shown
  const extrasState =
    !shown || shown.items !== undefined || typeof loaded === 'object'
      ? undefined
      : loaded === 'failed'
        ? 'failed'
        : 'waiting'

  const reserving = useMemo(
    () => ({ onReserve, onCancel, onRestore }),
    [onReserve, onCancel, onRestore],
  )
  const circleOf = (program: Program) => (
    <ReserveCircle
      programmeId={program.id}
      title={program.title}
      booking={program.booking}
      onReserve={onReserve}
      onCancel={onCancel}
      onRestore={onRestore}
      onStop={onStop}
    />
  )
  const today = guide.days.find((one) => one.isToday)
  const aheadOf = (program: Program) =>
    yetToStart(program, laid.nowMin, dayOf(program).date, today?.date)
  const detailOf = (program: Program) => {
    const read = detailed && detailed.id === program.id ? detailed : program

    return (
      <ProgramDetailBody
        program={read}
        extras={
          detailed?.id === program.id ? (extrasState ?? 'ready') : 'ready'
        }
        channel={listed}
        dayLabel={guide.day.label}
        onAir={isOnAir(program, guide.nowMin)}
        ahead={aheadOf(program)}
        noticing={noticing}
        onReserve={onReserve}
        reservation={
          read.booking && (
            <ProgramBooking
              booking={read.booking}
              title={read.title}
              channel={listed}
              onCancel={onCancel}
              onRevise={onRevise}
              onStop={onStop}
            />
          )
        }
      />
    )
  }
  return (
    <ScreenMain
      width="full"
      scroll="within"
      className="flex flex-col px-3.5 pt-3.5 pb-4 min-[701px]:px-6 min-[1366px]:px-10 upright:pt-0.5 upright:pb-0 sideways:px-3 sideways:pt-0 sideways:pb-0"
    >
      <h1 className="sr-only">番組表</h1>
      <div
        data-slot="guide-tools"
        className="mb-3 flex min-w-0 items-center gap-3 phone:hidden"
      >
        <SegmentedControl
          aria-label="放送の種別"
          options={CHANNEL_KINDS}
          value={guide.kind}
          onValueChange={toKind}
          className="shrink-0 max-[840px]:hidden"
        />
        <DatePager
          label={day.label}
          onPrev={prev && (() => toDay(prev))}
          onNext={next && (() => toDay(next))}
          onToday={today && !day.isToday ? () => toDay(today) : undefined}
        />
        {day.isToday && (
          <button
            type="button"
            onClick={askNow}
            className={cn(BAND_PRESS, 'h-9')}
          >
            <ClockIcon />
            現在時刻
          </button>
        )}
        <FilterFoldButton
          open={toolsOpen}
          onOpenChange={setToolsOpen}
          controls={toolsId}
          narrowed={narrowed}
          on="tablet"
          className="ml-auto"
        />
        <div className="ml-auto flex shrink-0 items-center gap-2 max-[840px]:hidden">
          {foldable && (
            <SubChannelToggle
              shown={!folded}
              onShownChange={(on) => fold(!on)}
            />
          )}
          <button
            type="button"
            data-opens="collection"
            onClick={() => setCollectionOpen(true)}
            className={cn(BAND_PRESS, 'h-9')}
          >
            <AntennaIcon />
            収集状態
          </button>
        </div>
      </div>
      <PhoneBarLead>
        <button
          type="button"
          aria-expanded={daysOpen}
          aria-controls={daysId}
          onClick={() => setDaysOpen(!daysOpen)}
          className={cn(
            'heading flex h-11 min-w-0 items-center gap-1 rounded-full text-section whitespace-nowrap outline-none focus-visible:shadow-ring',
            pressable,
          )}
        >
          {guide.day.isToday && (
            <span className="mr-1 rounded-full bg-brand-soft px-2 py-px font-body text-note font-bold text-brand">
              今日
            </span>
          )}
          <span className="truncate">{guide.day.label}</span>
          <span className="sr-only">日を選択</span>
          <ChevronDownIcon
            className={cn(
              'size-[calc(18rem/16)] shrink-0 text-ink-2 transition-transform',
              daysOpen && 'rotate-180',
            )}
          />
        </button>
        {!guide.day.isToday && (
          <button
            type="button"
            onClick={() => {
              setDaysOpen(false)
              patch({ date: null })
            }}
            className={cn(
              'tap-target ml-1.5 shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-note font-bold text-brand outline-none focus-visible:shadow-ring',
              pressable,
            )}
          >
            今日
          </button>
        )}
      </PhoneBarLead>
      <PhoneBarTools>
        {guide.day.isToday && (
          <PhoneBarButton aria-label="現在時刻" onClick={askNow}>
            <ClockIcon />
          </PhoneBarButton>
        )}
        <PhoneBarLink href="/search" aria-label="番組を検索">
          <SearchIcon />
        </PhoneBarLink>
        <PhoneBarButton
          aria-label="絞り込み"
          aria-expanded={toolsOpen}
          aria-controls={toolsId}
          open={toolsOpen}
          count={narrowed}
          onClick={() => setToolsOpen(!toolsOpen)}
        >
          <FilterIcon />
        </PhoneBarButton>
      </PhoneBarTools>
      {daysOpen && (
        <OnAPhone>
          <ul
            id={daysId}
            aria-label="日"
            data-slot="phone-days"
            className="-mx-3.5 mb-2.5 flex gap-2 overflow-x-auto px-4 pb-1 sideways:-mx-5 sideways:px-5"
          >
            {guide.days.map((day) => (
              <li key={day.date} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={day.date === guide.day.date}
                  onClick={() => {
                    setDaysOpen(false)
                    patch({ date: day.isToday ? null : day.date })
                  }}
                  className={cn(
                    BAND_PRESS,
                    BAND_CONTROL,
                    'h-11 font-code',
                    day.date === guide.day.date &&
                      'border-brand-line bg-brand-soft font-bold text-brand',
                  )}
                >
                  {day.isToday ? '今日' : day.label}
                </button>
              </li>
            ))}
          </ul>
        </OnAPhone>
      )}
      <div
        className={cn(
          'hidden flex-wrap items-center gap-x-2.5 gap-y-3 rounded-lg bg-surface px-3.5 py-2.5 sideways:py-2',
          toolsOpen &&
            'max-[840px]:mb-3 max-[840px]:flex phone:mb-2.5 phone:flex',
        )}
      >
        <FilterFoldButton
          open={toolsOpen}
          onOpenChange={setToolsOpen}
          controls={toolsId}
          narrowed={narrowed}
          on="handheld"
          className="ml-auto phone:hidden sideways:hidden"
        />

        <div
          id={toolsId}
          className={cn(
            'contents max-[600px]:flex max-[600px]:w-full max-[600px]:flex-wrap max-[600px]:items-center max-[600px]:gap-2.5 max-[600px]:border-t max-[600px]:border-dashed max-[600px]:border-line max-[600px]:pt-3 sideways:flex sideways:w-full sideways:flex-wrap sideways:items-center sideways:gap-2.5 phone:border-t-0 phone:pt-0',
            foldedOnAPhone,
          )}
        >
          <SegmentedControl
            aria-label="放送の種別"
            className="-order-1 max-[600px]:order-none sideways:order-none"
            options={CHANNEL_KINDS}
            value={guide.kind}
            onValueChange={toKind}
          />

          {foldable && (
            <SubChannelToggle
              shown={!folded}
              onShownChange={(on) => fold(!on)}
            />
          )}

          <Link
            href="/search"
            className={cn(
              BAND_PRESS,
              BAND_CONTROL,
              'hidden min-[600px]:max-[840px]:inline-flex phone:hidden',
            )}
          >
            <SearchIcon />
            番組を検索
          </Link>

          <button
            type="button"
            data-opens="collection"
            onClick={() => setCollectionOpen(true)}
            className={cn(BAND_PRESS, BAND_CONTROL, 'ml-auto max-[700px]:ml-0')}
          >
            <AntennaIcon />
            収集状態
          </button>
        </div>
      </div>

      {guide.health && (
        <Banner
          tone={guide.health.tone}
          className="mb-3"
          data-opens="collection"
          actions={[
            {
              label: '収集状態へ',
              onClick: () => setCollectionOpen(true),
            },
          ]}
        >
          {guide.health.facts.map((fact) => (
            <p key={fact.subject} data-health-fact={fact.subject}>
              <b className="font-bold">
                <Sentences>{fact.emphasis}</Sentences>
              </b>
              {fact.detail && <Sentences>{fact.detail}</Sentences>}
            </p>
          ))}
        </Banner>
      )}

      {layout.channels.length === 0 ? (
        <EmptyState
          titleLevel={2}
          title={`${CHANNEL_KINDS.find((k) => k.value === guide.kind)?.label} の番組情報が不足しています(カバレッジ ${guide.coverageDays ?? 0} 日)`}
          action={
            <Button variant="tone" size="sm" asChild>
              <Link href="/settings/channels">チャンネルへ</Link>
            </Button>
          }
        />
      ) : (
        <>
          {guide.programs.length === 0 ? (
            <EmptyState
              titleLevel={2}
              title="この日の番組情報がありません"
              className={cn(continuous && 'hidden phone:flex')}
            />
          ) : (
            listed && (
              <div
                data-guide-phone
                className="hidden min-h-0 flex-1 flex-col upright:flex"
              >
                <ChannelStrip
                  channels={layout.channels}
                  shown={new Set([listed.id])}
                  onPick={(c) => {
                    setListedId(c.id)
                    setPanelOpen(false)
                  }}
                  className="mb-2.5"
                />
                <ChannelDayList
                  channelId={listed.id}
                  dayKey={guide.day.date}
                  programs={listedPrograms}
                  nowMin={guide.nowMin}
                  nowLabel={guide.nowLabel}
                  nowAsked={nowAsked}
                  openId={phone && panelOpen ? selected?.id : undefined}
                  circleOf={circleOf}
                  onToggle={(program) =>
                    panelOpen && selected?.id === program.id
                      ? setPanelOpen(false)
                      : select(program)
                  }
                  detailOf={detailOf}
                />
              </div>
            )
          )}
          {!phone && (continuous || guide.programs.length > 0) && (
            <div
              className={cn(
                'flex min-h-0 flex-1 flex-col upright:hidden',
                guide.programs.length === 0 && 'sideways:hidden',
              )}
            >
              <GuideGrid
                key={guide.kind}
                ref={mover}
                channels={layout.channels}
                groups={layout.groups}
                days={laid.days}
                opensOn={guide.day.date}
                opensAt={laid.opensAt}
                lookedAt={lookedAt}
                beside={laid.beside}
                windowStartHour={guide.windowStartHour}
                windowHours={guide.windowHours}
                nowMin={laid.nowMin}
                nowLabel={laid.nowLabel}
                nowAsked={nowAsked}
                selectedId={panelOpen ? selected?.id : undefined}
                onSelect={select}
                glyphLoads={glyphLoads}
                reserving={reserving}
              />
            </div>
          )}
          {shown && !phone && (
            <ProgramPanel
              program={detailed ?? shown}
              extras={extrasState}
              channel={guide.channels.find((c) => c.id === shown.channelId)}
              dayLabel={dayOf(shown).label}
              onAir={isOnAir(shown, laid.nowMin)}
              ahead={aheadOf(shown)}
              noticing={noticing}
              open={panelOpen}
              onClose={() => setPanelOpen(false)}
              onReserve={onReserve}
              onCancel={onCancel}
              onRevise={onRevise}
              onStop={onStop}
            />
          )}
        </>
      )}

      <CollectionDrawer
        status={collection}
        open={collectionOpen}
        onClose={() => setCollectionOpen(false)}
        onCollectNow={onCollectNow}
        onRebuild={onRebuild}
      />
    </ScreenMain>
  )
}
