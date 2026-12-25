import { describe, expect, it } from 'vitest'
import { booksProgress, type ProgressFacts } from '../progress'

function facts(over: Partial<ProgressFacts> = {}): ProgressFacts {
  return {
    year: { periodId: 'p', start: '2026-01-01', end: '2026-12-31', closed: false },
    booked: 0,
    toBook: 0,
    receiptsMissing: 0,
    vat: null,
    toMatch: 0,
    annualReport: null,
    today: '2026-12-25',
    ...over,
  }
}

describe('booksProgress', () => {
  it('counts the booked share from the books and makes it the step in progress', () => {
    const progress = booksProgress(facts({ booked: 2841, toBook: 11 }))
    expect(progress.current).toBe('booked')
    expect(progress.steps[0]).toMatchObject({ kind: 'booked', state: 'now', done: 2841, total: 2852, left: 11 })
    expect(progress.steps[0].share).toBeCloseTo(2841 / 2852)
  })

  it('names the steps in order, VAT only with VAT and the annual report only for a limited company', () => {
    expect(booksProgress(facts()).steps.map((s) => s.kind)).toEqual(['booked', 'receipts', 'matched', 'year_end'])
    const all = booksProgress(facts({ vat: { filed: 0, total: 0, nextDue: null }, annualReport: { filed: false, due: null } }))
    expect(all.steps.map((s) => s.kind)).toEqual(['booked', 'receipts', 'vat', 'matched', 'year_end', 'annual_report'])
  })

  it('is not done booking a year nothing is booked in, nor with its receipts', () => {
    const progress = booksProgress(facts())
    expect(progress.steps[0]).toMatchObject({ state: 'now', share: 0 })
    expect(progress.steps[1]).toMatchObject({ kind: 'receipts', state: 'later', share: 0 })
  })

  it('is not done with the receipts while rows are still to book', () => {
    const progress = booksProgress(facts({ booked: 2844, toBook: 11, receiptsMissing: 0 }))
    expect(progress.current).toBe('booked')
    expect(progress.steps[1]).toMatchObject({ kind: 'receipts', state: 'later', share: 0 })
  })

  it('moves on to the receipts once all is booked', () => {
    const progress = booksProgress(facts({ booked: 40, receiptsMissing: 3 }))
    expect(progress.steps[0].state).toBe('done')
    expect(progress.current).toBe('receipts')
    expect(progress.steps[1]).toMatchObject({ state: 'now', left: 3 })
  })

  it('keeps the VAT open until the last return of the year is filed', () => {
    const progress = booksProgress(facts({ booked: 40, vat: { filed: 3, total: 4, nextDue: '2027-02-12' } }))
    expect(progress.current).toBe('vat')
    expect(progress.steps[2]).toMatchObject({ kind: 'vat', done: 3, total: 4, date: '2027-02-12', share: 0.75 })
  })

  it('waits for the year to end before the bank check and the year-end', () => {
    const before = booksProgress(facts({ booked: 40 }))
    expect(before.current).toBe('matched')
    const after = booksProgress(facts({ booked: 40, today: '2027-01-10', matchAdopted: true }))
    expect(after.steps.find((s) => s.kind === 'matched')?.state).toBe('done')
    expect(after.current).toBe('year_end')
  })

  it('has not checked against the bank a year nobody signed off, nor one with rows still to book', () => {
    const never = booksProgress(facts({ booked: 40, today: '2027-01-10', matchAdopted: false }))
    expect(never.current).toBe('matched')
    const rowsLeft = booksProgress(facts({ booked: 40, toBook: 86, today: '2027-01-10', matchAdopted: true }))
    expect(rowsLeft.steps.find((s) => s.kind === 'matched')?.state).not.toBe('done')
  })

  it('is through once the year is closed and the report filed', () => {
    const progress = booksProgress(facts({ year: { periodId: 'p', start: '2025-01-01', end: '2025-12-31', closed: true }, annualReport: { filed: true, due: null } }))
    expect(progress.current).toBeNull()
    expect(progress.steps.every((s) => s.state === 'done' && s.share === 1)).toBe(true)
  })
})
