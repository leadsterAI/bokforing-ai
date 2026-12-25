'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { InvoiceWithRelations } from '@/components/invoices/types'
import type { EarlierCreditNote, PartialCreditUnsupportedReason } from '@/lib/invoices/partial-credit'

/**
 * bokföring.ai: what Kreditera's layout (app/(dashboard)/invoices/[id]/credit/
 * (form)/layout.tsx) read on the server for the page's first picture: the
 * invoice to credit, with its customer and rows, and the credit notes it
 * already has. A credit page is never kept by the browser (lib/kept-page), so
 * before this every reload and every opened address drew the editor's waiting
 * shell first. CreditNoteEditor starts from it on a full load only.
 */
export interface CreditNoteSeed {
  invoiceId: string
  invoice: InvoiceWithRelations
  earlierCreditNotes: EarlierCreditNote[]
  /**
   * What the books say about crediting part of it (partialCreditLedgerRefusal's
   * reason, null = nothing against it); undefined where it was not read (the
   * invoice itself already refuses a part, or the settings were not read).
   * The editor's own read follows it and has the last word.
   */
  ledgerRefusal?: PartialCreditUnsupportedReason | null
  /** The öre the full credit mirrors (creditPreviewIssueOre); undefined where not read. */
  issueOre?: number
}

const CreditNoteSeedContext = createContext<CreditNoteSeed | null>(null)

export function CreditNoteSeedProvider({ seed, children }: { seed: CreditNoteSeed | null; children: ReactNode }) {
  return <CreditNoteSeedContext.Provider value={seed}>{children}</CreditNoteSeedContext.Provider>
}

/** The layout's read of this invoice, or null where there is none (the editor reads it itself, as before). */
export function useCreditNoteSeed(invoiceId: string): CreditNoteSeed | null {
  const seed = useContext(CreditNoteSeedContext)
  return seed && seed.invoiceId === invoiceId ? seed : null
}
