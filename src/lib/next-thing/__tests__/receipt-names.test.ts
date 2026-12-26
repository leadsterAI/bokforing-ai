import { describe, expect, it } from 'vitest'
import { missingReceiptWho } from '../receipt-names'

/* Hem's receipts step names who each purchase was from, and only purchases. */
describe('missingReceiptWho', () => {
  it('names the seller of a booked bank row, not its verifikat text', () => {
    expect(missingReceiptWho('Fastighets AB Kvarnen: · Lokalhyra december 2026, Fastighets AB Kvarnen', 'bank_transaction')).toBe('Fastighets AB Kvarnen')
    expect(missingReceiptWho('Telia Sverige AB: · Mobilabonnemang december', 'bank_transaction')).toBe('Telia Sverige AB')
    expect(missingReceiptWho('Kortköp ANTHROPIC* CLAUDE TEAM SAN FRANCISCO', 'bank_transaction')).toBe('Anthropic')
    expect(missingReceiptWho('Office Depot Svenska AB', 'bank_transaction')).toBe('Office Depot Svenska AB')
  })

  it('names the supplier of a supplier invoice and of its payment', () => {
    expect(missingReceiptWho('Leverantörsfaktura 7802, Kontorsgrossisten Väst AB (ankomstnr 11)', 'supplier_invoice_registered')).toBe('Kontorsgrossisten Väst AB')
    expect(missingReceiptWho('Utbetalning leverantörsfaktura 7802, Kontorsgrossisten Väst AB (ankomstnr 11)', 'supplier_invoice_paid')).toBe('Kontorsgrossisten Väst AB')
    expect(missingReceiptWho('Leverantörsfaktura, Kontorsgrossisten Väst AB (ankomstnr 12)', 'supplier_invoice_registered')).toBe('Kontorsgrossisten Väst AB')
  })

  it('names nothing that has no receipt to find', () => {
    expect(missingReceiptWho('Utbetald utdelning (beslut 2026-06-15)', 'manual')).toBeNull()
    expect(missingReceiptWho('Beslutad utdelning 2026-06-15', 'manual')).toBeNull()
    expect(missingReceiptWho('Skatteverket: Skattekonto', 'bank_transaction')).toBeNull()
    expect(missingReceiptWho('Lånebetalning amortering 5000,00 ränta 850,00', 'bank_transaction')).toBeNull()
    expect(missingReceiptWho('Serverhall Europa GmbH', 'import')).toBeNull()
    expect(missingReceiptWho('', 'bank_transaction')).toBeNull()
    expect(missingReceiptWho(null, 'bank_transaction')).toBeNull()
  })

  it('names the supplier under kontantmetoden and of a självfaktura', () => {
    expect(missingReceiptWho('Kontantbetalning leverantörsfaktura 7802, Kontorsgrossisten Väst AB (ankomstnr 11)', 'supplier_invoice_cash_payment')).toBe('Kontorsgrossisten Väst AB')
    expect(missingReceiptWho('Självfaktura 12, Skogsägare Nilsson (ankomstnr 4)', 'supplier_invoice_registered')).toBe('Skogsägare Nilsson')
  })

  it('names a purchase only when both the lines and the words say it is one', () => {
    expect(missingReceiptWho('Överföring till sparkonto', 'bank_transaction', 'own_transfer')).toBeNull()
    expect(missingReceiptWho('Nyemission', 'manual', 'no_purchase')).toBeNull()
    // A loan payment's interest books as a cost, so its lines read like a purchase: its words do not.
    expect(missingReceiptWho('Lånebetalning amortering 5000,00 ränta 850,00', 'bank_transaction', 'mail')).toBeNull()
    expect(missingReceiptWho('Clas Ohlson', 'bank_transaction', 'mail')).toBe('Clas Ohlson')
  })

  it('names nobody when no letter is left', () => {
    expect(missingReceiptWho(': · Hyra', 'bank_transaction')).toBeNull()
    expect(missingReceiptWho('123456 · Hyra', 'bank_transaction')).toBeNull()
  })

  it('drops a bare trailing colon', () => {
    expect(missingReceiptWho('Clas Ohlson:', 'bank_transaction')).toBe('Clas Ohlson')
  })
})
