import { describe, expect, it } from 'vitest'
import { receiptTextFacts } from '../receipt-text-facts'

const RECEIPT = `ESPRESSO HOUSE
Espresso House Sweden AB
Hertig Johans torg, Skövde
Org.nr 556621-1210
--------------------------------
2026-12-25 14:12 Kassa 2
--------------------------------
Cappuccino 49,00
Kanelbulle 40,00
--------------------------------
TOTALT SEK 89,00
Moms 12% 9,54
Netto 79,46
Kort: Mastercard ************7710
Tack för besöket!`

const INVOICE = `Faktura
Kontorsmästarna i Borås AB
Storgatan 1
503 30 Borås
Organisationsnummer: 559012-3456
Fakturadatum 2026-12-18
Förfallodatum 2027-01-17
Fakturanummer F-2026-1250
Kontorsstolar 2 st 6 400,00
Moms 25 % 1 600,00
Att betala 8 000,00 kr`

describe('receiptTextFacts: who, when and how much from a document’s own text', () => {
  it('reads a shop receipt: the seller over its org number, the day, the total, never the moms or the net', () => {
    expect(receiptTextFacts(RECEIPT)).toEqual({
      kind: 'receipt',
      supplierName: 'Espresso House Sweden AB',
      orgNumber: '556621-1210',
      date: '2026-12-25',
      total: 89,
      currency: 'SEK',
    })
  })

  it('reads an invoice: what is to be paid beats a line total, the invoice day beats the due day', () => {
    expect(receiptTextFacts(INVOICE)).toEqual({
      kind: 'supplier_invoice',
      supplierName: 'Kontorsmästarna i Borås AB',
      orgNumber: '559012-3456',
      date: '2026-12-18',
      total: 8000,
      currency: 'SEK',
    })
  })

  it('takes a total written under its label, in another currency', () => {
    const facts = receiptTextFacts('Serverhall Europa GmbH\nInvoice date 04/08/2026\nTotal\n€ 4.00\nVAT 0.00')
    expect(facts.total).toBe(4)
    expect(facts.currency).toBe('EUR')
    expect(facts.date).toBe('2026-08-04')
    expect(facts.supplierName).toBe('Serverhall Europa GmbH')
  })

  it('reads Swedish thousands and decimals', () => {
    expect(receiptTextFacts('Bauhaus\nTOTALT SEK 1 526,00').total).toBe(1526)
    expect(receiptTextFacts('Bauhaus\nTotalt 1.526,00').total).toBe(1526)
    expect(receiptTextFacts('Bauhaus\nTotal 1526.00').total).toBe(1526)
  })

  it('leaves out what it is not sure of, never guesses', () => {
    const facts = receiptTextFacts('Kvitto\n12 34 56\nMoms 25% 30,00')
    expect(facts.total).toBeNull()
    expect(facts.date).toBeNull()
    expect(facts.orgNumber).toBeNull()
    expect(receiptTextFacts('').supplierName).toBeNull()
    // Not a real day.
    expect(receiptTextFacts('Datum 2026-02-31').date).toBeNull()
  })
})
