import { describe, expect, it } from 'vitest'
import { isInsurancePremiumAccount, purchaseRowDefaultVatRate } from '../insurance-premium-accounts'

describe('insurance premium accounts', () => {
  it('knows the pension, business, labour-market and group insurance premiums', () => {
    for (const account of ['7410', '7411', '7412', '7419', '6310', '7570', '7580']) {
      expect(isInsurancePremiumAccount(account)).toBe(true)
    }
    for (const account of ['7420', '7533', '6320', '6570', '5410', '4010', '', null, undefined]) {
      expect(isInsurancePremiumAccount(account)).toBe(false)
    }
  })

  it('starts a premium row at 0 % unless the chart says otherwise', () => {
    expect(purchaseRowDefaultVatRate('7412', null)).toBe(0)
    expect(purchaseRowDefaultVatRate('6310', undefined)).toBe(0)
    // The company's own default on the konto wins, also as PostgREST's string.
    expect(purchaseRowDefaultVatRate('7412', '0.25')).toBe(0.25)
    expect(purchaseRowDefaultVatRate('3740', 0)).toBe(0)
    // Any other konto without a default keeps the row's rate.
    expect(purchaseRowDefaultVatRate('5410', null)).toBeNull()
  })
})
