import Link from 'next/link'
import type { Route } from 'next'
import type { ReactNode } from 'react'

import type { Channel } from '@/repository/channels'
import type {
  Program,
  RelatedProgram,
  RelationKind,
} from '@/repository/programs'
import type { ReservationWrite } from '@/repository/reservations'
import type { Noticing } from '@/lib/notifications'
import {
  audioSaying,
  secondSoundSaying,
  videoSaying,
} from '@/repository/announced'
import { liveScreenHref } from '@/repository/live-paths'
import { relationDestinationOf } from '@/lib/guide'
import {
  NOT_YET_IN_THIS_BUILD,
  NOT_YET_IN_THIS_BUILD_SAYING,
  shapeFor,
} from '@/lib/not-yet-in-this-build'
import { mainTitleOf } from '@/lib/program-title'
import { seriesSearchHref } from '@/lib/rules'
import { Badge } from '@/components/ui/badge'
import { GenrePill } from '@/components/vela/genre-pill'
import { Button } from '@/components/ui/button'
import { LiveIcon, RelayIcon } from '@/components/vela/icons'
import { ChannelMark } from '@/components/vela/channel-mark'
import { ProgramDescription } from '@/components/guide/program-description'
import { ProgramExtended } from '@/components/guide/program-extended'
import { ReservationArea } from '@/components/guide/reservation-area'
import { NotifyLeadChip } from '@/components/notifications/notify-lead-chip'
import { NotifyStartButton } from '@/components/notifications/notify-start-button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { WAITING_LABEL, WaitingRows } from '@/components/vela/waiting-rows'
import { FROM_THE_GUIDE, programmeHrefAlong } from '@/lib/way-back'
import type { WayBack } from '@/lib/way-back'
import { Sentences } from '@/components/vela/sentences'

const RELATION_WORDING: Record<
  RelationKind,
  { lead: (channel?: string) => string; link: string }
> = {
  relayed: {
    lead: (channel) =>
      channel
        ? `放送は ${channel} で継続されます。`
        : '放送は別のチャンネルで継続されます。',
    link: '継続先へ',
  },
  moved: {
    lead: (channel) =>
      channel
        ? `放送枠が ${channel} に移動しています。`
        : '放送枠が移動しています。',
    link: '移動先へ',
  },
  shared: {
    lead: (channel) =>
      channel
        ? `${channel} でも同時に放送されます。`
        : '別のチャンネルでも同時に放送されます。',
    link: '同時放送へ',
  },
}

const NOT_YET_KNOWN_RELATION: (typeof RELATION_WORDING)[RelationKind] = {
  lead: () => NOT_YET_IN_THIS_BUILD_SAYING,
  link: NOT_YET_IN_THIS_BUILD,
}

