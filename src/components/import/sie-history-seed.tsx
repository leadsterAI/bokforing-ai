'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * bokföring.ai: the SIE import history's first page as GET /api/import/sie
 * answers it, read on the server by the import page's layout
 * (app/(dashboard)/import/layout.tsx) on a full load, so Importhistorik is in
 * the page's first picture. /import is never kept by the browser
 * (lib/kept-page), and every reload drew three waiting rows, then the list.
 * The list starts from it and reads again behind it.
 */
export interface SIEHistorySeed {
  rows: unknown[]
  count: number
}

const SIEHistorySeedContext = createContext<SIEHistorySeed | null>(null)

export function SIEHistorySeedProvider({ seed, children }: { seed: SIEHistorySeed | null; children: ReactNode }) {
  return <SIEHistorySeedContext.Provider value={seed}>{children}</SIEHistorySeedContext.Provider>
}

/** The first page read on the server, or null (the list reads it itself, as before). */
export function useSIEHistorySeed(): SIEHistorySeed | null {
  return useContext(SIEHistorySeedContext)
}
