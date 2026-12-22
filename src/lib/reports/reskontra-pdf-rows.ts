import type { ReskontraAgingRow, ReskontraInvoiceRow } from '@/lib/reports/reskontra-pdf-template'

/** What a ledger's invoice carries that a reskontra PDF's invoice row shows. */
export interface ReskontraOpenInvoice {
  invoice_date: string
  due_date: string
  outstanding: number
  outstanding_sek: number | null
  currency: string
  days_overdue: number
}

/**
 * The open invoices behind a ledger's aging table, one PDF row each, for the
 * customer ledger and the supplier ledger alike: a paid invoice is left out,
 * and `numberOf` names the invoice the way that ledger does.
 *
 * The SEK bridge: `outstanding` is in the invoice's own currency while the
 * aging table above it is in SEK, so the PDF needs the converted amount to
 * let a reader tie the two together. `null` means the FX rate was missing,
 * i.e. the row is absent from the aging totals. Matches the XLSX export's
 * "Utestående (SEK)".
 */
export function openReskontraInvoiceRows<I extends ReskontraOpenInvoice>(
  counterparty: string,
  invoices: readonly I[],
  numberOf: (invoice: I) => string,
): ReskontraInvoiceRow[] {
  return invoices
    .filter((invoice) => invoice.outstanding !== 0)
    .map((invoice) => ({
      counterparty,
      invoice_number: numberOf(invoice),
      invoice_date: invoice.invoice_date,
      due_date: invoice.due_date,
      outstanding: invoice.outstanding,
      outstanding_sek: invoice.outstanding_sek,
      currency: invoice.currency,
      days_overdue: invoice.days_overdue,
    }))
}

/** A ledger's aging buckets per counterparty, as both ledgers carry them. */
interface AgingBuckets {
  days_1_30: number
  days_31_60: number
  days_61_90: number
  days_90_plus: number
}

/** The aging table's Summa row: the ledger's own totals, and each bucket summed over its counterparties. */
export function reskontraAgingTotals(ledger: {
  entries: readonly AgingBuckets[]
  total_current: number
  total_outstanding: number
}): ReskontraAgingRow {
  return {
    name: 'Summa',
    current: ledger.total_current,
    days_1_30: ledger.entries.reduce((s, e) => s + e.days_1_30, 0),
    days_31_60: ledger.entries.reduce((s, e) => s + e.days_31_60, 0),
    days_61_90: ledger.entries.reduce((s, e) => s + e.days_61_90, 0),
    days_90_plus: ledger.entries.reduce((s, e) => s + e.days_90_plus, 0),
    total_outstanding: ledger.total_outstanding,
  }
}
