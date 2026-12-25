'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { InvoiceForEdit } from '@/components/invoices/InvoiceEditor'
import type { InvoiceDocumentType } from '@/types'

/**
 * bokföring.ai: the draft the edit page's layout (./layout.tsx) read on the
 * server for the page's first picture. An edit page is never kept by the
 * browser (lib/kept-page), so before this every open from an address and
 * every reload drew the editor's waiting shell, then the draft. The page
 * starts from this on a full load only, and reads the draft again behind it.
 */
export interface EditInvoiceSeed {
  id: string
  invoice: InvoiceForEdit
  /** The next number a draft saved without one gets (InvoiceEditor's initialNumberPeek); null for a numbered draft. */
  numberPeek: { documentType: InvoiceDocumentType; answer: unknown } | null
}

const EditInvoiceSeedContext = createContext<EditInvoiceSeed | null>(null)

export function EditInvoiceSeedProvider({ seed, children }: { seed: EditInvoiceSeed | null; children: ReactNode }) {
  return <EditInvoiceSeedContext.Provider value={seed}>{children}</EditInvoiceSeedContext.Provider>
}

/** The layout's read of this draft, or null where there is none (the page reads it itself, as before). */
export function useEditInvoiceSeed(id: string): EditInvoiceSeed | null {
  const seed = useContext(EditInvoiceSeedContext)
  return seed && seed.id === id ? seed : null
}
