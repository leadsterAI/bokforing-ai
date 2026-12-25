import { describe, expect, it } from 'vitest'
import sv from '@/messages/sv.json'
import { BOKSLUT_CHECKLIST, type BokslutChecklist, type ChecklistState } from '../checklist'
import { OWNER_STEPS, OWNER_STEP_ITEMS, OWNER_STEP_NAMES_SV, ownerSteps } from '../owner-steps'

/*
 * bokföring.ai: the year-end as the owner sees it, one step at a time, and as
 * their AI is told it (get_task kind "next"): the same steps from the same
 * checklist.
 */
function checklist(states: Record<string, ChecklistState> = {}): BokslutChecklist {
  const items = BOKSLUT_CHECKLIST.map((def) => {
    const state = states[def.key] ?? 'done'
    // The system's own judgement for an auto item; a person's tick for the rest.
    return { ...def, auto_state: def.auto ? state : null, stored_state: def.auto ? null : state, effective_state: state, note: null, done_by: null, done_at: null }
  })
  return { period: { id: 'p1', name: 'Räkenskapsår 2025', period_start: '2025-01-01', period_end: '2025-12-31' }, items, summary: { total: items.length, done: 0, not_applicable: 0, open: 0 } }
}

describe('the year-end in owner steps', () => {
  it('puts every checklist item in exactly one step', () => {
    const placed = OWNER_STEPS.flatMap((step) => OWNER_STEP_ITEMS[step])
    expect([...placed].sort()).toEqual(BOKSLUT_CHECKLIST.map((def) => def.key).sort())
  })

  it('names the steps as the page does', () => {
    const wizard = (sv as unknown as { year_end_wizard: Record<string, string> }).year_end_wizard
    for (const step of OWNER_STEPS) expect(OWNER_STEP_NAMES_SV[step]).toBe(wizard[`step_${step}`])
  })

  it('does the first step the system finds open, and says what is open in it', () => {
    const { steps, now } = ownerSteps(checklist({ bank_signed: 'open', accruals_posted: 'open' }))
    expect(now).toBe('preflight')
    expect(steps[0]).toMatchObject({ step: 'preflight', name: 'Kolla böckerna' })
    expect(steps[0].system_open.map((o) => o.key)).toEqual(['bank_signed'])
  })

  it('never waits on a tick only a person can make: those are listed, and now moves on', () => {
    const { steps, now } = ownerSteps(checklist({ accruals_posted: 'open', vat_settled: 'open', tax_provision: 'open' }))
    expect(now).toBeNull()
    expect(steps.flatMap((s) => s.to_tick.map((t) => t.key))).toEqual(['vat_settled', 'accruals_posted', 'tax_provision'])
  })

  it('counts a step that does not apply as nothing open', () => {
    const { steps } = ownerSteps(checklist({ inventory_valued: 'not_applicable' }))
    expect(steps.find((s) => s.step === 'accruals')!.to_tick).toEqual([])
  })
})