export function ProgramDetailBody({
  program,
  channel,
  dayLabel,
  onAir = false,
  onReserve,
  reservation,
  extras = 'ready',
  ahead = false,
  noticing,
  way = FROM_THE_GUIDE,
}: {
  program: Program
  channel?: Channel
  dayLabel: string
  onAir?: boolean
  onReserve: (programmeId: string) => Promise<ReservationWrite>
  reservation?: ReactNode
  extras?: 'ready' | 'waiting' | 'failed'
  ahead?: boolean
  noticing?: Noticing
  way?: WayBack
}) {
  const related = program.related ?? []
  const items = program.items ?? []
  const series = seriesSearchHref(program.title)

  return (
    <div data-program-detail>
      <div className="mb-[calc(9rem/16)] flex items-center gap-2.5">
        <ChannelMark logo={channel?.logo} no={channel?.no} />
        {channel?.name && (
          <span className="text-ui text-ink-2">{channel.name}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-[calc(11rem/16)] gap-y-1.5">
        <p className="font-code text-body tabular-nums">
          {program.dateLabel ?? dayLabel} {program.startLabel} –{' '}
          {program.endUndecided ? '終了未定' : program.endLabel}
          {program.durationLabel && (
            <span className="ml-[calc(9rem/16)] text-sub text-ink-2">
              {program.durationLabel}
            </span>
          )}
        </p>
        {ahead && program.watch && (
          <NotifyLeadChip leadMinutes={program.watch.leadMinutes} />
        )}
      </div>
      <div className="mt-[calc(13rem/16)] flex flex-wrap gap-[calc(7rem/16)]">
        <GenrePill genre={program.genre} className="font-bold">
          {program.genreLabel}
        </GenrePill>
        {program.subtitled && (
          <Badge variant="mute" className="font-bold">
            字幕あり
          </Badge>
        )}
        {announcedOf(program).map(({ from, saying }) => (
          <Badge key={from} variant="secondary" className="font-bold">
            {saying}
          </Badge>
        ))}
      </div>

      <div className="mt-5 border-t border-dashed border-line pt-5">
        {program.description && (
          <ProgramDescription description={program.description} />
        )}
        {extras === 'waiting' && (
          <div role="status" aria-label={WAITING_LABEL} className="mb-4">
            <WaitingRows rows={3} />
          </div>
        )}
        {extras === 'failed' && (
          <InlineAlert className="mb-4">
            出演者や内容などの詳しい情報を読み込めませんでした。
          </InlineAlert>
        )}
        {related.map((item) => (
          <RelatedNotice
            key={`${item.kind}-${item.key}`}
            related={item}
            onAir={onAir}
            way={way}
          />
        ))}
        {items.map((item, index) => (
          <ProgramExtended key={index} item={item} />
        ))}
        <dl className="grid grid-cols-3 gap-5 border-t border-dashed border-line pt-4 max-[700px]:grid-cols-2 max-[480px]:grid-cols-1">
          <div>
            <dt className="text-cap font-bold tracking-[.04em] text-ink-2">
              字幕
            </dt>
            <dd className="mt-0.5 text-body font-medium">
              {program.subtitled ? 'あり' : 'なし'}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex">
          <Button variant="tone" size="sm" className="ml-auto" asChild>
            <Link
              href={`/search?q=${encodeURIComponent(mainTitleOf(program.title))}`}
            >
              この番組名で検索
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-[calc(22rem/16)] border-t border-dashed border-line pt-[calc(17rem/16)]">
        <ReservationArea
          programmeId={program.id}
          booked={reservation}
          seriesHref={series}
          onReserve={onReserve}
          notice={
            ahead &&
            noticing && (
              <NotifyStartButton
                programmeId={program.id}
                watch={program.watch}
                noticing={noticing}
              />
            )
          }
          first={
            onAir && (
              <Button asChild>
                <Link
                  href={
                    liveScreenHref(program.channelId, channel?.kind) as Route
                  }
                >
                  <LiveIcon />
                  ライブ視聴
                </Link>
              </Button>
            )
          }
        />
      </div>
    </div>
  )
}

interface Announced {
  from: 'video' | 'audio' | 'sounds'
  saying: string
}

function announcedOf(program: Program): Announced[] {
  const said: Announced[] = [
    { from: 'video', saying: videoSaying(program.video) },
    { from: 'audio', saying: audioSaying(program.audio) },
    { from: 'sounds', saying: secondSoundSaying(program.sounds) },
  ].filter((one): one is Announced => one.saying !== undefined)
  const firstUnknown = said.findIndex(
    (one) => one.saying === NOT_YET_IN_THIS_BUILD,
  )

  return said.filter(
    (one, at) => one.saying !== NOT_YET_IN_THIS_BUILD || at === firstUnknown,
  )
}

function relatedHrefOf(
  related: RelatedProgram,
  onAir: boolean,
  way: WayBack,
): string | undefined {
  const destination = relationDestinationOf(related, onAir)

  if (destination.to === 'programme') {
    return programmeHrefAlong(way, destination.key)
  }

  if (destination.to === 'live') {
    return liveScreenHref(destination.channelId, related.channelKind)
  }

  return undefined
}

function RelatedNotice({
  related,
  onAir,
  way,
}: {
  related: RelatedProgram
  onAir: boolean
  way: WayBack
}) {
  const wording = shapeFor(
    RELATION_WORDING,
    related.kind,
    NOT_YET_KNOWN_RELATION,
  )
  const href = relatedHrefOf(related, onAir, way)

  return (
    <div className="mb-[calc(22rem/16)] flex items-start gap-[calc(11rem/16)] rounded-lg bg-sky-soft px-4 py-[calc(13rem/16)] text-ui leading-[1.75] text-sky max-[700px]:flex-wrap">
      <RelayIcon className="mt-[calc(3rem/16)] size-[calc(17rem/16)] shrink-0" />
      <p className="min-w-0 flex-1 font-bold">
        <Sentences>{wording.lead(related.channelLabel)}</Sentences>
      </p>
      {href !== undefined && (
        <Link
          href={href as Route}
          className="tap-target ml-auto pl-[calc(13rem/16)] font-bold whitespace-nowrap underline-offset-[3px] hover:underline max-[700px]:ml-0 max-[700px]:pl-0"
        >
          {wording.link}
        </Link>
      )}
    </div>
  )
}
