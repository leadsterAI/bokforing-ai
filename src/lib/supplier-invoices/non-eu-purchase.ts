/**
 * Goods or services from a supplier outside the EU (the supplier-invoice
 * editor, components/supplier-invoices/NewSupplierInvoiceForm.tsx).
 *
 * A service bought from outside the EU is omvänd skattskyldighet: the buyer
 * books the moms itself (ruta 22 and 30). Goods are not: the seller's invoice
 * carries no moms, and the moms is taken at import from Tullverket's decision
 * (ruta 50 and 60, lib/bookkeeping/import-vat-base.ts). The editor switches
 * reverse charge on for every foreign supplier, so goods from outside the EU
 * were booked as services (4531, ruta 22), and with the switch off a row kept
 * the Swedish 25 % and booked ingående moms the invoice never carried. The
 * editor asks which it is, as it asks an EU supplier (crm#1323), and an
 * answer of goods books the invoice with reverse charge off and every row at
 * 0 %.
 */

export type NonEuPurchaseKind = 'services' | 'goods'

export interface NonEuInvoiceRow {
  reverse_charge?: boolean | null
  created_at?: string | null
}

/**
 * The answer the supplier's latest invoice gave: reverse charge on is
 * services, off is goods. A supplier usually sells one or the other, so the
 * next invoice starts from it; null without an invoice.
 */
export function rememberedNonEuPurchaseKind(invoices: ReadonlyArray<NonEuInvoiceRow>): NonEuPurchaseKind | null {
  let latest: { kind: NonEuPurchaseKind; createdAt: string } | null = null
  for (const invoice of invoices) {
    if (typeof invoice.reverse_charge !== 'boolean') continue
    const createdAt = invoice.created_at ?? ''
    if (!latest || createdAt > latest.createdAt) {
      latest = { kind: invoice.reverse_charge ? 'services' : 'goods', createdAt }
    }
  }
  return latest?.kind ?? null
}

/** Whether the editor asks the question: a supplier outside the EU, for a momsregistrerat company, not a självfaktura. */
export function asksNonEuPurchaseKind(input: {
  supplierType: string | null | undefined
  vatRegistered: boolean
  selfBilled: boolean
}): boolean {
  return input.supplierType === 'non_eu_business' && input.vatRegistered && !input.selfBilled
}

/** True while the question is asked and not answered: registration stops there, as for an EU supplier. */
export function nonEuPurchaseKindMissing(asked: boolean, kind: NonEuPurchaseKind | ''): boolean {
  return asked && !kind
}
