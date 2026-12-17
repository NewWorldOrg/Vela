import type { Metadata } from 'next'

import { FROM_THE_LIBRARY } from '@/lib/way-back'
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
  searchParams: Promise<RecordingAsked>
}) {
  const { id } = await params

  return (
    <RecordingPage id={id} asked={await searchParams} way={FROM_THE_LIBRARY} />
  )
}
