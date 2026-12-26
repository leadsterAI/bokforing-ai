import { isCreditNoteDocument } from '@/lib/bookkeeping/credit-note-state'
import { OWED_INVOICE_STATUSES } from '@/lib/bookkeeping/matchable-statuses'
import type { Invoice } from '@/types'

/**
 * Fakturera igen (Fakturor): the customers invoiced last, each with its newest
 * invoice to copy (lib/invoices/copy-invoice.ts: the same rows, references and
 * terms, with today's dates). Read from the list's own rows, so it stands with
 * them in the same paint.
 */
export interface InvoiceAgainRow {
  invoiceId: string
  customerId: string
  customerName: string
  total: number
  currency: string | null
  invoiceDate: string
}

type AgainSource = Pick<Invoice, 'id' | 'customer_id' | 'document_type' | 'status' | 'is_self_billed' | 'credited_invoice_id' | 'total' | 'currency' | 'invoice_date'> & {
  customer?: { name?: string | null } | null
  is_late_interest_invoice?: boolean | null
  vat_treatment_override?: string | null
}

/** Sent to the customer and standing: still owed, or paid. A credited one was taken back, a draft was never sent. */
const AGAIN_STATUSES: ReadonlySet<string> = new Set<string>([...OWED_INVOICE_STATUSES, 'paid'])

/** How many customers the list offers to invoice again. */
export const INVOICE_AGAIN_MAX = 3

export function invoiceAgainRows(rows: readonly AgainSource[], max: number = INVOICE_AGAIN_MAX): InvoiceAgainRow[] {
  const copyable = rows.filter(
    (row) =>
      row.document_type === 'invoice' &&
      !!row.customer_id &&
      !!row.customer?.name?.trim() &&
      !row.is_self_billed &&
      !isCreditNoteDocument(row) &&
      row.is_late_interest_invoice !== true &&
      row.vat_treatment_override !== 'outside_scope' &&
      AGAIN_STATUSES.has(row.status),
  )
  // Newest first whatever order the list is sorted in; the same day by the later id.
  const newest = [...copyable].sort((a, b) => b.invoice_date.localeCompare(a.invoice_date) || b.id.localeCompare(a.id))
  const out: InvoiceAgainRow[] = []
  const seen = new Set<string>()
  for (const row of newest) {
    if (seen.has(row.customer_id as string)) continue
    seen.add(row.customer_id as string)
    out.push({
      invoiceId: row.id,
      customerId: row.customer_id as string,
      customerName: (row.customer?.name ?? '').trim(),
      total: Number(row.total ?? 0),
      currency: row.currency ?? null,
      invoiceDate: row.invoice_date,
    })
    if (out.length >= max) break
  }
  return out
}
