import { describe, expect, it } from 'vitest'
import { findAgiPeriodDeadline } from '../use-agi-filed-outside'
import { markStandsForCorrection, markStandsForPay } from '@/lib/deadlines/agi-period-filed'

const rows = [
  { id: 'f-1', tax_deadline_type: 'f_skatt', tax_period: '2027-01', is_completed: false, completed_at: null },
  { id: 'agi-11', tax_deadline_type: 'arbetsgivardeklaration', tax_period: '2026-11', is_completed: true, completed_at: '2026-12-10T12:00:00.000Z', status_changed_at: '2026-12-10T08:00:00.000Z' },
  { id: 'agi-12', tax_deadline_type: 'arbetsgivardeklaration', tax_period: '2026-12', is_completed: false, completed_at: null },
  { id: 'vat', tax_deadline_type: 'moms_quarterly', tax_period: '2026-Q4', is_completed: false, completed_at: null },
]

describe('findAgiPeriodDeadline', () => {
  it("finds the month's AGI deadline by its period, not another month's or another tax's", () => {
    expect(findAgiPeriodDeadline(rows, '2026-12')).toEqual({ id: 'agi-12', is_completed: false, completed_at: null, status_changed_at: null })
    expect(findAgiPeriodDeadline(rows, '2026-11')).toEqual({
      id: 'agi-11',
      is_completed: true,
      completed_at: '2026-12-10T12:00:00.000Z',
      status_changed_at: '2026-12-10T08:00:00.000Z',
    })
  })

  it('answers null for a month without one and for anything that is not a list', () => {
    expect(findAgiPeriodDeadline(rows, '2027-01')).toBeNull()
    expect(findAgiPeriodDeadline(null, '2026-12')).toBeNull()
    expect(findAgiPeriodDeadline({ data: rows }, '2026-12')).toBeNull()
  })

  it('reads a tick only when it is a real true', () => {
    const ticked = [{ id: 'x', tax_deadline_type: 'arbetsgivardeklaration', tax_period: '2026-12', is_completed: 'true', completed_at: 5 }]
    expect(findAgiPeriodDeadline(ticked, '2026-12')).toEqual({ id: 'x', is_completed: false, completed_at: null, status_changed_at: null })
  })
})

// bokföring.ai: the run page asks again for an AGI whose month was marked before
// the run's pay went out (a correction, or a second run of the month), by the
// payroll checklist's own rule.
describe('markStandsForPay', () => {
  const mark = { completed_at: '2026-12-10T12:00:00.000Z', status_changed_at: '2026-12-10T08:00:00.000Z' }
  it('a mark made after the pay stands for it, one made before does not', () => {
    expect(markStandsForPay(mark, '2026-12-09T15:00:00.000Z')).toBe(true)
    expect(markStandsForPay(mark, '2026-12-11T09:00:00.000Z')).toBe(false)
  })
  it('a filing day given before the pay still stands when the mark itself came after', () => {
    expect(markStandsForPay({ completed_at: '2026-12-01T12:00:00.000Z', status_changed_at: '2026-12-12T09:00:00.000Z' }, '2026-12-11T09:00:00.000Z')).toBe(true)
  })
  it("a mark pressed in the morning with that day's date does not stand for pay booked later that morning", () => {
    // Pressed 09:00 Stockholm (08:00Z) with the day's date, stored at midday UTC; the pay booked 11:30 (10:30Z).
    expect(markStandsForPay(mark, '2026-12-10T10:30:00.000Z')).toBe(false)
    expect(markStandsForPay({ completed_at: '2026-12-10T12:00:00+00:00', status_changed_at: '2026-12-10T08:00:00+00:00' }, '2026-12-10T10:30:00+00:00')).toBe(false)
    expect(markStandsForPay(mark, '2026-12-10T07:30:00.000Z')).toBe(true)
  })
  it("a plain tick is made at its completed_at, whatever the row's older status_changed_at says", () => {
    const tick = { completed_at: '2026-12-10T09:42:13.120Z', status_changed_at: '2026-12-01T00:00:00.000Z' }
    expect(markStandsForPay(tick, '2026-12-10T09:00:00.000Z')).toBe(true)
    expect(markStandsForPay(tick, '2026-12-10T10:00:00.000Z')).toBe(false)
  })
  it('pay not paid out yet is in no declaration', () => {
    expect(markStandsForPay(mark, null)).toBe(false)
  })
})

describe('markStandsForCorrection', () => {
  const paid = '2026-12-19T09:18:00.000Z'
  it('a mark made after the correction, dated that day or later, stands for it', () => {
    expect(markStandsForCorrection({ completed_at: '2026-12-19T12:00:00.000Z', status_changed_at: '2026-12-19T15:00:00.000Z' }, paid)).toBe(true)
    expect(markStandsForCorrection({ completed_at: '2026-12-23T12:00:00.000Z', status_changed_at: '2026-12-23T15:56:00.000Z' }, paid)).toBe(true)
  })
  it('the first filing ticked late with its own earlier day does not', () => {
    expect(markStandsForCorrection({ completed_at: '2026-12-18T12:00:00.000Z', status_changed_at: '2026-12-22T08:00:00.000Z' }, paid)).toBe(false)
  })
  it('a mark made before the correction does not, nor any for a correction not paid out', () => {
    expect(markStandsForCorrection({ completed_at: '2026-12-19T09:10:00.000Z', status_changed_at: '2026-12-19T09:10:00.000Z' }, paid)).toBe(false)
    expect(markStandsForCorrection({ completed_at: '2026-12-23T12:00:00.000Z', status_changed_at: '2026-12-23T15:56:00.000Z' }, null)).toBe(false)
  })
})
