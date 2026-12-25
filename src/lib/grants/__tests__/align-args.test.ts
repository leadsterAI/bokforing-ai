import { describe, expect, it } from 'vitest'
import { alignToGrant, grantForRow, type ActiveCategorizeGrant } from '../align-args'

/* bokföring.ai: a yes to "Ska Uber bokföras av sig själv?" must take the next Uber row. */
const UBER: ActiveCategorizeGrant = { counterparty_key: 'uber', category: 'expense_travel', account_number: '5810', vat_treatment: 'reduced_6' }

describe('the booking arguments follow the rule the person said yes to', () => {
  it('takes the rule\'s category over the fallback, for the same account and VAT', () => {
    expect(alignToGrant({ category: 'expense_other', account_override: '5810', vat_treatment: 'reduced_6', proposal_id: 'p' }, UBER)).toEqual({
      category: 'expense_travel', account_override: '5810', vat_treatment: 'reduced_6', proposal_id: 'p',
    })
  })

  it('keeps a category of the proposal\'s own, another account or another VAT', () => {
    const own = { category: 'expense_representation', account_override: '5810', vat_treatment: 'reduced_6' }
    expect(alignToGrant(own, UBER)).toBe(own)
    const account = { category: 'expense_other', account_override: '5800', vat_treatment: 'reduced_6' }
    expect(alignToGrant(account, UBER)).toBe(account)
    const vat = { category: 'expense_other', account_override: '5810', vat_treatment: 'standard_25' }
    expect(alignToGrant(vat, UBER)).toBe(vat)
    expect(alignToGrant(null, UBER)).toBeNull()
  })

  it('reads a reverse charge box as the rule\'s reverse charge', () => {
    const hetzner: ActiveCategorizeGrant = { counterparty_key: 'hetzner', category: 'expense_software', account_number: '5420', vat_treatment: 'reverse_charge' }
    expect(alignToGrant({ category: 'expense_other', account_override: '5420', vat_treatment: 'reverse_charge_eu_services' }, hetzner)?.category).toBe('expense_software')
  })

  it('finds the rule for a bank row by the key the claim uses', () => {
    const grants = new Map([['uber', UBER]])
    expect(grantForRow(grants, { merchant_name: 'UBER', description: 'Kortköp 250110 UBER *TRIP HELP.UBER.COM' })).toBe(UBER)
    expect(grantForRow(new Map(), { merchant_name: 'UBER' })).toBeUndefined()
  })
})
