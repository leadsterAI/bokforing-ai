import { describe, expect, it } from 'vitest'
import { quickRegisterFacts, rateOf } from '../quick-register'

const READING = {
  documentKind: 'supplier_invoice' as const,
  supplier: { name: 'Provleverantören i Tibro AB', orgNumber: null, vatNumber: null, address: null, bankgiro: '123-4566', plusgiro: null },
  invoice: { invoiceNumber: '7795', invoiceDate: '2026-12-22', dueDate: '2027-01-21', paymentReference: '779500', currency: 'SEK' },
  totals: { subtotal: null, vatAmount: 200, total: 1000 },
  lineItems: [],
}

describe('quickRegisterFacts: a supplier invoice read whole, for one yes', () => {
  it('gives the seller, the sums, the number, the days and the one rate', () => {
    expect(quickRegisterFacts(READING)).toEqual({
      sellerName: 'Provleverantören i Tibro AB',
      orgNumber: null,
      bankgiro: '123-4566',
      plusgiro: null,
      invoiceNumber: '7795',
      invoiceDate: '2026-12-22',
      dueDate: '2027-01-21',
      paymentReference: '779500',
      total: 1000,
      vat: 200,
      net: 800,
      vatRate: 0.25,
    })
  })

  it('leaves to the form what the invoice did not state, or states in a way one row cannot carry', () => {
    expect(quickRegisterFacts({ ...READING, invoice: { ...READING.invoice, dueDate: null } })).toBeNull()
    expect(quickRegisterFacts({ ...READING, invoice: { ...READING.invoice, invoiceNumber: null } })).toBeNull()
    expect(quickRegisterFacts({ ...READING, invoice: { ...READING.invoice, currency: 'EUR' } })).toBeNull()
    expect(quickRegisterFacts({ ...READING, totals: { ...READING.totals, vatAmount: 0 } })).toBeNull()
    // 150 of 850 is no Swedish rate: two rates, or a sum misread.
    expect(quickRegisterFacts({ ...READING, totals: { ...READING.totals, vatAmount: 150 } })).toBeNull()
    expect(quickRegisterFacts({ ...READING, documentKind: 'receipt' })).toBeNull()
    expect(
      quickRegisterFacts({
        ...READING,
        lineItems: [
          { description: 'a', vatRate: 25 },
          { description: 'b', vatRate: 12 },
        ] as never,
      }),
    ).toBeNull()
  })

  it('tells the rate from the net and the moms, to the öre', () => {
    expect(rateOf(800, 200)).toBe(0.25)
    expect(rateOf(1000, 120)).toBe(0.12)
    expect(rateOf(100, 6)).toBe(0.06)
    expect(rateOf(79.46, 9.54)).toBe(0.12)
    expect(rateOf(800, 0)).toBeNull()
  })
})
