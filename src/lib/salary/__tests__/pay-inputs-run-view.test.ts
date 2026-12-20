import { describe, expect, it } from 'vitest'
import { runPayInputs } from '../pay-inputs-run-view'

const row = (id: string, input_date: string, carried_to_run_id: string | null = null) => ({
  id,
  input_date,
  created_at: `${input_date}T08:00:00Z`,
  carried_to_run_id,
})

describe('runPayInputs', () => {
  it('leaves out a row of the window that a later run pays', () => {
    const december = [row('a', '2026-12-03'), row('restid', '2026-12-16', 'january-run')]
    expect(runPayInputs(december, [], 'december-run').map((r) => r.id)).toEqual(['a'])
  })

  it('adds the rows carried to the run from an earlier month, in date order', () => {
    const january = [row('b', '2027-01-12')]
    const carried = [row('restid', '2026-12-16', 'january-run')]
    expect(runPayInputs(january, carried, 'january-run').map((r) => r.id)).toEqual(['restid', 'b'])
  })

  it('keeps a row of its own window carried to itself once', () => {
    const own = row('c', '2027-01-05', 'january-run')
    expect(runPayInputs([own], [own], 'january-run').map((r) => r.id)).toEqual(['c'])
  })

  it('never takes a carried row that belongs to another run', () => {
    expect(runPayInputs([], [row('d', '2026-11-30', 'other-run')], 'january-run')).toEqual([])
  })
})
