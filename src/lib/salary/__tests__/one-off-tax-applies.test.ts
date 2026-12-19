import { describe, expect, it } from 'vitest'
import { oneOffTaxApplies, type OneOffTaxPathFields } from '../one-off-tax'
import { ONE_OFF_TAX_LINE_TYPES, storedLineItemType } from '../manual-payslip-lines'
import { ONE_OFF_TAX_ITEM_TYPES } from '../one-off-tax'

const tableEmployee: OneOffTaxPathFields = {
  f_skatt_status: 'a_skatt',
  is_sidoinkomst: false,
  jamkning_percentage: null,
  jamkning_valid_from: null,
  jamkning_valid_to: null,
  tax_table_number: 33,
}

describe('oneOffTaxApplies', () => {
  it('is true on the tax-table path', () => {
    expect(oneOffTaxApplies(tableEmployee, '2026-12-25')).toBe(true)
  })

  it('is false where the whole payslip follows another rule', () => {
    expect(oneOffTaxApplies({ ...tableEmployee, f_skatt_status: 'f_skatt' }, '2026-12-25')).toBe(false)
    expect(oneOffTaxApplies({ ...tableEmployee, f_skatt_status: 'not_verified' }, '2026-12-25')).toBe(false)
    expect(oneOffTaxApplies({ ...tableEmployee, is_sidoinkomst: true }, '2026-12-25')).toBe(false)
    expect(oneOffTaxApplies({ ...tableEmployee, tax_table_number: null }, '2026-12-25')).toBe(false)
  })

  it('follows a jämkning only on the days it is valid', () => {
    const jamkning = {
      ...tableEmployee,
      jamkning_percentage: 25,
      jamkning_valid_from: '2026-01-01',
      jamkning_valid_to: '2026-12-31',
    }
    expect(oneOffTaxApplies(jamkning, '2026-12-25')).toBe(false)
    expect(oneOffTaxApplies(jamkning, '2027-01-25')).toBe(true)
  })

  it('keeps FA-skatt on the table, as the engine does', () => {
    expect(oneOffTaxApplies({ ...tableEmployee, f_skatt_status: 'fa_skatt' }, '2026-12-25')).toBe(true)
  })
})

describe('ONE_OFF_TAX_LINE_TYPES', () => {
  it('offers engångsskatt only on types the line validator accepts', () => {
    for (const type of ONE_OFF_TAX_LINE_TYPES) {
      expect(ONE_OFF_TAX_ITEM_TYPES).toContain(storedLineItemType(type))
    }
  })
})
