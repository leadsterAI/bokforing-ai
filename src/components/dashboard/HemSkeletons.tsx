import { Skeleton } from '@/components/ui/skeleton'

/** Suspense fallback for the setup checklist block. */
export function ChecklistSkeleton() {
  return (
    <div className="animate-late space-y-3" aria-busy="true">
      <Skeleton className="h-4 w-40" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-4 w-4 rounded-full" />
          <Skeleton className="h-4 w-64" />
        </div>
      ))}
    </div>
  )
}

/**
 * Suspense fallback for the Att göra pane, in the shape of the view it
 * stands in for: Hem (date, headline, the Först rows, the group rows), the
 * Behöver dig list (44px rows under a column head) or a Börja step.
 */
export function PanesSkeleton({ view = 'hem' }: { view?: 'hem' | 'borja' | 'gjort' }) {
  if (view === 'borja') {
    return (
      <div className="animate-late space-y-5" aria-busy="true">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="h-64 w-full rounded-lg" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex h-9 items-center justify-between gap-4 border-b-hairline">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-40" />
          </div>
        ))}
      </div>
    )
  }
  const rows = (count: number, height: string) =>
    Array.from({ length: count }, (_, i) => (
      <div key={i} className={`flex ${height} items-center justify-between gap-4 border-b-hairline px-2`}>
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-4 w-16" />
      </div>
    ))
  if (view !== 'hem') {
    return (
      <div className="animate-late -mx-2" aria-busy="true">
        <div className="flex h-8 items-center border-b-hairline px-2">
          <Skeleton className="h-3 w-12" />
        </div>
        {rows(8, 'h-11')}
      </div>
    )
  }
  return (
    <div className="animate-late space-y-8" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-80" />
      </div>
      <div>
        <Skeleton className="mb-3 h-4 w-16" />
        <div className="-mx-2 border-t-hairline">{rows(3, 'h-11')}</div>
      </div>
      <div>
        <Skeleton className="mb-3 h-4 w-24" />
        <div className="-mx-2 border-t-hairline">{rows(4, 'h-[60px]')}</div>
      </div>
    </div>
  )
}

/**
 * Suspense fallback for Hem's one thing to do now (HemNow), in its shape:
 * the small label, the sentence, the line under it and the button.
 */
export function HemNowSkeleton() {
  return (
    <div className="animate-late pt-2 md:pt-6" aria-busy="true">
      <div className="max-w-[38rem]">
        <Skeleton className="h-3.5 w-8" />
        <Skeleton className="mt-2.5 h-6 w-80 max-w-full" />
        <Skeleton className="mt-3.5 h-4 w-96 max-w-full" />
        <Skeleton className="mt-6 h-11 w-60 max-w-full rounded-md" />
      </div>
    </div>
  )
}

/** Suspense fallback for Hem's bar of the year (HemProgress), in its shape: the year, the parts, the line. */
export function HemProgressSkeleton() {
  return (
    <div className="animate-late mt-12 max-w-[38rem]" aria-busy="true">
      <Skeleton className="h-3.5 w-20" />
      <Skeleton className="mt-3 h-2 w-full rounded-full" />
      <Skeleton className="mt-4 h-4 w-72 max-w-full" />
    </div>
  )
}

/** Suspense fallback for Hem's whole list (HemAll), in its shape: the one handover (a line and its button), then a step a line. */
export function HemAllSkeleton() {
  return (
    <div className="animate-late max-w-[38rem] pt-4 md:pt-6" aria-busy="true">
      <Skeleton className="mt-1 h-4 w-96 max-w-full" />
      <Skeleton className="mt-5 h-11 w-64 max-w-full rounded-md" />
      <Skeleton className="mt-4 h-4 w-48 max-w-full" />
      <div className="mt-6">
        {['w-72', 'w-56', 'w-80', 'w-64'].map((width) => (
          <div key={width} className="flex min-h-12 items-center border-b-hairline py-3 last:border-b-0">
            <Skeleton className={`h-4 max-w-full ${width}`} />
          </div>
        ))}
      </div>
    </div>
  )
}
