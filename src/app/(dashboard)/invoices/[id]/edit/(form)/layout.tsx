import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { InvoiceForEdit } from '@/components/invoices/InvoiceEditor'
import { isEditableInvoiceDraft } from '@/lib/invoices/is-editable-draft'
import { readNumberPeek } from '@/lib/invoices/editor/read-number-peek'
import { createLogger } from '@/lib/logger'
import type { InvoiceItem } from '@/types'
import { getDashboardAuthContext, getDashboardCompanyId } from '../../../../request-context'
import { EditInvoiceSeedProvider } from './edit-seed'

const log = createLogger('invoice-edit')

/** The longest the page's first picture waits for the draft; past it the page reads it itself. */
const READ_WAIT_MS = 1500

/**
 * bokföring.ai: the draft an edit page opens (/invoices/[id]/edit), read on
 * the server, so a reload or an opened address draws the editor with the
 * draft in it, not the editor's waiting shell first: an edit page is never
 * kept by the browser (lib/kept-page). The read is the page's own (the
 * invoice with its customer and rows, through the person's session and row
 * security), in the active company only. A draft that is no longer editable,
 * a read that fails or takes too long is not seeded: the page reads it, says
 * so or sends the person on, as before.
 *
 * Why a layout in a route group and not the page: the page is upstream's
 * client component, and in this folder it merges from theirs as it is (git
 * follows the move). The edit segment's loading.tsx still covers this read
 * on a move in the app.
 */
export default async function EditInvoiceLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  // A move in the app (the router's own request, a prefetch) draws the page
  // in the browser, which reads it itself: the seed would go unused there,
  // and its reads would only hold the move up.
  if ((await headers()).get('rsc') === '1') return children
  const [{ id }, { supabase, user }, companyId] = await Promise.all([params, getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return children
  const invoice = await withinReadWait(readEditableDraft(supabase, companyId, id))
  // A draft saved without a number gets one when it is sent: the bar says
  // which ("får nummer 005 när den skickas"), as on a new document.
  const numberPeek =
    invoice && !invoice.invoice_number && !invoice.is_self_billed && invoice.document_type !== 'delivery_note'
      ? await readNumberPeek(invoice.document_type)
      : null
  return <EditInvoiceSeedProvider seed={invoice ? { id, invoice, numberPeek } : null}>{children}</EditInvoiceSeedProvider>
}

async function readEditableDraft(supabase: SupabaseClient, companyId: string, id: string): Promise<InvoiceForEdit | null> {
  try {
    const { data, error } = await supabase
      .from('invoices')
      .select('*, customer:customers(*), items:invoice_items(*)')
      .eq('id', id)
      .eq('company_id', companyId)
      .maybeSingle()
    if (error || !data || !isEditableInvoiceDraft(data)) return null
    // The editor's field array expects the rows in display order, as the page sorts them.
    if (Array.isArray(data.items)) data.items.sort((a: InvoiceItem, b: InvoiceItem) => a.sort_order - b.sort_order)
    return data as InvoiceForEdit
  } catch (err) {
    log.warn('draft read for the edit page failed', err as Error)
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
