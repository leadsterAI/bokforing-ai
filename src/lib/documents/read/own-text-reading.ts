/**
 * An upload nothing else reads (no AI on this installation, or a company
 * without it) still says who, when and how much where it is a PDF with a text
 * layer: those words fill the seller, the day and the total
 * (receipt-text-facts.ts), so the item reads as what it is and the bank row
 * that paid it can be proposed on arrival by its amount. A photo or a scan has
 * no text to read: its fields wait for a person, as before. Server only.
 */
import type { InvoiceExtractionResult } from '@/types'
import { emptyResult } from '@/lib/documents/inbox-extraction/extract-invoice-fields'
import { readPdfTextLayer } from './pdf'
import { receiptTextFacts, type ReceiptTextFacts } from './receipt-text-facts'

/**
 * The reader's own mark on what it read (InvoiceExtractionResult.ownTextVersion): an upload read
 * before a reader of this version (or before there was one) is read again by the inbox sweep
 * (own-text-reread.ts). Raise it when the reader learns to read more.
 */
export const OWN_TEXT_READER_VERSION = 2

/** Longer than this is a report or a contract, not a receipt: its text is not read here. */
const OWN_TEXT_MAX_PAGES = 10

/** Under this much text there is nothing to read (a scan with a stamp). */
const OWN_TEXT_MIN_CHARS = 20

/** The facts on the extraction's own fields; a field the text did not give stays empty. */
export function withTextFacts(result: InvoiceExtractionResult, facts: ReceiptTextFacts): InvoiceExtractionResult {
  return {
    ...result,
    ownTextVersion: OWN_TEXT_READER_VERSION,
    // What it is, so the bank row that paid it can be proposed on arrival (bank-match facts need a kind).
    documentKind: facts.kind,
    supplier: { ...result.supplier, name: facts.supplierName, orgNumber: facts.orgNumber, bankgiro: facts.bankgiro, plusgiro: facts.plusgiro },
    invoice: {
      ...result.invoice,
      invoiceNumber: facts.invoiceNumber,
      invoiceDate: facts.date,
      dueDate: facts.dueDate,
      paymentReference: facts.paymentReference,
      currency: facts.currency,
    },
    totals: { ...result.totals, total: facts.total, vatAmount: facts.vatAmount },
  }
}

/** The extraction an unread upload gets: its own text's facts for a text PDF, else the empty skeleton. */
export async function readByOwnText(file: { buffer: ArrayBuffer | Uint8Array; type: string }, pageCount: number | null): Promise<InvoiceExtractionResult> {
  // Read by this reader, found or not: the sweep does not read it again.
  const empty: InvoiceExtractionResult = { ...emptyResult(), ownTextVersion: OWN_TEXT_READER_VERSION }
  if (file.type !== 'application/pdf' || (pageCount !== null && pageCount > OWN_TEXT_MAX_PAGES)) return empty
  try {
    const read = await readPdfTextLayer(Buffer.from(file.buffer instanceof Uint8Array ? file.buffer : new Uint8Array(file.buffer)))
    const text = read.pages
      .filter((page) => page.hasTextLayer)
      .map((page) => page.text)
      .join('\n')
    if (text.replace(/\s/g, '').length < OWN_TEXT_MIN_CHARS) return empty
    return withTextFacts(empty, receiptTextFacts(text))
  } catch (err) {
    // Not readable as text (a broken or locked PDF): the fields wait for a person, as without this read.
    console.warn('[documents] own text reading failed:', err instanceof Error ? err.message : String(err))
    return empty
  }
}
