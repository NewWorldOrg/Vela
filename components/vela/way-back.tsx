'use client'

import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'

import { FROM_THE_GUIDE } from '@/lib/way-back'
import type { WayBack } from '@/lib/way-back'

const WayBackHere = createContext<WayBack>(FROM_THE_GUIDE)

export function useWayBack(): WayBack {
  return useContext(WayBackHere)
}

export function AlongTheWay({
  way,
  children,
}: {
  way: WayBack
  children: ReactNode
}) {
  return <WayBackHere value={way}>{children}</WayBackHere>
}
