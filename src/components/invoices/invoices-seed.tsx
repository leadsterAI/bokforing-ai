'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * bokföring.ai: whether the company has any invoice at all, read on the server
 * by the invoices layout (app/(dashboard)/invoices/layout.tsx), so Fakturor
 * draws its first picture in its final shape: with no invoice yet, one
 * sentence and Skapa faktura, never five tabs at 0 and the filters over an
 * empty list for a moment. The list's own read decides once it lands.
 */
const InvoicesSeedContext = createContext<boolean | null>(null)

export function InvoicesSeedProvider({ anyInvoice, children }: { anyInvoice: boolean | null; children: ReactNode }) {
  return <InvoicesSeedContext.Provider value={anyInvoice}>{children}</InvoicesSeedContext.Provider>
}

/** true: the company has an invoice; false: none at all; null: not read (the list decides). */
export function useAnyInvoiceSeed(): boolean | null {
  return useContext(InvoicesSeedContext)
}
