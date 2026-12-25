import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const preview = vi.hoisted(() => vi.fn())
vi.mock('@/lib/bookkeeping/proposal-preview', () => ({ previewProposalLines: preview }))

import { accountProposal } from '@/lib/bookkeeping/proposal'
import { makeTransaction } from '@/tests/helpers'
import { bookedAsSuggested } from '../booked-as-suggested'

/*
 * bokföring.ai: a booking on the booking screen from a suggestion it filled in
 * is the suggestion's acceptance only when its own lines were booked: the
 * lines door's final carries no moms, so a moms line taken out still read
 * "bokförde enligt förslaget".
 */
const ctx = { supabase: {} as never, companyId: 'co-1', log: { warn: vi.fn() } as never }
const tx = makeTransaction({ id: 'tx-1', amount: -1250, amount_sek: -1250, currency: 'SEK', exchange_rate: 1 })
const proposal = accountProposal({ id: 'assistant:tx-1', source: 'assistant', account: '5410', label: 'Förbrukningsinventarier', category: 'expense_equipment', vat_treatment: 'standard_25', amount: -1250 })
const suggestedLines = [
  { side: 'debet', account: '5410', amount: 1000 },
  { side: 'debet', account: '2641', amount: 250 },
  { side: 'kredit', account: '1930', amount: 1250, settlement: true },
]
const booked = (lines: Array<[string, number, number]>) => lines.map(([account, debit, credit]) => ({ account, debit, credit }))

beforeEach(() => {
  preview.mockReset()
  preview.mockResolvedValue({ ok: true, lines: suggestedLines })
})

describe('bookedAsSuggested', () => {
  it('is true for the suggestion\'s own lines, whatever bank account took the money', async () => {
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: booked([['5410', 1000, 0], ['2641', 250, 0], ['1930', 0, 1250]]), settlementLedgers: ['1930'] })).toBe(true)
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: booked([['5410', 1000, 0], ['2641', 250, 0], ['1940', 0, 1250]]), settlementLedgers: ['1940'] })).toBe(true)
    // Previewed as the screen filled it: the suggestion's categorize body for this row.
    expect(preview.mock.calls[0][1]).toMatchObject({ transaction_id: 'tx-1', booking: { proposal_id: 'assistant:tx-1' } })
  })

  it('is false when the moms was taken out, the split changed or a line added', async () => {
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: booked([['5410', 1250, 0], ['1930', 0, 1250]]), settlementLedgers: ['1930'] })).toBe(false)
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: booked([['5410', 900, 0], ['2641', 250, 0], ['6110', 100, 0], ['1930', 0, 1250]]), settlementLedgers: ['1930'] })).toBe(false)
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: booked([['5410', 1000.01, 0], ['2641', 249.99, 0], ['1930', 0, 1250]]), settlementLedgers: ['1930'] })).toBe(false)
  })

  it('is null when the suggestion\'s lines could not be previewed, so the log keeps its own rule', async () => {
    preview.mockResolvedValueOnce({ ok: false, code: 'TX_CATEGORIZE_TX_NOT_FOUND' })
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: [], settlementLedgers: ['1930'] })).toBeNull()
    preview.mockRejectedValueOnce(new Error('db down'))
    expect(await bookedAsSuggested(ctx, { transaction: tx, proposal, booked: [], settlementLedgers: ['1930'] })).toBeNull()
  })
})
