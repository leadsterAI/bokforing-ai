import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createServiceClient: () => ({}) }))

const { summarizeAiWork, namedLatest, doingOf } = await import('../ai-now')

describe('summarizeAiWork', () => {
  it('is nothing when the AI has made no proposal', () => {
    expect(summarizeAiWork([])).toEqual({ prepared: 0, approved: 0, rejected: 0, byRule: 0, newestAt: null, day: null })
  })

  it("counts the AI's newest day in Stockholm, and what the person did with them", () => {
    const rows = [
      { status: 'pending', created_at: '2026-12-25T16:40:00Z' },
      { status: 'committed', created_at: '2026-12-25T09:00:00Z' },
      { status: 'rejected', created_at: '2026-12-24T23:30:00Z' }, // 00:30 on the 25th in Stockholm
      { status: 'committed', created_at: '2026-12-24T18:00:00Z' },
    ]
    expect(summarizeAiWork(rows)).toEqual({ prepared: 3, approved: 1, rejected: 1, byRule: 0, newestAt: '2026-12-25T16:40:00Z', day: '2026-12-25' })
  })

  it('counts what a rule booked by itself apart: nobody approved it', () => {
    const rows = [
      { status: 'committed', created_at: '2026-12-25T16:40:00Z', grant: { id: 'g1' } },
      { status: 'committed', created_at: '2026-12-25T16:00:00Z', grant: null },
    ]
    expect(summarizeAiWork(rows)).toMatchObject({ prepared: 2, approved: 1, byRule: 1 })
  })
})

describe('namedLatest', () => {
  const row = (who: string, created_at: string, amount = 218) => ({
    operation_type: 'categorize_transaction',
    preview_data: { merchant_name: who, amount: -amount, currency: 'SEK' },
    params: {},
    title: `Kategorisera: ${who}`,
    created_at,
  })

  it("names the day's newest proposals by who they concern, each name once, at most three", () => {
    const rows = [
      row('Clas Ohlson', '2026-12-25T16:40:00Z'),
      row('Clas Ohlson', '2026-12-25T16:39:00Z'),
      row('Hetzner', '2026-12-25T15:00:00Z'),
      row('Jula', '2026-12-25T14:00:00Z'),
      row('Bauhaus', '2026-12-25T13:00:00Z'),
      row('Uber', '2026-12-24T10:00:00Z'),
    ]
    expect(namedLatest(rows, '2026-12-25').map((one) => one.who)).toEqual(['Clas Ohlson', 'Hetzner', 'Jula'])
    // Clas Ohlson stands for both of its rows, so only Bauhaus is left unnamed.
    expect(namedLatest(rows, '2026-12-25').map((one) => one.rows)).toEqual([2, 1, 1])
  })

  it('names a categorisation by its title as the approve page shows it, without the raw amount', () => {
    const staged = { operation_type: 'categorize_transaction', preview_data: { amount: -2265, currency: 'SEK' }, params: {}, title: 'Kategorisera: Office Depot Svenska AB -2265 SEK', created_at: '2026-12-25T10:00:00Z' }
    expect(namedLatest([staged], '2026-12-25')).toEqual([{ who: 'Office Depot Svenska AB', paid: 2265, rows: 1 }])
  })

  it('leaves out the proposals of another day, and names nothing without a day', () => {
    expect(namedLatest([row('Uber', '2026-12-24T10:00:00Z')], '2026-12-25')).toEqual([])
    expect(namedLatest([row('Uber', '2026-12-25T10:00:00Z')], null)).toEqual([])
  })
})

describe('doingOf', () => {
  const now = new Date('2026-12-25T21:00:00Z')

  it('says what the newest write that says something is about', () => {
    const writes = [
      { table_name: 'company_settings', created_at: '2026-12-25T20:59:00Z' },
      { table_name: 'journal_entries', created_at: '2026-12-25T20:58:00Z' },
      { table_name: 'skattekonto_transactions', created_at: '2026-12-25T20:55:00Z' },
    ]
    expect(doingOf(writes, null, now)).toBe('booking')
  })

  it('takes a newer proposal over an older write, and says it reads when nothing is newer than ten minutes', () => {
    expect(doingOf([{ table_name: 'journal_entries', created_at: '2026-12-25T20:52:00Z' }], '2026-12-25T20:58:00Z', now)).toBe('preparing')
    expect(doingOf([{ table_name: 'journal_entries', created_at: '2026-12-25T20:40:00Z' }], '2026-12-25T20:30:00Z', now)).toBe('reading')
    expect(doingOf([], null, now)).toBe('reading')
  })

  it('says nothing when the AI writes only what names nothing, such as its settings', () => {
    expect(doingOf([{ table_name: 'company_settings', created_at: '2026-12-25T20:58:00Z' }], null, now)).toBeNull()
  })
})
