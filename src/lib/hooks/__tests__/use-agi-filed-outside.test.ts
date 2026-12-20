import { describe, expect, it } from 'vitest'
import { findAgiPeriodDeadline } from '../use-agi-filed-outside'

const rows = [
  { id: 'f-1', tax_deadline_type: 'f_skatt', tax_period: '2027-01', is_completed: false, completed_at: null },
  { id: 'agi-11', tax_deadline_type: 'arbetsgivardeklaration', tax_period: '2026-11', is_completed: true, completed_at: '2026-12-10T12:00:00.000Z' },
  { id: 'agi-12', tax_deadline_type: 'arbetsgivardeklaration', tax_period: '2026-12', is_completed: false, completed_at: null },
  { id: 'vat', tax_deadline_type: 'moms_quarterly', tax_period: '2026-Q4', is_completed: false, completed_at: null },
]

describe('findAgiPeriodDeadline', () => {
  it("finds the month's AGI deadline by its period, not another month's or another tax's", () => {
    expect(findAgiPeriodDeadline(rows, '2026-12')).toEqual({ id: 'agi-12', is_completed: false, completed_at: null })
    expect(findAgiPeriodDeadline(rows, '2026-11')).toEqual({
      id: 'agi-11',
      is_completed: true,
      completed_at: '2026-12-10T12:00:00.000Z',
    })
  })

  it('answers null for a month without one and for anything that is not a list', () => {
    expect(findAgiPeriodDeadline(rows, '2027-01')).toBeNull()
    expect(findAgiPeriodDeadline(null, '2026-12')).toBeNull()
    expect(findAgiPeriodDeadline({ data: rows }, '2026-12')).toBeNull()
  })

  it('reads a tick only when it is a real true', () => {
    const ticked = [{ id: 'x', tax_deadline_type: 'arbetsgivardeklaration', tax_period: '2026-12', is_completed: 'true', completed_at: 5 }]
    expect(findAgiPeriodDeadline(ticked, '2026-12')).toEqual({ id: 'x', is_completed: false, completed_at: null })
  })
})
