import type { Metadata } from 'next'

import { wayBackFrom } from '@/lib/way-back'
import {
  RecordingPage,
  recordingMetadata,
} from '@/app/(app)/_pages/recording-page'
import type { RecordingAsked } from '@/app/(app)/_pages/recording-page'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params

  return recordingMetadata(id)
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<
    RecordingAsked & Record<string, string | string[] | undefined>
  >
}) {
  const { id } = await params
  const asked = await searchParams

  return (
    <RecordingPage
      id={id}
      asked={asked}
      way={wayBackFrom('reservations', asked)}
    />
  )
}
