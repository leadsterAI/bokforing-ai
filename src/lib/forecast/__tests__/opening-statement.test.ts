import { beforeEach, describe, expect, it, vi } from 'vitest'

// loadOpening for an account that stands by a bank file statement: the
// statement's balance rolled forward by what the books moved after it, with
// what the statement already holds left out, and a failed read made known.
const reads = vi.hoisted(() => ({
  latestRowBalance: vi.fn(),
  fetchEntriesWithAccountLines: vi.fn(),
  getMeasure: vi.fn(),
}))
vi.mock('@/lib/reconciliation/bank-balance-check', () => ({ latestRowBalance: reads.latestRowBalance }))
vi.mock('@/lib/bookkeeping/entry-lines', () => ({ fetchEntriesWithAccountLines: reads.fetchEntriesWithAccountLines }))
vi.mock('@/lib/measures', () => ({ getMeasure: reads.getMeasure }))

import { loadOpening } from '../adapters/opening'

const TODAY = '2027-01-10'
const STATEMENT_DAY = '2026-12-14'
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

interface Entry {
  id: string
  entry_date: string
  source_type: string
  status?: string
  reverses_id?: string | null
  correction_of_id?: string | null
  amount: number
}

function entry(e: Entry) {
  return {
    status: 'posted',
    reverses_id: null,
    correction_of_id: null,
    voucher_series: 'A',
    voucher_number: 1,
    description: '',
    source_id: null,
    ...e,
    lines: [{ id: `${e.id}-l`, account_number: '1930', debit_amount: e.amount > 0 ? e.amount : 0, credit_amount: e.amount < 0 ? -e.amount : 0 }],
  }
}

/**
 * The cash account register, the bank rows that booked verifikat point at
 * (with their dates) and the verifikat outside the window that stornos and
 * corrections name.
 */
function supabase(options: { rows?: unknown[]; linked?: Array<{ journal_entry_id: string; date: string }>; originals?: Array<{ id: string; entry_date: string; source_type: string }> } = {}) {
  return {
    from(table: string) {
      const filter: { ids?: string[]; lte?: string } = {}
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: (_c: string, ids: string[]) => {
          filter.ids = ids
          return chain
        },
        lte: (_c: string, v: string) => {
          filter.lte = v
          return chain
        },
        then(resolve: (v: unknown) => unknown) {
          const data =
            table === 'cash_accounts'
              ? (options.rows ?? [ACCOUNT])
              : table === 'transactions'
                ? (options.linked ?? []).filter((t) => filter.ids!.includes(t.journal_entry_id) && t.date <= filter.lte!)
                : (options.originals ?? []).filter((o) => filter.ids!.includes(o.id))
          return Promise.resolve({ data, error: null }).then(resolve)
        },
      }
      return chain
    },
  } as never
}

