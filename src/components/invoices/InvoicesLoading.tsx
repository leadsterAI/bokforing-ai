'use client'

import { usePathname } from 'next/navigation'
import { ListPageSkeleton } from '@/components/common/ListPageSkeleton'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { INVOICE_TOOLS_FROM, useInvoiceCountSeed } from './invoices-seed'

/**
 * Fakturor while it loads, in the shape it will have: with no invoice yet the
 * one sentence and its button (InvoicesFirst), with a handful the rows alone,
 * never the list's tabs over them for a moment.
 */
export function InvoicesLoading() {
  const invoiceCount = useInvoiceCountSeed()
  const pathname = usePathname()
  if (pathname !== '/invoices' || invoiceCount === null || invoiceCount >= INVOICE_TOOLS_FROM) return <ListPageSkeleton route={['/invoices', '/quotes']} />
  // A handful: the rows without the toolbar over them, as the list draws them.
  if (invoiceCount > 0) return <ListPageSkeleton route="/invoices" toolbar={false} rows={invoiceCount} />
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
