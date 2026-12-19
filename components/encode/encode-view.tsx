'use client'

import { useState } from 'react'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { isBeingMeasured } from '@/lib/encode'
import type {
  EncodeRerun,
  EncodeScreen,
  EncodeSettingsDraft,
  EncodeWrite,
} from '@/repository/encode'
import { Button } from '@/components/ui/button'
import { Crumb, CrumbCurrent } from '@/components/vela/crumb'
import {
  MarkDots,
  MarkPanel,
  MarkPill,
  MarkSplit,
} from '@/components/vela/icons'
import { PageHeading } from '@/components/vela/page-heading'
import { SectionHeading } from '@/components/vela/section-heading'
import { EncodeSettingsPanel } from '@/components/encode/encode-settings-panel'
import { EncodeTicker } from '@/components/encode/encode-ticker'
import { JobCounts } from '@/components/encode/job-counts'
import { JobsList } from '@/components/encode/jobs-list'
import { RecentSpells } from '@/components/encode/recent-spells'
import { RunningJob } from '@/components/encode/running-job'

const SETTINGS = '設定'

export interface EncodeActions {
  onCallOff: (id: string) => Promise<EncodeWrite>
  onRerun: (ids: string[]) => Promise<EncodeRerun>
  onSettle: (draft: EncodeSettingsDraft) => Promise<EncodeWrite>
  onMeasureAgain: () => Promise<EncodeWrite>
}

export function EncodeView({
  screen,
  actions,
}: {
  screen: EncodeScreen
  actions: EncodeActions
}) {
  const { jobs, running } = screen
  const [choosing, setChoosing] = useState(false)

  return (
    <>
      <EncodeTicker
        active={
          running !== null ||
          screen.waiting > 0 ||
          isBeingMeasured(screen.autoRun.quality.state)
        }
      />
      <Crumb>
        設定 / <CrumbCurrent>エンコード</CrumbCurrent>
      </Crumb>
      <PageHeading>エンコード</PageHeading>

      <section className="mt-5">
        <SectionHeading>ジョブの状況</SectionHeading>

        {running && <RunningJob job={running} onCallOff={actions.onCallOff} />}

        <JobCounts
          waiting={screen.waiting}
          failed={screen.failed}
          className={cn(
            'flex flex-wrap items-center gap-2',
            running && 'mt-2.5',
          )}
        />

        <RecentSpells spells={screen.spells} className="mt-2.5" />

        <div className="mt-3.5">
          <JobsList
            jobs={jobs}
            onCallOff={actions.onCallOff}
            onRerun={actions.onRerun}
            onChoosing={setChoosing}
          />
        </div>
      </section>

      <section className="mt-9">
        <SectionHeading>{SETTINGS}</SectionHeading>
        <EncodeSettingsPanel
          autoRun={screen.autoRun}
          onSettle={actions.onSettle}
          onMeasureAgain={actions.onMeasureAgain}
        />
      </section>

      {choosing && (
        <div
          aria-hidden="true"
          data-slot="room-for-the-band"
          className="hidden h-[calc(60rem/16)] phone:block"
        />
      )}
    </>
  )
}
