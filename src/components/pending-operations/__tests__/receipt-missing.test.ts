import { describe, expect, it } from 'vitest'
import { receiptMissingOnRow } from '../receipt-missing'

const op = (fields: Record<string, unknown>) =>
  ({ operation_type: 'categorize_transaction', params: { transaction_id: 't1' }, preview_data: { underlag: null }, ...fields }) as never

describe('receiptMissingOnRow: a bank row proposal whose receipt has not come', () => {
  const missing = new Set(['t1'])

  it('says so where Kvitton lists the row', () => {
    expect(receiptMissingOnRow(op({}), missing)).toBe(true)
    expect(receiptMissingOnRow(op({ params: { transaction_id: 't2' } }), missing)).toBe(false)
  })

  it('never for a proposal that brings its receipt along', () => {
    expect(receiptMissingOnRow(op({ params: { transaction_id: 't1', document_id: 'd1' } }), missing)).toBe(false)
    expect(receiptMissingOnRow(op({ preview_data: { underlag: { document_id: 'd1' } } }), missing)).toBe(false)
  })

  it('never before the answer, nor for another kind', () => {
    expect(receiptMissingOnRow(op({}), null)).toBe(false)
    expect(receiptMissingOnRow(op({ operation_type: 'create_voucher' }), missing)).toBe(false)
  })
})
