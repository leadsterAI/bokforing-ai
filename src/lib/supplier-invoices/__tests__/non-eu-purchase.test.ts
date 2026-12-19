import { describe, it, expect } from 'vitest'
import { asksNonEuPurchaseKind, nonEuPurchaseKindMissing, rememberedNonEuPurchaseKind } from '../non-eu-purchase'

describe('rememberedNonEuPurchaseKind', () => {
  it('is null for a supplier without invoices', () => {
    expect(rememberedNonEuPurchaseKind([])).toBeNull()
  })

  it('reads the latest invoice: reverse charge off is goods, on is services', () => {
    expect(
      rememberedNonEuPurchaseKind([
        { reverse_charge: true, created_at: '2026-11-20T08:00:00+00:00' },
        { reverse_charge: false, created_at: '2026-12-01T08:00:00+00:00' },
      ]),
    ).toBe('goods')
    expect(
      rememberedNonEuPurchaseKind([
        { reverse_charge: false, created_at: '2026-11-20T08:00:00+00:00' },
        { reverse_charge: true, created_at: '2026-12-01T08:00:00+00:00' },
      ]),
    ).toBe('services')
  })

  it('skips rows that carry no flag', () => {
    expect(
      rememberedNonEuPurchaseKind([
        { reverse_charge: false, created_at: '2026-11-20T08:00:00+00:00' },
        { reverse_charge: null, created_at: '2026-12-01T08:00:00+00:00' },
        { created_at: '2026-12-02T08:00:00+00:00' },
      ]),
    ).toBe('goods')
  })
})

describe('asksNonEuPurchaseKind', () => {
  it('asks for a supplier outside the EU of a momsregistrerat company', () => {
    expect(asksNonEuPurchaseKind({ supplierType: 'non_eu_business', vatRegistered: true, selfBilled: false })).toBe(true)
  })

  it('never asks for Swedish or EU suppliers, a company outside moms, or a självfaktura', () => {
    expect(asksNonEuPurchaseKind({ supplierType: 'eu_business', vatRegistered: true, selfBilled: false })).toBe(false)
    expect(asksNonEuPurchaseKind({ supplierType: 'swedish_business', vatRegistered: true, selfBilled: false })).toBe(false)
    expect(asksNonEuPurchaseKind({ supplierType: undefined, vatRegistered: true, selfBilled: false })).toBe(false)
    expect(asksNonEuPurchaseKind({ supplierType: 'non_eu_business', vatRegistered: false, selfBilled: false })).toBe(false)
    expect(asksNonEuPurchaseKind({ supplierType: 'non_eu_business', vatRegistered: true, selfBilled: true })).toBe(false)
  })
})

describe('nonEuPurchaseKindMissing', () => {
  it('is missing only while asked and unanswered', () => {
    expect(nonEuPurchaseKindMissing(true, '')).toBe(true)
    expect(nonEuPurchaseKindMissing(true, 'goods')).toBe(false)
    expect(nonEuPurchaseKindMissing(true, 'services')).toBe(false)
    expect(nonEuPurchaseKindMissing(false, '')).toBe(false)
  })
})
