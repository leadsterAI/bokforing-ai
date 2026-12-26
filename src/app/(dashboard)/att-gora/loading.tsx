'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { HEM_HREF } from '@/lib/navigation/hem-address'
import { PageBarSkeleton } from '@/components/common/ListPageSkeleton'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { TableSkeleton } from '@/components/ui/table-skeleton'

/**
 * bokföring.ai: the Inkorg's own fallback while its page reads: the top bar
 * and the list's six rows, the shape DecisionInbox draws for its own wait.
 * Without a loading file here the Inkorg alone streamed its page behind an
 * empty boundary, so the kept-page cover's early script found no skeleton
 * to cover and a reload showed the bars for 1.5 s before the last picture
 * came up (our rule: a reload changes nothing on the screen). Its children
 * (Källor) get the bar alone, as the dashboard's own fallback draws it.
 */
export default function InkorgLoading() {
  const pathname = usePathname()
  const tHem = useTranslations('hem')
  if (pathname !== '/att-gora') return <PageBarSkeleton />
  return (
    <div className="animate-late space-y-4" aria-busy="true" aria-live="polite">
      {/* The way back to Hem from the first paint, as the page's own bar has it. */}
      <PageHeader title={<Skeleton className="h-4 w-40" />} parent={{ label: tHem('title'), href: HEM_HREF }} />
      <TableSkeleton rows={6} />
    </div>
  )
}
