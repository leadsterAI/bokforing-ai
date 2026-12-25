import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/vat/filing-record-store', () => ({ listVatFilings: async () => [] }))

const { vatStandingOf } = await import('../vat-standing')
const { pickNextThing } = await import('../next-thing')

const year2025 = [{ period_start: '2025-01-01', period_end: '2025-12-31' }]

describe('vatStandingOf', () => {
  it('counts every quarter of a past year as unfiled when none is on record (no deadline rows needed)', () => {
    expect(vatStandingOf('quarterly', year2025, new Set(), '2026-12-25', 12)).toEqual({ total: 4, filed: 0, unfiled: 4, oldestUnfiledEnd: '2025-03-31' })
  })

  it('leaves out what is filed and what has not ended', () => {
    const filed = new Set(['quarterly:2026:1', 'quarterly:2026:2'])
    const standing = vatStandingOf('quarterly', [{ period_start: '2026-01-01', period_end: '2026-12-31' }], filed, '2026-12-25', 12)
    expect(standing).toEqual({ total: 4, filed: 2, unfiled: 1, oldestUnfiledEnd: '2026-09-30' })
  })

  it('is nothing for no years', () => {
    expect(vatStandingOf('monthly', [], new Set(), '2026-12-25', 12)).toEqual({ total: 0, filed: 0, unfiled: 0, oldestUnfiledEnd: null })
  })
})

describe('the unfiled VAT as the next thing', () => {
  it('asks the AI to settle the ended periods before the year is closed', () => {
    const next = pickNextThing({
      counts: {},
      incomplete: false,
      openQuestions: 0,
      ai: { connected: true, client: 'claude', skipped: false },
      setup: { open: false, booksIn: true, bankIn: true },
      nextDeadline: null,
      yearToClose: { periodId: 'p', start: '2025-01-01', end: '2025-12-31' },
      canWrite: true,
      today: '2026-12-25',
      vatUnfiled: { count: 4, oldestEnd: '2025-03-31' },
    })
    expect(next).toMatchObject({ kind: 'deadline', who: 'ai', task: 'vat', count: 4, date: '2025-03-31' })
  })
})
