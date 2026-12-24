'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { PayInputListRow } from '@/components/salary/pay-import/types'

/**
 * bokföring.ai: the month's pay inputs as the page's layout (./layout.tsx)
 * read them on the server, so Löneunderlag's first picture is the month's
 * list (or its empty state) and not waiting rows: a salary page is never
 * kept by the browser (lib/kept-page). The page starts from it for the month
 * it was read for and reads again behind it.
 */
export interface PayInputsMonthSeed {
  /** The month's window as GET /api/salary/pay-inputs?from&to took it. */
  from: string
  to: string
  rows: PayInputListRow[]
}

const PayInputsMonthSeedContext = createContext<PayInputsMonthSeed | null>(null)

export function PayInputsMonthSeedProvider({ seed, children }: { seed: PayInputsMonthSeed | null; children: ReactNode }) {
  return <PayInputsMonthSeedContext.Provider value={seed}>{children}</PayInputsMonthSeedContext.Provider>
}

/** The server's rows for exactly this window, or null (the page reads them itself, as before). */
export function usePayInputsMonthSeed(from: string, to: string): PayInputListRow[] | null {
  const seed = useContext(PayInputsMonthSeedContext)
  return seed && seed.from === from && seed.to === to ? seed.rows : null
}
