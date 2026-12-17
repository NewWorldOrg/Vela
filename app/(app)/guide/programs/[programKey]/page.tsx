import type { Metadata } from 'next'

import { FROM_THE_GUIDE } from '@/lib/way-back'
import {
  ProgrammePage,
  programmeMetadata,
} from '@/app/(app)/_pages/programme-page'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ programKey: string }>
}): Promise<Metadata> {
  const { programKey } = await params

  return programmeMetadata(programKey)
}

export default async function Page({
  params,
}: {
  params: Promise<{ programKey: string }>
}) {
  const { programKey } = await params

  return <ProgrammePage programKey={programKey} way={FROM_THE_GUIDE} />
}
