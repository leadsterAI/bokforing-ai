import { describe, expect, it } from 'vitest'
import { ROW_BOOKING_PROPOSAL_TYPES, firstProposalByRow } from '../by-row'

describe('firstProposalByRow: which waiting proposal books a bank row', () => {
  it('keeps the oldest proposal for a row, across the kinds that book rows', () => {
    expect(
      firstProposalByRow([
        { id: 'p1', operation_type: 'categorize_transaction', params: { transaction_id: 't1' } },
        { id: 'p2', operation_type: 'bulk_book_transactions', params: { tx_ids: ['t2', 't3'] } },
        { id: 'p3', operation_type: 'categorize_transaction', params: { transaction_id: 't1' } },
        { id: 'p4', operation_type: 'match_transaction_invoice', params: { transaction_id: 't4' } },
        { id: 'p5', operation_type: 'create_customer', params: { name: 'Kund AB' } },
        { id: 'p6', operation_type: 'categorize_transaction', params: null },
      ]),
    ).toEqual({ t1: 'p1', t2: 'p2', t3: 'p2', t4: 'p4' })
  })

  it('reads the kinds that book or settle rows', () => {
    expect(ROW_BOOKING_PROPOSAL_TYPES).toContain('categorize_transaction')
    expect(ROW_BOOKING_PROPOSAL_TYPES).toContain('match_transaction_invoice')
    expect(ROW_BOOKING_PROPOSAL_TYPES).not.toContain('create_customer')
  })
})
