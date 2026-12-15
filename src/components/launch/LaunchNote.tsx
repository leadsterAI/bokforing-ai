import { ClockIcon } from '@/components/icons'
import { cn } from '@/lib/utils'

/**
 * A service this installation cannot run yet (lib/launch/types.ts): one short
 * honest line, and where there is one, the way to do it by hand meanwhile.
 * Framed as UpgradeNote, with a clock instead of a lock.
 */
export function LaunchNote({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-2.5 rounded-lg bg-control px-3 py-2.5 text-sm text-muted-foreground shadow-raised', className)}>
      <ClockIcon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0">
        {children}
        {action && <> {action}</>}
      </span>
    </div>
  )
}
