import type { ReactNode } from 'react'
import { INVOICE_TOOLS_FROM, InvoicesSeedProvider } from '@/components/invoices/invoices-seed'
import { createLogger } from '@/lib/logger'
import { getDashboardAuthContext, getDashboardCompanyId } from '../request-context'

const log = createLogger('invoices-layout')

/**
 * bokföring.ai: how many invoices the company has, up to INVOICE_TOOLS_FROM
 * ids, so Fakturor's first picture is its final one (invoices-seed.tsx). Runs when
 * the invoices pages are entered, on a full load and a move in the app. A
 * failed read seeds nothing: the list decides when its own read lands.
 */
export default async function InvoicesLayout({ children }: { children: ReactNode }) {
  // Never a wait in front of the page: a count slower than this seeds nothing, and the list decides as before.
  const invoiceCount = await Promise.race([
    readInvoiceCount(),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), SEED_WAIT_MS)),
  ])
  return <InvoicesSeedProvider invoiceCount={invoiceCount}>{children}</InvoicesSeedProvider>
}

/** How long the page may wait for the count. */
const SEED_WAIT_MS = 400

async function readInvoiceCount(): Promise<number | null> {
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return null
  const { data, error } = await supabase.from('invoices').select('id').eq('company_id', companyId).limit(INVOICE_TOOLS_FROM)
  if (error) {
    log.warn('invoice count read failed', { companyId, error: error.message })
    return null
  }
  return (data ?? []).length
}
