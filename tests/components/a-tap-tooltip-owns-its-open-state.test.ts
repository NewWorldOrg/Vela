import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ComponentProps } from 'react'

import type { Tooltip } from '@/components/ui/tooltip'

type OnTap = Extract<ComponentProps<typeof Tooltip>, { opensOnTap: true }>

type TakenFromTheCaller = Extract<
  keyof OnTap,
  'open' | 'onOpenChange' | 'defaultOpen'
>

const takesNone: [TakenFromTheCaller] extends [never] ? true : never = true

test('a tooltip that opens on a tap takes no open state from its caller', () => {
  assert.equal(takesNone, true)
})
