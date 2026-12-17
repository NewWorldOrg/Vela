import type { NextRequest } from 'next/server'

import { readGuideDay } from '@/repository/guide-day'
import { listWatches } from '@/repository/notifications'
import { listBookings } from '@/repository/reservations'

export async function GET(request: NextRequest): Promise<Response> {
  const asked = request.nextUrl.searchParams
  const read = await readGuideDay(
    asked.get('kind'),
    asked.get('date'),
    listBookings(),
    listWatches().catch(() => new Map()),
  )

  return Response.json(read, { headers: { 'cache-control': 'no-store' } })
}
