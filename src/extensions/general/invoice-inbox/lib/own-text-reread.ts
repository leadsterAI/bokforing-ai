/**
 * The inbox sweep's second re-read: a PDF uploaded where nothing read it with
 * AI, before the document's own-text reader could read it (or before it read
 * as much as it does now), is read again by that reader, by itself, once.
 * Bauhaus & Co KB's receipt came in before its kind was read from its text,
 * so the bank row that paid it was never proposed; it stayed unread for good.
 *
 * A candidate: an item still received, never booked or registered, with no
 * field a person wrote (personFields), whose PDF was not read by the AI (its
 * document carries a skip stamp, as an upload without AI gets) and whose
 * reading carries no mark of the current reader (ownTextVersion). A few per
 * pass, oldest first; each is read at most once per reader version: what it
 * finds or not is written with the mark, under a compare-and-set on the
 * item's updated_at, so a person's edit meanwhile wins and the reading is
 * dropped. On a reading the item is met with its supplier, the bank row that
 * paid it, its place in the inbox and a ready proposal, as on arrival.
 *
 * Never throws: a failed pass is logged, and the next pass tries again.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { ofLiveCompanies } from '@/lib/company/live-company'
import { downloadDocumentObject } from '@/lib/core/documents/storage-key'
import { createLogger } from '@/lib/logger'
import { keepPersonChoices } from '@/lib/documents/person-corrections'
import { OWN_TEXT_READER_VERSION, readByOwnText } from '@/lib/documents/read/own-text-reading'
import { matchSupplierId } from '@/lib/suppliers/match-supplier'
import { proposeBankMatchForInboxItem } from '@/lib/operations/inbox-bank-match'
import { sortInboxItem } from '@/lib/operations/inbox-sort'
import { proposeSupplierInvoiceForInboxItem } from '@/lib/operations/inbox-supplier-invoice-proposal'
import type { InvoiceExtractionResult } from '@/types'
import { countPdfPages } from './upload-and-extract'

const log = createLogger('invoice-inbox/own-text-reread')

/** Items read again per pass: the sweep runs every two minutes. */
export const OWN_TEXT_REREAD_BATCH = 5

type Document = { id: string; company_id: string; storage_path: string | null; mime_type: string | null; extraction_model: string | null }

interface Candidate {
  id: string
  company_id: string
  updated_at: string
  extracted_data: Record<string, unknown> | null
  matched_supplier_id: string | null
  document_attachments: Document | Document[] | null
}

const COLUMNS =
  'id, company_id, updated_at, extracted_data, matched_supplier_id, document_attachments!inner(id, company_id, storage_path, mime_type, extraction_model), companies!inner(archived_at)'

export interface OwnTextRereadSummary {
  read: number
  nothingFound: number
  refused: number
}

/** True when a reading found something to show: a seller, a day or a sum. */
function foundAnything(reading: InvoiceExtractionResult): boolean {
  return Boolean(reading.supplier?.name || reading.invoice?.invoiceDate || reading.totals?.total != null)
}

/** Read again the inbox PDFs read before the current own-text reader. Never throws. */
export async function rereadByOwnText(supabase: SupabaseClient): Promise<OwnTextRereadSummary> {
  const summary: OwnTextRereadSummary = { read: 0, nothingFound: 0, refused: 0 }
  try {
    const { data, error } = await ofLiveCompanies(supabase.from('invoice_inbox_items').select(COLUMNS))
      .eq('status', 'received')
      .is('created_supplier_invoice_id', null)
      .is('created_journal_entry_id', null)
      .is('extracted_data->personFields', null)
      .is('extracted_data->ownTextVersion', null)
      .eq('document_attachments.mime_type', 'application/pdf')
      .like('document_attachments.extraction_model', 'skipped:%')
      .neq('document_attachments.extraction_model', 'skipped:too_many_pages')
      .order('created_at', { ascending: true })
      .limit(OWN_TEXT_REREAD_BATCH)
    if (error) {
      log.error('own text reread select failed', { error: error.message })
      return summary
    }
    for (const row of (data ?? []) as unknown as Candidate[]) {
      const outcome = await rereadOne(supabase, row)
      if (outcome === 'read') summary.read += 1
      else if (outcome === 'nothing') summary.nothingFound += 1
      else summary.refused += 1
    }
    if (summary.read + summary.nothingFound + summary.refused > 0) log.info('own text reread pass', { ...summary })
  } catch (err) {
    log.error('own text reread pass failed', { error: err instanceof Error ? err.message : String(err) })
  }
  return summary
}

async function rereadOne(supabase: SupabaseClient, row: Candidate): Promise<'read' | 'nothing' | 'refused'> {
  const doc = Array.isArray(row.document_attachments) ? (row.document_attachments[0] ?? null) : row.document_attachments
  // The item's file is read for the item's company only.
  if (!doc || doc.company_id !== row.company_id || !doc.storage_path) return 'refused'
  const { blob, error } = await downloadDocumentObject(supabase, doc.storage_path, row.company_id)
  if (error || !blob) {
    log.warn('own text reread download failed', { doc: doc.id, error: error?.message ?? 'empty' })
    return 'refused'
  }
  const buffer = await blob.arrayBuffer()
  const reading = await readByOwnText({ buffer, type: 'application/pdf' }, await countPdfPages(buffer))
  const found = foundAnything(reading)
  // What it found replaces the empty or older reading (a category a person chose rides along);
  // nothing found keeps the reading as it was, marked as read by this reader.
  const next = found
    ? keepPersonChoices(row.extracted_data, reading)
    : { ...(row.extracted_data ?? {}), ownTextVersion: OWN_TEXT_READER_VERSION }
  const matchedSupplierId = found ? await matchSupplierId(supabase, row.company_id, reading.supplier) : null
  const { data: written, error: writeError } = await supabase
    .from('invoice_inbox_items')
    .update({
      extracted_data: next as unknown as Record<string, unknown>,
      // Only a positive match is written: a supplier picked by hand stays.
      matched_supplier_id: matchedSupplierId ?? row.matched_supplier_id,
    })
    .eq('id', row.id)
    .eq('company_id', row.company_id)
    .eq('status', 'received')
    .eq('updated_at', row.updated_at)
    .is('created_supplier_invoice_id', null)
    .is('created_journal_entry_id', null)
    .select('id')
  if (writeError || !Array.isArray(written) || written.length === 0) {
    if (writeError) log.warn('own text reread write failed', { item: row.id, error: writeError.message })
    return 'refused'
  }
  if (!found) return 'nothing'
  // Read late: met as on arrival. Each never throws.
  await proposeBankMatchForInboxItem(supabase, row.company_id, row.id)
  await sortInboxItem(supabase, row.company_id, row.id, log)
  await proposeSupplierInvoiceForInboxItem(row.company_id, row.id)
  return 'read'
}
