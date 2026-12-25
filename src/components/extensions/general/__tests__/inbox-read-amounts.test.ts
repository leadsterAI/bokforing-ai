import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderInLocale } from '@/tests/i18n-render'
import { EditableFieldsList } from '../InvoiceInboxWorkspace'

/*
 * bokföring.ai: a read receipt's Totalt and Moms show their öre, as the
 * booking form's amount fields do (production, 25 Dec: "1209,5" and "241,9"
 * under a Byggmax receipt of 1 209,50 kr, moms 241,90).
 */
const reading = (total: number, vat: number) => ({
  supplier: { name: 'Byggmax AB', orgNumber: '5566563531', vatNumber: null, address: null, bankgiro: null, plusgiro: null, iban: null, bic: null },
  invoice: { invoiceNumber: '118204', invoiceDate: '2026-12-22', dueDate: null, paymentReference: null, currency: 'SEK' },
  totals: { subtotal: null, vatAmount: vat, total },
  lineItems: [],
  vatBreakdown: [],
  confidence: 0.9,
  documentKind: 'receipt',
})

const fields = (total: number, vat: number) =>
  renderInLocale(
    createElement(EditableFieldsList, {
      itemId: 'item-1',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: reading(total, vat) as any,
      disabled: false,
      onUpdated: () => {},
    }),
    'sv',
  )

describe('a read receipt\'s amounts', () => {
  it('show their öre with the Swedish mark', () => {
    const html = fields(1209.5, 241.9)
    expect(html).toContain('value="1209,50"')
    expect(html).toContain('value="241,90"')
    expect(html).not.toContain('value="1209,5"')
  })

  it('show whole kronor with two decimals, as the booking form does', () => {
    expect(fields(776, 155.2)).toContain('value="776,00"')
  })
})
