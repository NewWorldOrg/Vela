'use server'

import { revalidatePath } from 'next/cache'

import type { SkipThresholdWrite } from '@/repository/segments'
import { settleSkipThreshold } from '@/repository/segments'

const SEGMENTS = '/settings/segments'

export async function settleTheSkipThreshold(
  threshold: number,
): Promise<SkipThresholdWrite> {
  const result = await settleSkipThreshold(threshold)

  if (result.state === 'ok') {
    revalidatePath(SEGMENTS)
  }

  return result
}
