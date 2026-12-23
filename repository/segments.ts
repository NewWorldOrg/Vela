import { unstable_rethrow } from 'next/navigation'

import { carinaClient } from '@/repository/client/carina'

export type SkipThresholdRefusal = 'unauthenticated' | 'notSaved'

export type SkipThresholdWrite =
  { state: 'ok' } | { state: SkipThresholdRefusal }

const SETTINGS = '/api/segments/settings'

export async function settleSkipThreshold(
  skipThreshold: number,
): Promise<SkipThresholdWrite> {
  try {
    const { response } = await carinaClient().PATCH(SETTINGS, {
      body: { skipThreshold },
    })

    if (response.ok) {
      return { state: 'ok' }
    }

    return { state: response.status === 401 ? 'unauthenticated' : 'notSaved' }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'notSaved' }
  }
}
