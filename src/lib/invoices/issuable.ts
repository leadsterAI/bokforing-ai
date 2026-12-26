import { isCreditNoteDocument } from '@/lib/bookkeeping/credit-note-state'
import { foreignInvoiceVatRate } from '@/lib/bookkeeping/invoice-line-vat-treatment'
import { hasRequiredInvoicePaymentAccount } from '@/lib/cash-accounts/invoice-payment-accounts'
import { hasRequiredSellerVatNumber } from '@/lib/invoices/seller-vat-number'
import {
  invoicePartiesVerdict,
  type InvoicePartiesCustomer,
  type InvoicePartiesInvoice,
  type InvoicePartiesVerdict,
} from '@/lib/invoices/invoice-parties'
import type { CompanySettings, Invoice } from '@/types'

/**
 * Whether a draft can be issued (issuable), client-safe so a confirm can ask
 * before a number is taken. The issue doors read it through
 * lib/invoices/issue-and-book-invoice.ts, which re-exports it.
 */

/** Why a door refuses, as a code of the error registry. */
export interface IssueRefusal {
  code: string
  details?: Record<string, unknown>
  /**
   * Set when more than one detail is missing (details.also_missing names the
   * others): one answer that says all of it, so the owner or their AI fixes
   * everything in one go instead of one refusal at a time.
   */
  messageSv?: string
  messageEn?: string
}

/** What each missing detail is, in a few words, for the one answer that names several. */
const MISSING_DETAIL_WORDS: Readonly<Record<string, { sv: string; en: string }>> = {
  INVOICE_SEND_PAYMENT_ACCOUNT_MISSING: {
    sv: 'betalningsuppgifter för fakturans valuta (bankgiro, plusgiro, Swish eller bankkonto, IBAN för andra valutor), under Inställningar → Försäljning och inköp → Fakturor',
    en: "payment details for the invoice's currency (bankgiro, plusgiro, Swish or a bank account, an IBAN for other currencies), under Settings → Sales and purchases → Invoices",
  },
  INVOICE_SEND_VAT_NUMBER_MISSING: {
    sv: 'företagets momsregistreringsnummer, under Inställningar → Bokföring och skatt → Moms och skatt',
    en: "the company's VAT number, under Settings → Bookkeeping and tax → VAT and tax",
  },
  INVOICE_SEND_SELLER_ADDRESS_MISSING: {
    sv: 'företagets namn och adress, under Inställningar → Företagsuppgifter',
    en: "the company's name and address, under Settings → Company details",
  },
  INVOICE_SEND_BUYER_ADDRESS_MISSING: {
    sv: 'kundens namn och adress, på kunden',
    en: "the customer's name and address, on the customer",
  },
}

/** One refusal for every missing detail: the first one's code, the rest in details.also_missing, one sentence for all. */
export function missingDetailsRefusal(missing: readonly IssueRefusal[]): IssueRefusal | null {
  if (missing.length === 0) return null
  if (missing.length === 1) return missing[0]
  const [first, ...rest] = missing
  const words = missing.map((refusal) => MISSING_DETAIL_WORDS[refusal.code]).filter((w): w is { sv: string; en: string } => !!w)
  return {
    ...first,
    details: { ...first.details, also_missing: rest.map((refusal) => refusal.code) },
    messageSv: `Fakturan kan inte skickas än. Det här saknas: ${words.map((w) => w.sv).join('; ')}.`,
    messageEn: `The invoice cannot be issued yet. Missing: ${words.map((w) => w.en).join('; ')}.`,
  }
}

/**
 * The issue step's refusal for the seller's VAT number and the two parties'
 * names and addresses, in its order: the VAT number first. issuable asks it
 * of a saved draft; the invoice editor asks it of its form before a send
 * numbers the document.
 */
export function sellerAndPartiesRefusal(
  sellerVatNumberPresent: boolean,
  parties: InvoicePartiesVerdict,
): IssueRefusal | null {
  if (!sellerVatNumberPresent) return { code: 'INVOICE_SEND_VAT_NUMBER_MISSING' }
  if (parties === 'seller_missing') return { code: 'INVOICE_SEND_SELLER_ADDRESS_MISSING' }
  if (parties === 'buyer_missing') return { code: 'INVOICE_SEND_BUYER_ADDRESS_MISSING' }
  return null
}

/**
 * Whether this draft can be issued, the one answer of mark-sent, the email
 * send, bulk Bokför and the digital mailboxes. Each door asks before a number
 * is taken, and after the payee snapshot: the payment account reads the
 * frozen payee. A linked credit note has its own issue step, so a door routes
 * it there first (a door without one refuses it); what reaches this question
 * with a total below zero has no original to name (ML 17 kap 22 §).
 *
 * The seller's and the buyer's name and address (ML 17 kap 24 § p.5-6) are
 * read off the joined customer and the lines' deductions
 * (invoicePartiesVerdict): every door selects the customer with its address
 * columns and the items with deduction_type.
 */
export function issuable(
  invoice: Pick<Invoice, 'credited_invoice_id' | 'currency' | 'document_type' | 'total' | 'vat_treatment'>
    & Partial<Pick<Invoice, 'payment_details' | 'total_sek' | 'exchange_rate'>>
    & Pick<InvoicePartiesInvoice, 'items'>
    & { customer?: InvoicePartiesCustomer | null },
  settings: CompanySettings,
): IssueRefusal | null {
  if (isCreditNoteDocument(invoice)) return { code: 'INVOICE_CREDIT_NOTE_NOT_ISSUABLE' }
  // A line at a foreign VAT rate (an imported OSS row) cannot be booked
  // (generatePerRateLines refuses it): refused before a number is taken.
  const foreignRate = foreignInvoiceVatRate(invoice.items)
  if (foreignRate !== null) return { code: 'INVOICE_BOOKING_FOREIGN_VAT_RATE', details: { vat_rate: foreignRate } }
  // Every missing detail at once, in the order they were asked one at a time: payment details,
  // the VAT number, then the seller's and the buyer's name and address.
  const missing: IssueRefusal[] = []
  if (!hasRequiredInvoicePaymentAccount(settings, invoice)) {
    missing.push({ code: 'INVOICE_SEND_PAYMENT_ACCOUNT_MISSING', details: { currency: invoice.currency } })
  }
  const vatNumber = sellerAndPartiesRefusal(hasRequiredSellerVatNumber(settings, invoice), 'ok')
  if (vatNumber) missing.push(vatNumber)
  const parties = sellerAndPartiesRefusal(true, invoicePartiesVerdict(invoice, invoice.customer, settings))
  if (parties) missing.push(parties)
  return missingDetailsRefusal(missing)
}
