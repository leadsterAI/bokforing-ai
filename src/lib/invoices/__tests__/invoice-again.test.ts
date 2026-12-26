import { describe, expect, it } from 'vitest'
import { invoiceAgainRows } from '@/lib/invoices/invoice-again'

const row = (over: Record<string, unknown>) => ({
  id: 'inv-1',
  customer_id: 'cust-1',
  document_type: 'invoice',
  status: 'sent',
  is_self_billed: false,
  credited_invoice_id: null,
  total: 8125,
  currency: 'SEK',
  invoice_date: '2026-12-01',
  customer: { name: 'FP Måleri i Skövde AB' },
  ...over,
}) as never

describe('Fakturera igen', () => {
  it('offers each customer once, by their newest invoice, the newest customers first', () => {
    const rows = invoiceAgainRows([
      row({ id: 'a', customer_id: 'c1', invoice_date: '2026-10-01', customer: { name: 'Äldre AB' } }),
      row({ id: 'b', customer_id: 'c2', invoice_date: '2026-12-10', customer: { name: 'Nyast AB' } }),
      row({ id: 'c', customer_id: 'c1', invoice_date: '2026-11-15', customer: { name: 'Äldre AB' }, total: 500 }),
    ])
    expect(rows.map((r) => [r.customerName, r.invoiceId])).toEqual([
      ['Nyast AB', 'b'],
      ['Äldre AB', 'c'],
    ])
    expect(rows[1].total).toBe(500)
  })

  it('stops at three customers', () => {
    const rows = invoiceAgainRows(['1', '2', '3', '4'].map((n) => row({ id: n, customer_id: `c${n}`, invoice_date: `2026-12-0${n}` })))
    expect(rows.map((r) => r.invoiceId)).toEqual(['4', '3', '2'])
  })

  it('never offers what cannot be copied or was never sent', () => {
    const rows = invoiceAgainRows([
      row({ id: 'draft', status: 'draft' }),
      row({ id: 'credited', status: 'credited' }),
      row({ id: 'credit-note', credited_invoice_id: 'x' }),
      row({ id: 'negative', total: -100 }),
      row({ id: 'quote', document_type: 'quote' }),
      row({ id: 'self', is_self_billed: true }),
      row({ id: 'interest', is_late_interest_invoice: true }),
      row({ id: 'outside', vat_treatment_override: 'outside_scope' }),
      row({ id: 'nameless', customer: null }),
      row({ id: 'no-customer', customer_id: null }),
    ])
    expect(rows).toEqual([])
  })
})
