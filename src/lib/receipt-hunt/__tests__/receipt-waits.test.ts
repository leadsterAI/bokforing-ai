import { describe, expect, it } from 'vitest'
import { receiptBroughtTo, receiptWaitsByRow } from '../receipt-waits'

const TX = '44444444-4444-4444-8444-444444444444'
const TX_2 = '55555555-5555-4555-8555-555555555555'
const DOC = '11111111-1111-4111-8111-111111111111'

describe('receiptWaitsByRow: a bank row whose receipt has come in a proposal', () => {
  it('reads the row of a proposal that brings a receipt, and none that brings none', () => {
    expect(receiptBroughtTo({ operation_type: 'attach_document_to_transaction', params: { transaction_id: TX, document_id: DOC } })).toBe(TX)
    expect(receiptBroughtTo({ operation_type: 'categorize_transaction', params: { transaction_id: TX, document_id: DOC } })).toBe(TX)
    // A booking without a file brings no receipt.
    expect(receiptBroughtTo({ operation_type: 'categorize_transaction', params: { transaction_id: TX } })).toBeNull()
    // Another kind never counts, whatever it holds.
    expect(receiptBroughtTo({ operation_type: 'match_transaction_invoice', params: { transaction_id: TX, document_id: DOC } })).toBeNull()
    expect(receiptBroughtTo({ operation_type: 'attach_document_to_transaction', params: null })).toBeNull()
  })

  it('names the oldest waiting proposal for each row', () => {
    const byRow = receiptWaitsByRow([
      { id: 'op-1', operation_type: 'attach_document_to_transaction', params: { transaction_id: TX, document_id: DOC } },
      { id: 'op-2', operation_type: 'categorize_transaction', params: { transaction_id: TX, document_id: DOC } },
      { id: 'op-3', operation_type: 'categorize_transaction', params: { transaction_id: TX_2, document_id: DOC } },
    ])
    expect(Object.fromEntries(byRow)).toEqual({ [TX]: 'op-1', [TX_2]: 'op-3' })
  })
})
