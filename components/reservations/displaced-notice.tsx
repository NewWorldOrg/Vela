import type { ConflictEntry } from '@/repository/reservations'
import { WarningIcon } from '@/components/vela/icons'
import { ConflictEntries } from '@/components/reservations/conflict-entries'
import { cn } from '@/lib/utils'
import { Sentences } from '@/components/vela/sentences'

export const DISPLACED = '次の予約が競合になりました。'

export function DisplacedNotice({
  entries,
  className,
}: {
  entries: readonly ConflictEntry[] | undefined
  className?: string
}) {
  if (!entries || entries.length === 0) {
    return null
  }

  return (
    <div
      data-slot="displaced"
      role="status"
      className={cn(
        'rounded-md bg-surface px-4 py-3.5 whitespace-normal',
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-ui font-semibold text-warn-text">
        <WarningIcon className="size-4 shrink-0" />
        <Sentences>{DISPLACED}</Sentences>
      </div>
      <ConflictEntries entries={entries} className="mt-1.5" />
    </div>
  )
}
