import { Skeleton } from '@/components/ui/skeleton'

/**
 * Att godkänna's rows while the list loads, in the shape a row has once it
 * is drawn: who and the plain line under it, the amount, Godkänn and
 * Avvisa; under the text where the row is narrow, as the real row wraps;
 * and the band of the run over them. So the list does not grow when the
 * proposals land.
 */
export function ProposalRowsLoading({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-live="polite">
      {/* The run's band over the first row: who proposed them, the day, how many. */}
      <div className="border-b-hairline px-1 pb-1.5">
        <span className="flex h-4 items-center">
          <Skeleton className="h-3 w-72 max-w-full" />
        </span>
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-start gap-3 border-b-hairline px-1 py-3">
          <span className="w-[18px] shrink-0" />
          <span className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2.5">
            <span className="flex min-w-0 flex-1 basis-[11rem] flex-col gap-0.5">
              <span className="flex h-[19.5px] items-center">
                <Skeleton className="h-3.5 w-48 max-w-full" />
              </span>
              <span className="flex h-4 items-center">
                <Skeleton className="h-3 w-32 max-w-full" />
              </span>
            </span>
            <span className="flex h-[19.5px] shrink-0 items-center">
              <Skeleton className="h-3.5 w-16" />
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <Skeleton className="h-7 w-[4.8rem] rounded-md pointer-coarse:h-10" />
              <Skeleton className="h-7 w-[3.9rem] rounded-md pointer-coarse:h-10" />
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}
