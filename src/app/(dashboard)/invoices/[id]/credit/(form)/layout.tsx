import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CreditNoteSeedProvider, type CreditNoteSeed } from '@/components/invoices/editor/credit-seed'
import type { InvoiceWithRelations } from '@/components/invoices/types'
import { readEarlierCreditNotes } from '@/lib/invoices/partial-credit'
import { createLogger } from '@/lib/logger'
import type { InvoiceItem } from '@/types'
import { getDashboardAuthContext, getDashboardCompanyId } from '../../../../request-context'

const log = createLogger('invoice-credit')

/** The longest the page's first picture waits for the invoice; past it the editor reads it itself. */
const READ_WAIT_MS = 1500

/**
 * bokföring.ai: the invoice Kreditera credits (/invoices/[id]/credit), read on
 * the server, so a reload or an opened address draws the credit note editor
 * with the invoice in it, not its waiting shell first: a credit page is never
 * kept by the browser (lib/kept-page). The reads are the editor's own (the
 * invoice with its customer and rows, and the credit notes it already has,
 * through the person's session and row security), in the active company only.
 * An invoice that cannot be credited, a read that fails or takes too long is
 * not seeded: the editor reads it, says so or sends the person on, as before.
 * In a route group beside the page, so the credit segment's loading.tsx still
 * covers this read on a move in the app.
 */
export default async function CreditNoteLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const [{ id }, { supabase, user }, companyId] = await Promise.all([params, getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return children
  const seed = await withinReadWait(readCreditSeed(supabase, companyId, id))
  return <CreditNoteSeedProvider seed={seed}>{children}</CreditNoteSeedProvider>
}

async function readCreditSeed(supabase: SupabaseClient, companyId: string, id: string): Promise<CreditNoteSeed | null> {
  try {
    const { data, error } = await supabase
      .from('invoices')
      .select('*, customer:customers(*), items:invoice_items(*)')
      .eq('id', id)
      .eq('company_id', companyId)
      .maybeSingle()
    // Only an issued invoice can be credited (the editor sends the rest on).
    if (error || !data || !['sent', 'paid', 'overdue'].includes(data.status)) return null
    if (Array.isArray(data.items)) data.items.sort((a: InvoiceItem, b: InvoiceItem) => a.sort_order - b.sort_order)
    const earlierCreditNotes = await readEarlierCreditNotes(supabase, data.company_id, data.id)
    return { invoiceId: id, invoice: data as InvoiceWithRelations, earlierCreditNotes }
  } catch (err) {
    log.warn('invoice read for the credit page failed', err as Error)
    return null
  }
}

function withinReadWait<T>(read: Promise<T | null>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([
    read,
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), READ_WAIT_MS)
    }),
  ]).finally(() => clearTimeout(timer))
}
