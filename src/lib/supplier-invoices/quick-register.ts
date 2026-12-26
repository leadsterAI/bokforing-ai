/**
 * A supplier invoice the inbox read whole, registered with one yes: the
 * seller, what to pay, its moms, its own number and its days all stand on the
 * invoice and were read (by the AI or from the PDF's own text), the moms is
 * one Swedish rate, and the account is known (the supplier's own, or the one
 * its earlier bookings used). Then Kvitton offers Registrera beside the
 * summary of what is registered, instead of Skapa leverantörsfaktura's form,
 * its supplier dialog, its account search and its two-step review.
 *
 * Conservative on purpose: anything the reading did not state (a rate it
 * cannot tell, no moms, another currency, no number or due day) leaves the
 * invoice to the form, where a person fills it in. The registration itself is
 * the form's: the same payload (buildSupplierInvoicePayload) to the same
 * convert endpoint, which checks the period, the totals and the number again.
 *
 * Pure: a reading in, the facts out (or null).
 */
import type { InvoiceExtractionResult } from '@/types'
import { roundOre } from '@/lib/money'
import { isSaneDateString } from '@/lib/invariants/iso-date'
import { isLedgerCurrency } from '@/lib/bookkeeping/currency-utils'

export interface QuickRegisterFacts {
  sellerName: string
  orgNumber: string | null
  bankgiro: string | null
  plusgiro: string | null
  invoiceNumber: string
  invoiceDate: string
  dueDate: string
  paymentReference: string | null
  /** What to pay, moms included, in kronor. */
  total: number
  vat: number
  /** total - vat: the row's amount. */
  net: number
  /** The one moms rate, as the form stores it (0.25, 0.12, 0.06). */
  vatRate: 0.25 | 0.12 | 0.06
}

const RATES = [0.25, 0.12, 0.06] as const

/** The one Swedish rate the moms is of the net, to the öre; null for none (several rates, or none of them). */
export function rateOf(net: number, vat: number): QuickRegisterFacts['vatRate'] | null {
  if (!(net > 0) || !(vat > 0)) return null
  return RATES.find((rate) => Math.abs(roundOre(net * rate) - vat) <= 0.01 * Math.max(1, Math.ceil(net / 1000))) ?? null
}

/** The facts for one yes, or null when the reading leaves the invoice to the form. */
export function quickRegisterFacts(
  reading: Pick<InvoiceExtractionResult, 'documentKind' | 'supplier' | 'invoice' | 'totals' | 'lineItems'> | null | undefined,
): QuickRegisterFacts | null {
  if (!reading || reading.documentKind !== 'supplier_invoice') return null
  const name = reading.supplier?.name?.trim()
  const invoiceNumber = reading.invoice?.invoiceNumber?.trim()
  const invoiceDate = reading.invoice?.invoiceDate ?? ''
  const dueDate = reading.invoice?.dueDate ?? ''
  const total = reading.totals?.total
  const vat = reading.totals?.vatAmount
  if (!name || !invoiceNumber || !isSaneDateString(invoiceDate) || !isSaneDateString(dueDate)) return null
  // In the ledger's own currency only: another one is the form's (its rate).
  if (reading.invoice?.currency && !isLedgerCurrency(reading.invoice.currency)) return null
  if (typeof total !== 'number' || !(total > 0) || typeof vat !== 'number' || !(vat > 0) || vat >= total) return null
  // Lines with rates of their own are the form's to split.
  const lineRates = new Set((reading.lineItems ?? []).map((line) => line.vatRate).filter((rate) => rate != null))
  if (lineRates.size > 1) return null
  const net = roundOre(total - vat)
  const vatRate = rateOf(net, vat)
  if (!vatRate) return null
  return {
    sellerName: name,
    orgNumber: reading.supplier?.orgNumber ?? null,
    bankgiro: reading.supplier?.bankgiro ?? null,
    plusgiro: reading.supplier?.plusgiro ?? null,
    invoiceNumber,
    invoiceDate,
    dueDate,
    paymentReference: reading.invoice?.paymentReference ?? null,
    total,
    vat,
    net,
    vatRate,
  }
}
