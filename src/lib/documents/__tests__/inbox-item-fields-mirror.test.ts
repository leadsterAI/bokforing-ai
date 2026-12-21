/**
 * updateInboxItemFields mirrors the corrected reading onto the document row
 * (document_attachments.extracted_data), best effort: the edit stands
 * whatever the mirror answers, a dry run, a frozen item and a conflict write
 * nothing to the document.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueuedMockSupabase } from '@/tests/helpers'

const mirror = vi.fn()
vi.mock('@/lib/documents/reading-correction', () => ({
  mirrorCorrectedReadingToDocument: (...args: unknown[]) => mirror(...args),
}))

// A typed supplier is looked up in the register (matchSupplierByIdentity).
const matchSupplier = vi.fn()
vi.mock('@/lib/suppliers/match-supplier', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/suppliers/match-supplier')>()),
  matchSupplierByIdentity: (...args: unknown[]) => matchSupplier(...args),
}))

import { updateInboxItemFields } from '../inbox-item-actions'
import { supplierIdentityFrom } from '@/lib/suppliers/match-supplier'
import type { OperationContext } from '@/lib/operations/types'

const { supabase, enqueue, reset, findCall } = createQueuedMockSupabase()
const ctx = { supabase, companyId: 'co-1', userId: 'user-1', log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } } as unknown as OperationContext
// The matcher the doors pass in (inboxSupplierMatcher), over the mocked lookup.
const opts = { matchSupplier: (supplier: unknown) => matchSupplier(supabase, 'co-1', supplierIdentityFrom(supplier)) }

const reading = { supplier: { name: 'Telia' }, invoice: { currency: 'SEK' }, totals: { total: 500 }, lineItems: [], vatBreakdown: [], confidence: 0.9 }
const item = (over: Record<string, unknown> = {}) => ({
  id: 'item-1',
  document_id: 'doc-1',
  extracted_data: reading,
  created_supplier_invoice_id: null,
  updated_at: '2026-10-01T08:00:00.000Z',
  ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  reset()
  mirror.mockResolvedValue('mirrored')
  matchSupplier.mockResolvedValue(null)
})

describe('updateInboxItemFields: the document follows the correction', () => {
  it('mirrors the saved reading onto the item\'s document', async () => {
    enqueue({ data: item() })
    const saved = { ...reading, totals: { total: 450 }, totalSource: null }
    enqueue({ data: { id: 'item-1', extracted_data: saved } })

    const outcome = await updateInboxItemFields(ctx, 'item-1', { totals: { total: 450 } }, opts)

    expect(outcome).toEqual({ ok: true, data: { id: 'item-1', extracted_data: saved, matched_supplier_id: null } })
    expect(findCall('invoice_inbox_items', 'select')?.[0]).toContain('document_id')
    expect(mirror).toHaveBeenCalledWith({ documentId: 'doc-1', companyId: 'co-1', reading: saved })
  })

  it.each(['locked', 'failed', 'no_document'])('keeps the edit when the mirror answers %s', async (answer) => {
    mirror.mockResolvedValue(answer)
    enqueue({ data: item() })
    enqueue({ data: { id: 'item-1', extracted_data: reading } })

    const outcome = await updateInboxItemFields(ctx, 'item-1', { supplier: { name: 'Telia Sverige AB' } }, opts)

    expect(outcome.ok).toBe(true)
  })

  it('matches a supplier typed by hand to the register and says which (walk 60: an unread credit note)', async () => {
    matchSupplier.mockResolvedValue({ supplierId: 'sup-7' })
    enqueue({ data: item({ extracted_data: {} }) })
    enqueue({ data: { id: 'item-1', extracted_data: reading, matched_supplier_id: 'sup-7' } })

    const outcome = await updateInboxItemFields(ctx, 'item-1', { supplier: { orgNumber: '556712-3456' } }, opts)

    expect(matchSupplier).toHaveBeenCalledWith(supabase, 'co-1', expect.objectContaining({ orgNumber: '556712-3456' }))
    expect(findCall('invoice_inbox_items', 'update')?.[0]).toMatchObject({ matched_supplier_id: 'sup-7' })
    expect(outcome).toMatchObject({ ok: true, data: { matched_supplier_id: 'sup-7' } })
  })

  it('clears a match when the typed supplier is not in the register, and keeps it when the lookup fails', async () => {
    enqueue({ data: item() })
    enqueue({ data: { id: 'item-1', extracted_data: reading, matched_supplier_id: null } })
    await updateInboxItemFields(ctx, 'item-1', { supplier: { name: 'Okänd Leverantör AB' } }, opts)
    expect(findCall('invoice_inbox_items', 'update')?.[0]).toMatchObject({ matched_supplier_id: null })

    reset()
    matchSupplier.mockRejectedValue(new Error('down'))
    enqueue({ data: item() })
    enqueue({ data: { id: 'item-1', extracted_data: reading } })
    await updateInboxItemFields(ctx, 'item-1', { supplier: { name: 'Telia Sverige AB' } }, opts)
    expect(findCall('invoice_inbox_items', 'update')?.[0]).not.toHaveProperty('matched_supplier_id')
  })

  it('leaves the supplier match alone when no supplier field is corrected', async () => {
    enqueue({ data: item() })
    enqueue({ data: { id: 'item-1', extracted_data: reading } })
    await updateInboxItemFields(ctx, 'item-1', { totals: { total: 450 } }, opts)
    expect(matchSupplier).not.toHaveBeenCalled()
    expect(findCall('invoice_inbox_items', 'update')?.[0]).not.toHaveProperty('matched_supplier_id')
  })

  it('writes nothing to the document on a dry run', async () => {
    enqueue({ data: item() })
    const outcome = await updateInboxItemFields(ctx, 'item-1', { totals: { total: 450 } }, { ...opts, dryRun: true })
    expect(outcome.ok).toBe(true)
    expect(mirror).not.toHaveBeenCalled()
  })

  it('writes nothing to the document for a frozen item, a conflict or a missing item', async () => {
    enqueue({ data: item({ created_supplier_invoice_id: 'si-1' }) })
    expect(await updateInboxItemFields(ctx, 'item-1', { totals: { total: 450 } })).toMatchObject({ ok: false, code: 'INBOX_ITEM_EDIT_LOCKED' })

    enqueue({ data: item() })
    enqueue({ data: null })
    expect(await updateInboxItemFields(ctx, 'item-1', { totals: { total: 450 } })).toMatchObject({ ok: false, code: 'INBOX_ITEM_EDIT_CONFLICT' })

    enqueue({ data: null })
    expect(await updateInboxItemFields(ctx, 'item-1', { totals: { total: 450 } })).toMatchObject({ ok: false, code: 'INBOX_ITEM_NOT_FOUND' })

    expect(mirror).not.toHaveBeenCalled()
  })
})