describe('loadOpening for a bank file statement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reads.getMeasure.mockResolvedValue({ ok: true, data: { value: -2670, as_of: TODAY } })
    reads.latestRowBalance.mockResolvedValue({ balance: 152434, date: STATEMENT_DAY })
  })

  it('rolls the statement forward by what the books moved after its last day', async () => {
    reads.fetchEntriesWithAccountLines.mockResolvedValue([
      entry({ id: 'paid', entry_date: '2026-12-18', source_type: 'supplier_invoice_paid', amount: -50000 }),
      entry({ id: 'card', entry_date: '2026-12-20', source_type: 'inbox_item', amount: -1250 }),
    ])
    const r = await loadOpening(supabase(), 'company-1', TODAY)
    expect(reads.fetchEntriesWithAccountLines).toHaveBeenCalledWith(expect.anything(), 'company-1', {
      start: '2026-12-15',
      end: TODAY,
      accounts: ['1930'],
      statuses: ['posted', 'reversed'],
      allLines: false,
    })
    expect(r.opening).toMatchObject({ amount: 101184, source: 'bank', booked_since: -51250 })
    expect(r.incomplete).toBe(false)
    expect(r.rolledForward.has(ACCOUNT.id)).toBe(true)
    // Its time is the end of the statement's day: a payment the bank made after it is not in it.
    expect(r.balanceTimes.get(ACCOUNT.id)).toBe('2026-12-14T22:59:59Z')
  })

  it('leaves out a new year\'s opening balance, also one redone after a storno', async () => {
    reads.fetchEntriesWithAccountLines.mockResolvedValue([
      entry({ id: 'ib-a', entry_date: '2027-01-01', source_type: 'opening_balance', status: 'reversed', amount: 100000 }),
      entry({ id: 'storno-a', entry_date: '2027-01-01', source_type: 'storno', reverses_id: 'ib-a', amount: -100000 }),
      entry({ id: 'ib-b', entry_date: '2027-01-01', source_type: 'opening_balance', amount: 150000 }),
      entry({ id: 'paid', entry_date: '2027-01-05', source_type: 'supplier_invoice_paid', amount: -50000 }),
    ])
    const r = await loadOpening(supabase(), 'company-1', TODAY)
    expect(r.opening).toMatchObject({ amount: 102434, booked_since: -50000 })
  })

  it('leaves out a statement row booked late, and a storno or correction of what the statement holds', async () => {
    reads.fetchEntriesWithAccountLines.mockResolvedValue([
      entry({ id: 'late-row', entry_date: '2026-12-20', source_type: 'bank_transaction', amount: -999 }),
      entry({ id: 'undo-old', entry_date: '2026-12-21', source_type: 'storno', reverses_id: 'old', amount: 300 }),
      entry({ id: 'fix-old', entry_date: '2026-12-21', source_type: 'correction', correction_of_id: 'old', amount: -300 }),
      entry({ id: 'undo-late', entry_date: '2026-12-22', source_type: 'storno', reverses_id: 'late-row', amount: 999 }),
      entry({ id: 'new', entry_date: '2026-12-23', source_type: 'manual', amount: -400 }),
    ])
    const r = await loadOpening(
      supabase({
        linked: [{ journal_entry_id: 'late-row', date: '2026-12-10' }],
        originals: [{ id: 'old', entry_date: '2026-12-05', source_type: 'manual' }],
      }),
      'company-1',
      TODAY,
    )
    expect(r.opening).toMatchObject({ amount: 152034, booked_since: -400 })
  })

  it('reads no movement when the statement ends today', async () => {
    reads.latestRowBalance.mockResolvedValue({ balance: 152434, date: TODAY })
    const r = await loadOpening(supabase(), 'company-1', TODAY)
    expect(reads.fetchEntriesWithAccountLines).not.toHaveBeenCalled()
    expect(r.opening).toMatchObject({ amount: 152434, source: 'bank' })
    expect(r.opening.booked_since).toBeUndefined()
  })

  it('does not start from a statement more than a year old', async () => {
    reads.latestRowBalance.mockResolvedValue({ balance: 152434, date: '2025-12-01' })
    const r = await loadOpening(supabase(), 'company-1', TODAY)
    expect(reads.fetchEntriesWithAccountLines).not.toHaveBeenCalled()
    expect(r.opening.source).toBe('booked')
    expect(r.incomplete).toBe(false)
  })

  it('says the opening is not whole when the statement or the books since cannot be read', async () => {
    reads.latestRowBalance.mockRejectedValueOnce(new Error('timeout'))
    const failedStatement = await loadOpening(supabase(), 'company-1', TODAY)
    expect(failedStatement.incomplete).toBe(true)
    expect(failedStatement.opening.source).toBe('booked')
    expect(failedStatement.caveats.map((c) => c.code)).toContain('BANK_STATEMENT_UNAVAILABLE')

    reads.fetchEntriesWithAccountLines.mockResolvedValue(null)
    const failedBooks = await loadOpening(supabase(), 'company-1', TODAY)
    expect(failedBooks.incomplete).toBe(true)
    expect(failedBooks.opening.source).toBe('booked')
  })

  it('leaves an account a bank reports a balance for alone', async () => {
    const synced = { ...ACCOUNT, balance: 5000, balance_updated_at: '2027-01-10T06:00:00Z' }
    const r = await loadOpening(supabase({ rows: [synced] }), 'company-1', TODAY)
    expect(reads.latestRowBalance).not.toHaveBeenCalled()
    expect(r.opening).toMatchObject({ amount: 5000, source: 'bank' })
    expect(r.rolledForward.size).toBe(0)
    expect(r.balanceTimes.get(ACCOUNT.id)).toBe('2027-01-10T06:00:00Z')
  })
})
