'use client'

import { usePathname } from 'next/navigation'
import { ListPageSkeleton } from '@/components/common/ListPageSkeleton'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { useAnyInvoiceSeed } from './invoices-seed'

/**
 * Fakturor while it loads, in the shape it will have: with no invoice yet the
 * one sentence and its button (InvoicesFirst), never the list's tabs and
 * table, which would stand there for a moment and go.
 */
export function InvoicesLoading() {
  const anyInvoice = useAnyInvoiceSeed()
  const pathname = usePathname()
  if (anyInvoice !== false || pathname !== '/invoices') return <ListPageSkeleton route={['/invoices', '/quotes']} />
  return (
    <div className="animate-late space-y-8" aria-busy="true" aria-live="polite">
      <PageHeader title={<Skeleton className="h-4 w-24" />} />
      <div className="max-w-[38rem]">
        <Skeleton className="h-6 w-80 max-w-full" />
        <Skeleton className="mt-5 h-11 w-40 rounded-md" />
      </div>
    </div>
  )
}
