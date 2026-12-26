import { describe, it, expect } from 'vitest'
import { createQueuedMockSupabase } from '@/tests/helpers'
import { legalAnnualReportDue, readYearToFile } from '../annual-standing'

/*
 * bokföring.ai: after the year-end, the annual report is the next thing. A
 * first year closed here after its last day had passed has no deadline row
 * (the generator never makes past ones): it is named with the legal last day,
 * so "gör nästa" goes on to it instead of stopping after the close.
 */
const YEAR = { id: 'p25', period_start: '2025-01-01', period_end: '2025-12-31', closed_externally: false }

function read(open: string[], anyCount: number, entityType = 'aktiebolag') {
  const { supabase, enqueue } = createQueuedMockSupabase()
  enqueue({ data: YEAR }) // the newest year closed here
  enqueue({ data: open.map((due_date) => ({ due_date })) }) // its open annual report deadline
  enqueue({ data: null, count: anyCount }) // any annual report deadline row of the year
  enqueue({ data: [] }) // nothing handed in to Bolagsverket
  return readYearToFile(supabase as never, { companyId: 'c1', today: '2026-12-26', entityType })
}

describe('readYearToFile', () => {
  it('names a year with no deadline row at all, with the legal last day seven months after its end', async () => {
    expect(await read([], 0)).toEqual({ periodId: 'p25', start: '2025-01-01', end: '2025-12-31', due: '2026-07-31' })
  })

  it('keeps the fallback to an aktiebolag: a förening\'s year may have no row on purpose', async () => {
    expect(await read([], 0, 'ekonomisk_forening')).toBeNull()
  })

  it('keeps a year off whose deadline row is marked done or not applying', async () => {
    expect(await read([], 1)).toBeNull()
  })

  it('takes the open deadline row\'s own day', async () => {
    expect((await read(['2026-08-03'], 1))?.due).toBe('2026-08-03')
  })

  it('counts seven months to that month\'s end', () => {
    expect(legalAnnualReportDue('2025-12-31')).toBe('2026-07-31')
    expect(legalAnnualReportDue('2025-06-30')).toBe('2026-01-31')
    expect(legalAnnualReportDue('2025-08-31')).toBe('2026-03-31')
  })
})
