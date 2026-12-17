import type { Metadata } from 'next'

import { wayBackFrom } from '@/lib/way-back'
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
  searchParams,
}: {
  params: Promise<{ programKey: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { programKey } = await params

  return (
    <ProgrammePage
      programKey={programKey}
      way={wayBackFrom('search', await searchParams)}
    />
  )
}
