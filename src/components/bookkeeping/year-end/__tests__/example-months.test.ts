import { describe, expect, it } from 'vitest'
import { exampleMonths } from '../ManualAccrualsEditor'
import sv from '@/messages/sv.json'

/*
 * bokföring.ai: the rent example on the year-end's "Rätt år" step names the
 * year's own months ("Till exempel januarihyran, betald i december" stood for
 * a year that ends in August).
 */
describe('exampleMonths', () => {
  it('names the month after the year and its last month, in the reader\'s language', () => {
    expect(exampleMonths('2026-08-31', 'sv')).toEqual({ next: 'september', last: 'augusti' })
    expect(exampleMonths('2026-08-31', 'en')).toEqual({ next: 'September', last: 'August' })
    expect(exampleMonths('2025-12-31', 'sv')).toEqual({ next: 'januari', last: 'december' })
  })

  it('reads a calendar year when the end is not known', () => {
    expect(exampleMonths(null, 'sv')).toEqual({ next: 'januari', last: 'december' })
    expect(exampleMonths('not a day', 'sv')).toEqual({ next: 'januari', last: 'december' })
  })

  it('is the words the rent tile says', () => {
    expect((sv as unknown as { accrual_editor: Record<string, string> }).accrual_editor.template_prepaid_rent_hint).toBe('Till exempel hyran för {next}, betald i {last}.')
  })
})
