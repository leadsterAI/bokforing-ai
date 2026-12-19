import { describe, expect, it } from 'vitest'
import {
  DOMESTIC_EXEMPT_NOTICE_SV,
  EU_REVERSE_CHARGE_NOTICE,
  deriveInvoiceVatHeader,
  getVatRules,
} from '../vat-rules'
import { localizeVatNotice } from '../pdf/labels'

describe('momsfri rows on a domestic invoice (ML 17 kap. 24 § p. 13)', () => {
  const registered = { vatRegistered: true }

  it('states the exemption when a row is 0 %', () => {
    expect(deriveInvoiceVatHeader(getVatRules('swedish_business'), [0], registered).reverse_charge_text).toBe(DOMESTIC_EXEMPT_NOTICE_SV)
    expect(deriveInvoiceVatHeader(getVatRules('swedish_business'), [25, 0], registered).reverse_charge_text).toBe(DOMESTIC_EXEMPT_NOTICE_SV)
    expect(deriveInvoiceVatHeader(getVatRules('individual', false, 'SE'), [0], registered).reverse_charge_text).toBe(DOMESTIC_EXEMPT_NOTICE_SV)
  })

  it('says nothing when every row carries moms, or on a text-only document', () => {
    expect(deriveInvoiceVatHeader(getVatRules('swedish_business'), [25, 12], registered).reverse_charge_text).toBeNull()
    expect(deriveInvoiceVatHeader(getVatRules('swedish_business'), [], registered).reverse_charge_text).toBeNull()
  })

  it('leaves the special treatments their own notices', () => {
    const eu = getVatRules('eu_business', true, 'FR')
    expect(deriveInvoiceVatHeader(eu, [0], registered).reverse_charge_text).toBe(EU_REVERSE_CHARGE_NOTICE)
    expect(deriveInvoiceVatHeader(getVatRules('swedish_business'), [0], { vatRegistered: false }).reverse_charge_text).toBeNull()
  })

  it('reads in the document language on the PDF', () => {
    expect(localizeVatNotice(DOMESTIC_EXEMPT_NOTICE_SV, 'sv')).toBe(DOMESTIC_EXEMPT_NOTICE_SV)
    expect(localizeVatNotice(DOMESTIC_EXEMPT_NOTICE_SV, 'en')).toMatch(/^VAT exempt \(0 %\)/)
  })
})
