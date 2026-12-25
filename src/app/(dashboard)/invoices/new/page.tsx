import NewInvoiceEditor from '@/components/invoices/editor/NewInvoiceEditor'
import { parseNewEditorParams } from '@/lib/invoices/editor/new-editor-params'
import { readNumberPeek } from '@/lib/invoices/editor/read-number-peek'
import type { InvoiceDocumentType } from '@/types'
import { getDashboardAuthContext } from '../../request-context'

/**
 * Ny faktura (and offert, proforma, följesedel, självfaktura, copy): the
 * one-screen editor, a full-bleed page (MainContainer) with a URL, a working
 * back button and reload safety. ?type= preselects the document type,
 * ?copy=<id> copies an invoice, ?type=self_billed&inbox=<id> registers a
 * självfaktura from an Inkorg document, ?customer=<id> starts one for a
 * customer (lib/invoices/editor/new-editor-params.ts).
 *
 * bokföring.ai: a new document's next number (GET /api/invoices/next-number)
 * is read here, so the bar's "Utkast · får nummer 004 när den skickas" is in
 * the first picture: the page is never kept by the browser (every /new), and
 * every open and reload showed "Utkast" alone first, the number a moment
 * after (lib/invoices/editor/read-number-peek.ts).
 */
export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { documentType, selfBilled, copyFromId, inboxItemId, customerId } = parseNewEditorParams(await searchParams)
  // A copy takes its type from the invoice it copies, a självfaktura carries
  // the seller's number, a följesedel has no peek: the editor reads those.
  const peekType: InvoiceDocumentType | null =
    copyFromId || selfBilled || documentType === 'delivery_note' ? null : (documentType ?? 'invoice')
  const { user } = await getDashboardAuthContext()
  const numberPeek = peekType && user ? await readNumberPeek(peekType) : null
  return (
    <NewInvoiceEditor
      key={`${copyFromId ?? ''}:${documentType ?? ''}:${selfBilled ? 'self' : ''}:${inboxItemId ?? ''}:${customerId ?? ''}`}
      copyFromId={copyFromId}
      selfBilled={selfBilled}
      inboxItemId={inboxItemId}
      documentType={documentType}
      customerId={customerId}
      numberPeek={numberPeek}
    />
  )
}
