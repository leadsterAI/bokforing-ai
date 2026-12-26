import { describe, it, expect, vi, beforeEach } from 'vitest'

const log = vi.hoisted(() => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }))
vi.mock('@/lib/logger', () => ({ createLogger: () => log }))
vi.mock('@/lib/company/live-company', () => ({ ofLiveCompanies: (query: unknown) => query }))
vi.mock('@/lib/core/documents/storage-key', () => ({ downloadDocumentObject: vi.fn() }))
vi.mock('@/lib/documents/read/own-text-reading', () => ({ OWN_TEXT_READER_VERSION: 2, readByOwnText: vi.fn() }))
vi.mock('@/lib/suppliers/match-supplier', () => ({ matchSupplierId: vi.fn() }))
vi.mock('@/lib/operations/inbox-bank-match', () => ({ proposeBankMatchForInboxItem: vi.fn() }))
vi.mock('@/lib/operations/inbox-sort', () => ({ sortInboxItem: vi.fn() }))
vi.mock('@/lib/operations/inbox-supplier-invoice-proposal', () => ({ proposeSupplierInvoiceForInboxItem: vi.fn() }))
vi.mock('../lib/upload-and-extract', () => ({ countPdfPages: vi.fn(async () => 1) }))

import { rereadByOwnText } from '../lib/own-text-reread'
import { downloadDocumentObject } from '@/lib/core/documents/storage-key'
import { readByOwnText } from '@/lib/documents/read/own-text-reading'
import { matchSupplierId } from '@/lib/suppliers/match-supplier'
import { proposeBankMatchForInboxItem } from '@/lib/operations/inbox-bank-match'
import { proposeSupplierInvoiceForInboxItem } from '@/lib/operations/inbox-supplier-invoice-proposal'

const ROW = {
  id: 'item-1',
  company_id: 'co-1',
  updated_at: '2026-12-26T12:30:00Z',
  extracted_data: { supplier: { name: 'Provhandeln AB' }, totals: { total: 249 }, documentKind: null },
  matched_supplier_id: null,
  document_attachments: { id: 'doc-1', company_id: 'co-1', storage_path: 'co-1/doc-1.pdf', mime_type: 'application/pdf', extraction_model: 'skipped:ai_unconfigured' },
}

/** A table stub: the select answers the candidates, the guarded update answers what it wrote. */
function makeSupabase(rows: unknown[], writes: unknown[] = [{ id: 'item-1' }]) {
  const filters: Array<[string, string, unknown]> = []
  const updates: unknown[] = []
  const chain = (mode: 'select' | 'update') => {
    const self: Record<string, unknown> = {}
    for (const op of ['eq', 'is', 'like', 'neq', 'order']) {
      self[op] = (column: string, value: unknown) => {
        filters.push([op, column, value])
        return self
      }
    }
    self.limit = () => Promise.resolve({ data: rows, error: null })
    self.select = () => (mode === 'update' ? Promise.resolve({ data: writes, error: null }) : self)
    return self
  }
  const supabase = {
    from: () => ({
      select: () => chain('select'),
      update: (values: unknown) => {
        updates.push(values)
        return chain('update')
      },
    }),
  }
  return { supabase: supabase as never, filters, updates }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(downloadDocumentObject).mockResolvedValue({ blob: new Blob(['%PDF']), error: null } as never)
})

describe('rereadByOwnText: a PDF read before the current own-text reader is read again, once', () => {
  it('asks only for received, unbooked items no person wrote on, not read by AI nor by this reader', async () => {
    const { supabase, filters } = makeSupabase([])
    await rereadByOwnText(supabase)
    expect(filters).toEqual(
      expect.arrayContaining([
        ['eq', 'status', 'received'],
        ['is', 'created_supplier_invoice_id', null],
        ['is', 'extracted_data->personFields', null],
        ['is', 'extracted_data->ownTextVersion', null],
        ['eq', 'document_attachments.mime_type', 'application/pdf'],
        ['like', 'document_attachments.extraction_model', 'skipped:%'],
      ]),
    )
  })

  it('writes what it found with the supplier it meets, then meets the item as on arrival', async () => {
    const { supabase, updates, filters } = makeSupabase([ROW])
    vi.mocked(readByOwnText).mockResolvedValue({
      ownTextVersion: 2,
      documentKind: 'receipt',
      supplier: { name: 'Provhandeln AB' },
      invoice: { invoiceDate: '2026-12-20' },
      totals: { total: 249 },
    } as never)
    vi.mocked(matchSupplierId).mockResolvedValue('sup-1')
    expect(await rereadByOwnText(supabase)).toEqual({ read: 1, nothingFound: 0, refused: 0 })
    expect(updates[0]).toMatchObject({ extracted_data: { documentKind: 'receipt', ownTextVersion: 2 }, matched_supplier_id: 'sup-1' })
    // Under the item's own updated_at: a person's edit meanwhile wins.
    expect(filters).toContainEqual(['eq', 'updated_at', ROW.updated_at])
    expect(proposeBankMatchForInboxItem).toHaveBeenCalledWith(supabase, 'co-1', 'item-1')
    expect(proposeSupplierInvoiceForInboxItem).toHaveBeenCalledWith('co-1', 'item-1')
  })

  it('found nothing (a scan): the reading stays as it was, marked, and nothing more is done', async () => {
    const { supabase, updates } = makeSupabase([ROW])
    vi.mocked(readByOwnText).mockResolvedValue({ ownTextVersion: 2, supplier: { name: null }, invoice: {}, totals: { total: null } } as never)
    expect(await rereadByOwnText(supabase)).toEqual({ read: 0, nothingFound: 1, refused: 0 })
    expect(updates[0]).toMatchObject({ extracted_data: { ...ROW.extracted_data, ownTextVersion: 2 } })
    expect(proposeBankMatchForInboxItem).not.toHaveBeenCalled()
  })

  it('an item changed meanwhile takes no reading and is met with nothing', async () => {
    const { supabase } = makeSupabase([ROW], [])
    vi.mocked(readByOwnText).mockResolvedValue({ ownTextVersion: 2, supplier: { name: 'Provhandeln AB' }, invoice: {}, totals: { total: 249 } } as never)
    vi.mocked(matchSupplierId).mockResolvedValue(null)
    expect(await rereadByOwnText(supabase)).toEqual({ read: 0, nothingFound: 0, refused: 1 })
    expect(proposeBankMatchForInboxItem).not.toHaveBeenCalled()
  })
})
