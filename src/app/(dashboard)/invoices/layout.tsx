import type { ReactNode } from 'react'
import { InvoicesSeedProvider } from '@/components/invoices/invoices-seed'
import { createLogger } from '@/lib/logger'
import { getDashboardAuthContext, getDashboardCompanyId } from '../request-context'

const log = createLogger('invoices-layout')

/**
 * bokföring.ai: whether the company has any invoice, one row's read, so
 * Fakturor's first picture is its final one (invoices-seed.tsx). Runs when
 * the invoices pages are entered, on a full load and a move in the app. A
 * failed read seeds nothing: the list decides when its own read lands.
 */
export default async function InvoicesLayout({ children }: { children: ReactNode }) {
  return <InvoicesSeedProvider anyInvoice={await readAnyInvoice()}>{children}</InvoicesSeedProvider>
}

async function readAnyInvoice(): Promise<boolean | null> {
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return null
  const { data, error } = await supabase.from('invoices').select('id').eq('company_id', companyId).limit(1)
  if (error) {
    log.warn('any-invoice read failed', { companyId, error: error.message })
    return null
  }
  return (data ?? []).length > 0
}
