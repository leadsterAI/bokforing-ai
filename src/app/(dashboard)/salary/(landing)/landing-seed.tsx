'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { LandingSalaryRun } from '@/lib/salary/landing-runs'
import type { PayrollCycle } from '@/lib/salary/payroll-cycle'

/**
 * bokföring.ai: what the Löner landing's layout (./layout.tsx) read on the
 * server for the page's first picture. A salary page is never kept by the
 * browser (lib/kept-page), so before this every visit and every reload drew
 * an empty panel, then the run list, then the month's checklist above it,
 * which pushed the list 365 px down. The page and its checklist start from
 * this and read again behind it.
 */
export interface SalaryLandingSeed {
  /** When it was read (ms): the run months the start button offers are counted from it, on the server and in the browser alike. */
  readAt: number
  /** GET /api/salary/runs's data; null = the read failed, so the page reads it itself. */
  runs: LandingSalaryRun[] | null
  /** GET /api/salary/runs's extra_runs. */
  extraRuns: boolean
  /** GET /api/salary/cycle's data; null = the read failed, so the checklist reads it itself. */
  cycle: PayrollCycle | null
}

const SalaryLandingSeedContext = createContext<SalaryLandingSeed | null>(null)

export function SalaryLandingSeedProvider({ seed, children }: { seed: SalaryLandingSeed | null; children: ReactNode }) {
  return <SalaryLandingSeedContext.Provider value={seed}>{children}</SalaryLandingSeedContext.Provider>
}

/** The landing's server read, or null where there is none (the page reads everything itself, as before). */
export function useSalaryLandingSeed(): SalaryLandingSeed | null {
  return useContext(SalaryLandingSeedContext)
}
