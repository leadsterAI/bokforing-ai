import { describe, expect, it } from 'vitest'
import { stockholmDayOf } from '../stockholm-day'

// bokföring.ai: a page's server picture (UTC) and the browser after it must name the same day.
describe('stockholmDayOf', () => {
  it('names the Swedish day of an instant near midnight', () => {
    // 23:30 UTC on the 23rd is 00:30 on the 24th in Stockholm (winter time).
    expect(stockholmDayOf('2026-12-23T23:30:00.000Z')).toBe('2026-12-24')
    // 22:30 UTC on 30 June is 00:30 on 1 July (summer time, UTC+2).
    expect(stockholmDayOf('2026-06-30T22:30:00+00:00')).toBe('2026-07-01')
    expect(stockholmDayOf('2026-12-24T10:00:00Z')).toBe('2026-12-24')
  })

  it('keeps a bare date its own day', () => {
    expect(stockholmDayOf('2026-12-24')).toBe('2026-12-24')
    expect(stockholmDayOf('2028-02-29')).toBe('2028-02-29')
  })

  it('hands back what is no date, for the formatter to say so', () => {
    expect(stockholmDayOf('not a date')).toBe('not a date')
    expect(stockholmDayOf('')).toBe('')
  })
})
