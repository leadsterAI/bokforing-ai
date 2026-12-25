import { LateReveal, Skeleton } from '@/components/ui/skeleton'

/**
 * bokföring.ai: a payslip's own waiting shape (as the payslip page draws it
 * on its first load) while its layout reads the employee's row on the server.
 * A segment's loading covers what is below its layout, so without this the
 * run's shape (runs/[id]/loading.tsx) stood there on a move to a payslip.
 */
export default function PayslipLoading() {
  return (
    <LateReveal className="space-y-8" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-64" />
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 w-28" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-lg" />
    </LateReveal>
  )
}
