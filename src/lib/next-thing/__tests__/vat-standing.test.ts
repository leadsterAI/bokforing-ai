import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/vat/filing-record-store', () => ({ listVatFilings: async () => [] }))

const { vatStandingOf } = await import('../vat-standing')
const { pickNextThing } = await import('../next-thing')

const year2025 = [{ period_start: '2025-01-01', period_end: '2025-12-31' }]

describe('vatStandingOf', () => {
  it('counts every quarter of a past year as unfiled when none is on record (no deadline rows needed)', () => {
    expect(vatStandingOf('quarterly', year2025, new Set(), '2026-12-25', 12)).toEqual({
      total: 4,
      filed: 0,
      unfiled: 4,
      oldestUnfiledEnd: '2025-03-31',
      unfiledSpan: { periodType: 'quarterly', start: '2025-01-01', end: '2025-12-31' },
    })
  })

  it('leaves out what is filed and what has not ended', () => {
    const filed = new Set(['quarterly:2026:1', 'quarterly:2026:2'])
    const standing = vatStandingOf('quarterly', [{ period_start: '2026-01-01', period_end: '2026-12-31' }], filed, '2026-12-25', 12)
    expect(standing).toEqual({
      total: 4,
      filed: 2,
      unfiled: 1,
      oldestUnfiledEnd: '2026-09-30',
      unfiledSpan: { periodType: 'quarterly', start: '2026-07-01', end: '2026-09-30' },
    })
  })

  it('is nothing for no years', () => {
    expect(vatStandingOf('monthly', [], new Set(), '2026-12-25', 12)).toEqual({ total: 0, filed: 0, unfiled: 0, oldestUnfiledEnd: null, unfiledSpan: null })
  })

  it('names the unfiled months as one span only when no filed one stands between them', () => {
    const year2026 = [{ period_start: '2026-01-01', period_end: '2026-12-31' }]
    expect(vatStandingOf('monthly', year2026, new Set(), '2026-12-26', 12).unfiledSpan).toEqual({ periodType: 'monthly', start: '2026-01-01', end: '2026-11-30' })
    expect(vatStandingOf('monthly', year2026, new Set(['monthly:2026:1', 'monthly:2026:2']), '2026-12-26', 12).unfiledSpan).toEqual({
      periodType: 'monthly',
      start: '2026-03-01',
      end: '2026-11-30',
    })
    // March filed, January, February and April on not: no one span says them.
    const standing = vatStandingOf('monthly', year2026, new Set(['monthly:2026:3']), '2026-12-26', 12)
    expect(standing.unfiled).toBe(10)
    expect(standing.unfiledSpan).toBeNull()
  })

  it('takes a yearly period as the räkenskapsår itself, a short or long first year too', () => {
    const short = vatStandingOf('yearly', [{ period_start: '2025-03-01', period_end: '2025-08-31' }], new Set(), '2026-12-26', 8)
    expect(short.unfiledSpan).toEqual({ periodType: 'yearly', start: '2025-03-01', end: '2025-08-31' })
    const long = vatStandingOf('yearly', [{ period_start: '2024-07-01', period_end: '2025-12-31' }], new Set(), '2026-12-26', 12)
    expect(long.unfiledSpan).toEqual({ periodType: 'yearly', start: '2024-07-01', end: '2025-12-31' })
    expect(long.oldestUnfiledEnd).toBe('2025-12-31')
  })

  it('runs a span over the turn of the year', () => {
    const years = [
      { period_start: '2025-01-01', period_end: '2025-12-31' },
      { period_start: '2026-01-01', period_end: '2026-12-31' },
    ]
    const filed = new Set(Array.from({ length: 11 }, (_, i) => `monthly:2025:${i + 1}`))
    expect(vatStandingOf('monthly', years, filed, '2026-03-02', 12).unfiledSpan).toEqual({ periodType: 'monthly', start: '2025-12-01', end: '2026-02-28' })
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
