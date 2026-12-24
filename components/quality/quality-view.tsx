import type { ReactNode } from 'react'
import Link from 'next/link'

import type { QualityLevel } from '@/lib/quality'
import { QUALITY_LEVEL_LABEL } from '@/lib/quality'
import { cn } from '@/lib/utils'
import type {
  QualityChannel,
  QualityResult,
  QualityStat,
  QualityTuner,
} from '@/repository/quality'
import { TermTip } from '@/components/vela/term-tip'
import { StatusCell } from '@/components/recordings/status-cell'
import { Banner } from '@/components/vela/banner'
import {
  Table,
  TableBody,
  TableColumns,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cardPlace } from '@/lib/table-cards'
import { ADMIN_LIST_HEIGHT_CAP } from '@/components/vela/app-shell'
import { Crumb, CrumbCurrent } from '@/components/vela/crumb'
import { EmptyState } from '@/components/vela/empty-state'
import {
  ChevronRightIcon,
  MarkDots,
  MarkSlashes,
  MarkSplit,
} from '@/components/vela/icons'
import { PageHeading } from '@/components/vela/page-heading'
import { SectionHeading } from '@/components/vela/section-heading'
import { Surface } from '@/components/vela/surface'
import type { QualitySaveThresholds } from '@/components/quality/threshold-panel'
import { ThresholdPanel } from '@/components/quality/threshold-panel'
import { AnomalyList } from '@/components/quality/anomaly-list'
import { SegmentedControl } from '@/components/vela/segmented-control'
import { chosenOf, segmentsOf } from '@/lib/quality-window-segments'
import { QualityTrendPanel } from '@/components/quality/quality-trend-panel'
import { QualityChip } from '@/components/quality/quality-chip'
import { QualityHealthCell } from '@/components/quality/quality-health-cell'
import { Sentences } from '@/components/vela/sentences'

const SUPPLY_GONE_QUIET = '計測の供給が途絶しています'

const WATCH_HAS_NOT_PASSED = '供給の見張りはまだ通っていません'

const TO_THE_TUNERS = 'チューナーへ'

const PERIOD = '期間'

const HEALTH_COLUMNS: { label: string; width: string | undefined }[] = [
  { label: 'チューナー', width: undefined },
  { label: '状態', width: 'calc(112rem/16)' },
  { label: 'ドロップ率', width: 'calc(150rem/16)' },
  { label: 'lock 率', width: 'calc(112rem/16)' },
  { label: 'CNR', width: 'calc(112rem/16)' },
  { label: 'post-Viterbi ビット誤り率', width: 'calc(180rem/16)' },
]

const BAR_TONE: Record<QualityLevel, string> = {
  good: 'bg-accent',
  warn: 'bg-warn',
  bad: 'bg-rec',
  unmeasured: 'bg-transparent',
  nodata: 'bg-transparent',
  unsupported: 'bg-transparent',
  unreachable: 'bg-transparent',
}

const BAR_TRACK: Record<QualityLevel, string> = {
  good: 'bg-surface-3',
  warn: 'bg-surface-3',
  bad: 'bg-surface-3',
  unmeasured: 'border border-hair-strong',
  nodata: 'border border-line',
  unsupported: 'border border-line',
  unreachable: 'border border-line',
}

function notesOf(stat: QualityStat): string[] {
  return [stat.aside, stat.foot].filter((note) => note !== undefined)
}

function ChannelMeters({
  channels,
  warnMarkPct,
}: {
  channels: QualityChannel[]
  warnMarkPct?: number
}) {
  return (
    <Surface className="space-y-3">
      {channels.map((channel) => (
        <div key={channel.id} data-slot="meter" data-level={channel.level}>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="text-ui font-semibold">{channel.name}</span>
            {channel.no && (
              <span className="text-note text-ink-2">{channel.no}</span>
            )}
            <span className="ml-auto flex items-center gap-2.5">
              {channel.dropRate && (
                <b className="text-ui tabular-nums">{channel.dropRate}</b>
              )}
              <QualityChip level={channel.level}>
                {QUALITY_LEVEL_LABEL[channel.level]}
              </QualityChip>
            </span>
          </div>
          <div
            className={cn(
              'relative mt-1.5 h-1.5 overflow-hidden rounded-full',
              BAR_TRACK[channel.level],
            )}
          >
            {channel.barPct !== undefined && (
              <div
                data-slot="meter-fill"
                className={cn('h-full rounded-full', BAR_TONE[channel.level])}
                style={{ width: `${channel.barPct}%` }}
              />
            )}
            {channel.barPct !== undefined && warnMarkPct !== undefined && (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 w-px bg-ink-3/45"
                style={{ left: `${warnMarkPct}%` }}
              />
            )}
          </div>
          <p className="mt-1 text-note tabular-nums text-ink-2">
            {channel.note}
          </p>
        </div>
      ))}
    </Surface>
  )
}

