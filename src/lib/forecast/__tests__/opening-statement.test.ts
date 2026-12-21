import { beforeEach, describe, expect, it, vi } from 'vitest'

// loadOpening for an account that stands by a bank file statement: the
// statement's balance rolled forward by the books, a new year's opening
// balance verifikat left out of that, and a failed read made known.
const reads = vi.hoisted(() => ({
  latestRowBalance: vi.fn(),
  sumAccountBalance: vi.fn(),
  fetchEntryLines: vi.fn(),
  getMeasure: vi.fn(),
}))
vi.mock('@/lib/reconciliation/bank-balance-check', () => ({ latestRowBalance: reads.latestRowBalance }))
vi.mock('@/lib/bookkeeping/ledger-balance', () => ({
  LEDGER_BALANCE_STATUSES: ['posted', 'reversed'],
  sumAccountBalance: reads.sumAccountBalance,
}))
vi.mock('@/lib/bookkeeping/entry-lines', () => ({ fetchEntryLines: reads.fetchEntryLines }))
vi.mock('@/lib/measures', () => ({ getMeasure: reads.getMeasure }))

import { loadOpening } from '../adapters/opening'

const TODAY = '2027-01-10'
const ACCOUNT = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Företagskonto',
  ledger_account: '1930',
  currency: 'SEK',
  balance: null,
  balance_updated_at: null,
  enabled: true,
  kind: 'bank',
  is_primary: true,
}

function supabase(rows: unknown[] = [ACCOUNT]) {
  return {
    from: () => ({ select: () => ({ eq: () => Promise.resolve({ data: rows, error: null }) }) }),
  } as never
}

describe('loadOpening for a bank file statement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reads.getMeasure.mockResolvedValue({ ok: true, data: { value: -2670, as_of: TODAY } })
  })

  it('rolls the statement forward by what the books moved after its last day, without the new year\'s opening balance', async () => {
    reads.latestRowBalance.mockResolvedValue({ balance: 152434, date: '2026-12-14' })
    // After 14 Dec: −50 000 paid by hand, and 2027's opening balance verifikat (+120 000 on 1930).
    reads.sumAccountBalance.mockResolvedValue(70000)
    reads.fetchEntryLines.mockResolvedValue([{ debit_amount: '120000.00', credit_amount: null }])
    const r = await loadOpening(supabase(), 'company-1', TODAY)
    expect(reads.sumAccountBalance).toHaveBeenCalledWith(expect.anything(), 'company-1', '1930', { fromDate: '2026-12-15', cutoffDate: TODAY })
    expect(r.opening).toMatchObject({ amount: 102434, source: 'bank', booked_since: -50000 })
    expect(r.incomplete).toBe(false)
    expect(r.balanceTimes.size).toBe(0)
  })

  it('reads no movement when the statement ends today', async () => {
    reads.latestRowBalance.mockResolvedValue({ balance: 152434, date: TODAY })
    const r = await loadOpening(supabase(), 'company-1', TODAY)
    expect(reads.sumAccountBalance).not.toHaveBeenCalled()
    expect(r.opening).toMatchObject({ amount: 152434, source: 'bank' })
    expect(r.opening.booked_since).toBeUndefined()
  })

  it('says the opening is not whole when the statement or the books since cannot be read', async () => {
    reads.latestRowBalance.mockRejectedValue(new Error('timeout'))
    const failedStatement = await loadOpening(supabase(), 'company-1', TODAY)
    expect(failedStatement.incomplete).toBe(true)
    expect(failedStatement.opening.source).toBe('booked')
    expect(failedStatement.caveats.map((c) => c.code)).toContain('BANK_STATEMENT_UNAVAILABLE')

    reads.latestRowBalance.mockResolvedValue({ balance: 152434, date: '2026-12-14' })
    reads.sumAccountBalance.mockResolvedValue(null)
    const failedBooks = await loadOpening(supabase(), 'company-1', TODAY)
    expect(failedBooks.incomplete).toBe(true)
    expect(failedBooks.opening.source).toBe('booked')
  })

  it('leaves an account a bank reports a balance for alone', async () => {
    const synced = { ...ACCOUNT, balance: 5000, balance_updated_at: '2027-01-10T06:00:00Z' }
    const r = await loadOpening(supabase([synced]), 'company-1', TODAY)
    expect(reads.latestRowBalance).not.toHaveBeenCalled()
    expect(r.opening).toMatchObject({ amount: 5000, source: 'bank' })
    expect(r.balanceTimes.get(ACCOUNT.id)).toBe('2027-01-10T06:00:00Z')
  })
})
