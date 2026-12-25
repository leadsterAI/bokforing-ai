import { describe, expect, it } from 'vitest'
import { getCategoryDisplayName } from '../expense-warnings'

describe('getCategoryDisplayName: every bank row category has a name a person reads', () => {
  it('names the four that showed as their raw key in the bank rows list', () => {
    expect(getCategoryDisplayName('expense_consumables')).toBe('Material')
    expect(getCategoryDisplayName('expense_representation')).toBe('Representation')
    expect(getCategoryDisplayName('expense_vehicle')).toBe('Bil & drivmedel')
    expect(getCategoryDisplayName('expense_telecom')).toBe('Telefon & internet')
  })

  it('an unknown key stays as it is', () => {
    expect(getCategoryDisplayName('something_else')).toBe('something_else')
  })
})
