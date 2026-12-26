'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * bokföring.ai: how many invoices the company has, counted up to
 * INVOICE_TOOLS_FROM, read on the server by the invoices layout
 * (app/(dashboard)/invoices/layout.tsx), so Fakturor draws its first picture
 * in its final shape: with none yet, one sentence and Skapa faktura; with a
 * handful, the list alone; the tabs, Status and Mer from that many on. The
 * list's own read decides once it lands.
 */

/** From this many invoices the list has its tabs, Status and Mer; under it the rows say all. */
export const INVOICE_TOOLS_FROM = 15

const InvoicesSeedContext = createContext<number | null>(null)

export function InvoicesSeedProvider({ invoiceCount, children }: { invoiceCount: number | null; children: ReactNode }) {
  return <InvoicesSeedContext.Provider value={invoiceCount}>{children}</InvoicesSeedContext.Provider>
}

/** The company's invoices, counted up to INVOICE_TOOLS_FROM; null: not read (the list decides). */
export function useInvoiceCountSeed(): number | null {
  return useContext(InvoicesSeedContext)
}
