import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CreditNoteSeedProvider, type CreditNoteSeed } from '@/components/invoices/editor/credit-seed'
import type { InvoiceWithRelations } from '@/components/invoices/types'
import { creditBooksOriginalFirst, creditNoteNeedsJournalEntry } from '@/lib/bookkeeping/booking-mode'
import { creditPreviewIssueOre } from '@/lib/bookkeeping/ledger-carried-sek'
import { creditedAmount } from '@/lib/invoices/build-credit-note'
import { buildCreditNoteItem } from '@/lib/invoices/build-credit-note-item'
import { partialCreditLedgerRefusal, partialCreditOriginalRefusal, readEarlierCreditNotes } from '@/lib/invoices/partial-credit'
import { createLogger } from '@/lib/logger'
import type { InvoiceItem } from '@/types'
import { getDashboardAuthContext, getDashboardCompanyId, getDashboardSettings } from '../../../../request-context'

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
  // A move in the app (the router's own request, a prefetch) draws the page
  // in the browser, which reads it itself: the seed would go unused there,
  // and its reads would only hold the move up.
  if ((await headers()).get('rsc') === '1') return children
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
    const invoice = data as InvoiceWithRelations
    const [earlierCreditNotes, ledger] = await Promise.all([
      readEarlierCreditNotes(supabase, data.company_id, data.id),
      readLedgerAnswers(supabase, companyId, invoice),
    ])
    return { invoiceId: id, invoice, earlierCreditNotes, ...ledger }
  } catch (err) {
    log.warn('invoice read for the credit page failed', err as Error)
    return null
  }
}

/**
 * The editor's two reads of the books once the invoice is known, made as it
 * makes them, from the company settings the dashboard read for this request
 * (the row the browser's settings start from): whether part of it can be
 * credited, and the öre the full credit mirrors. Without them the rows stood
 * as a full credit and the primary disabled until the browser had read them.
 * The editor reads both again and has the last word; a read that fails here
 * is left to it.
 */
async function readLedgerAnswers(
  supabase: SupabaseClient,
  companyId: string,
  invoice: InvoiceWithRelations,
): Promise<Pick<CreditNoteSeed, 'ledgerRefusal' | 'issueOre'>> {
  const { data: settings } = await getDashboardSettings()
  if (!settings) return {}
  const books = creditNoteNeedsJournalEntry(settings.accounting_method === 'cash' ? 'cash' : 'accrual', invoice)
  const booksOriginalFirst = creditBooksOriginalFirst(settings, invoice)
  const pureRefusal = partialCreditOriginalRefusal(invoice, { journalEntryRequired: books })?.details.reason ?? null
  const [ledgerRefusal, issueOre] = await Promise.all([
    pureRefusal
      ? undefined
      : partialCreditLedgerRefusal(supabase, companyId, invoice, { booksOriginalFirst }).then(
          (refusal) => refusal?.details.reason ?? null,
          (err: unknown) => {
            // Left to the editor's own read, which decides the same way.
            log.warn('partial credit ledger read for the credit page failed', err as Error)
            return undefined
          },
        ),
    books
      ? creditPreviewIssueOre(
          supabase,
          companyId,
          invoice,
          {
            total: creditedAmount(invoice.total),
            vat_amount: creditedAmount(invoice.vat_amount),
            items: invoice.items.map((item) => buildCreditNoteItem(invoice.id, item)),
          },
          booksOriginalFirst,
          settings,
        ).catch((err: unknown) => {
          // Left to the editor's own read, which decides the same way.
          log.warn('credit issue rounding read for the credit page failed', err as Error)
          return undefined
        })
      : undefined,
  ])
  return { ledgerRefusal, issueOre }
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
