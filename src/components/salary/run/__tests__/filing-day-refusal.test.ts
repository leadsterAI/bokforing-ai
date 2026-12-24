import { describe, expect, it } from 'vitest'
import { filingDayRefusal } from '../AgiFiledOutside'

describe('filingDayRefusal (bokföring.ai: a correction is filed once it is paid out)', () => {
  it('refuses a day after today', () => {
    expect(filingDayRefusal('2026-12-25', '2026-12-24')).toBe('future')
  })

  it("refuses a day before a correction's payout, which would be saved and not count", () => {
    expect(filingDayRefusal('2026-12-18', '2026-12-24', '2026-12-19')).toBe('before_paid')
    expect(filingDayRefusal('2026-12-19', '2026-12-24', '2026-12-19')).toBeNull()
  })

  it('takes any day up to today for a run without an earliest day', () => {
    expect(filingDayRefusal('2026-01-02', '2026-12-24')).toBeNull()
    expect(filingDayRefusal('2026-12-24', '2026-12-24')).toBeNull()
  })
})