function StateTip({
  state,
  children,
}: {
  state: QualityTuner['state']
  children: ReactNode
}) {
  if (!state.explanation) {
    return children
  }

  return (
    <TermTip term={{ label: state.label, explanation: state.explanation }}>
      {children}
    </TermTip>
  )
}

export function QualityView({
  result,
  onSaveThresholds,
}: {
  result: QualityResult
  onSaveThresholds: QualitySaveThresholds
}) {
  return (
    <>
      <Crumb>
        設定 / <CrumbCurrent>品質</CrumbCurrent>
      </Crumb>
      <PageHeading
        action={
          <SegmentedControl
            aria-label={PERIOD}
            options={segmentsOf(result.windows)}
            value={chosenOf(result.windows)}
          />
        }
      >
        品質
      </PageHeading>

      {!result.supplies.read && (
        <Banner className="mt-3.5">{WATCH_HAS_NOT_PASSED}</Banner>
      )}

      {result.supplies.quiet.length > 0 && (
        <Banner
          tone="danger"
          className="mt-3.5"
          actions={[{ label: TO_THE_TUNERS, href: '/settings/tuners' }]}
        >
          <b className="heading block text-ui">{SUPPLY_GONE_QUIET}</b>
          {result.supplies.quiet.map((supply) => (
            <span key={supply.key} className="block">
              {supply.supply} · {supply.note}
            </span>
          ))}
        </Banner>
      )}

      <div
        data-slot="quality-stats"
        className="mt-4 grid gap-px overflow-hidden rounded-lg bg-hair min-[720px]:grid-cols-2 min-[1120px]:grid-cols-4"
      >
        {result.stats.map((stat) => (
          <div
            key={stat.key}
            data-slot="quality-stat"
            className="bg-surface px-4 py-3.5"
          >
            <span className="block text-sub font-medium text-ink-2">
              {stat.label}
            </span>
            <span className="mt-1.5 block text-display-s leading-none font-bold tabular-nums">
              {stat.value ? (
                <>
                  {stat.value}
                  {stat.unit && (
                    <small className="ml-1 text-note font-medium text-ink-2">
                      {stat.unit}
                    </small>
                  )}
                </>
              ) : (
                stat.level && (
                  <QualityChip level={stat.level}>
                    {stat.levelLabel}
                  </QualityChip>
                )
              )}
            </span>
            <span className="mt-2.5 flex min-h-[calc(19rem/16)] flex-wrap items-center gap-x-2 gap-y-1">
              {stat.value && stat.level && (
                <QualityChip level={stat.level}>{stat.levelLabel}</QualityChip>
              )}
              {notesOf(stat).map((note) => (
                <span key={note} className="text-note text-ink-2">
                  <Sentences>{note}</Sentences>
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3.5 grid gap-2.5 min-[1700px]:grid-cols-2">
        <ThresholdPanel
          thresholds={result.thresholds}
          onSave={onSaveThresholds}
        />

        <QualityTrendPanel trend={result.trend} />
      </div>

      <section className="mt-5">
        <SectionHeading>チャンネル別ドロップ率</SectionHeading>
        {result.channels.length > 0 ? (
          <ChannelMeters
            channels={result.channels}
            warnMarkPct={result.warnMarkPct}
          />
        ) : (
          <EmptyState title="対象がありません">
            期間内に地上波の録画がありません。
          </EmptyState>
        )}
      </section>

      <section className="mt-5">
        <SectionHeading>BS / CS のドロップ率</SectionHeading>
        {result.satellites.length > 0 ? (
          <ChannelMeters
            channels={result.satellites}
            warnMarkPct={result.warnMarkPct}
          />
        ) : (
          <EmptyState title="対象がありません">
            期間内に BS / CS の録画がありません。
          </EmptyState>
        )}
      </section>

      <section className="mt-5">
        <SectionHeading>チューナー別ヘルス</SectionHeading>
        {result.tuners.length > 0 ? (
          <Table
            cards
            className="table-fixed min-w-[calc(820rem/16)]"
            containerClassName={cn(
              ADMIN_LIST_HEIGHT_CAP,
              'overflow-y-auto pb-1',
            )}
          >
            <TableColumns
              widths={HEALTH_COLUMNS.map((column) => column.width)}
            />
            <TableHeader className="[&>tr>th]:sticky [&>tr>th]:top-0 [&>tr>th]:z-10">
              <TableRow>
                {HEALTH_COLUMNS.map((column) => (
                  <TableHead key={column.label}>{column.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.tuners.map((tuner) => (
                <TableRow key={tuner.id}>
                  <TableCell {...cardPlace('lead')} className="align-top">
                    <b className="block text-ui font-semibold">
                      {tuner.device}
                    </b>
                    <span className="text-note text-ink-2">
                      {tuner.hardware}
                    </span>
                  </TableCell>
                  <TableCell
                    {...cardPlace('field', HEALTH_COLUMNS[1].label)}
                    className="align-top whitespace-normal"
                  >
                    <StatusCell>
                      <StateTip state={tuner.state}>
                        <QualityChip level={tuner.state.level} say>
                          {tuner.state.label}
                        </QualityChip>
                      </StateTip>
                    </StatusCell>
                  </TableCell>
                  <QualityHealthCell
                    cell={tuner.drop}
                    label={HEALTH_COLUMNS[2].label}
                  />
                  <QualityHealthCell
                    cell={tuner.lock}
                    label={HEALTH_COLUMNS[3].label}
                  />
                  <QualityHealthCell
                    cell={tuner.cnr}
                    label={HEALTH_COLUMNS[4].label}
                  />
                  <QualityHealthCell
                    cell={tuner.ber}
                    label={HEALTH_COLUMNS[5].label}
                  />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState title="対象がありません">
            期間内に録画したチューナーがありません。
          </EmptyState>
        )}
        <div className="mt-2.5 flex justify-end">
          <Link
            href="/settings/tuners"
            className="tap-target text-ui font-semibold text-acc-text underline-offset-[3px] hover:underline"
          >
            チューナーへ
          </Link>
        </div>
      </section>

      <div className="mt-5 grid gap-2.5 min-[900px]:grid-cols-2">
        <Surface>
          <SectionHeading>問題のある録画</SectionHeading>
          {result.problemRecordings.length > 0 ? (
            <div className="space-y-2">
              {result.problemRecordings.map((recording) => (
                <div
                  key={recording.id}
                  className="border-b border-hair pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5">
                    <b className="min-w-0 flex-1 text-ui font-bold">
                      {recording.title}
                    </b>
                    <ChevronRightIcon className="size-4 shrink-0 text-ink-2" />
                  </div>
                  <span className="block text-note text-ink-2">
                    {recording.where}
                  </span>
                  <span className="mt-1 grid grid-cols-[auto_auto] items-center justify-start justify-items-start gap-x-2.5 gap-y-1">
                    <span className="flex flex-wrap items-center gap-x-2.5">
                      <span className="text-note tabular-nums text-ink-2">
                        {recording.drops}
                      </span>
                      {recording.pct && (
                        <b className="text-ui tabular-nums">{recording.pct}</b>
                      )}
                    </span>
                    <QualityChip level={recording.level}>
                      {QUALITY_LEVEL_LABEL[recording.level]}
                    </QualityChip>
                    <span className="text-note tabular-nums text-ink-2">
                      {recording.gap.reading}
                    </span>
                    <QualityChip level={recording.gap.level}>
                      {QUALITY_LEVEL_LABEL[recording.gap.level]}
                    </QualityChip>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState usher="glad" title="対象がありません">
              期間内に警告水準を超えた録画がありません。
            </EmptyState>
          )}
          <div className="mt-3 flex justify-end border-t border-hair pt-3">
            <Link
              href="/library"
              className="tap-target text-ui font-semibold text-acc-text underline-offset-[3px] hover:underline"
            >
              ライブラリへ
            </Link>
          </div>
        </Surface>

        <AnomalyList anomalies={result.anomalies} />
      </div>
    </>
  )
}
