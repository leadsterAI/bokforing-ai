'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * bokföring.ai: the employee's row in the run as the layout (./layout.tsx)
 * read it on the server. With the run the run's layout read, the payslip
 * page's first picture is the payslip, not grey boxes. The page reads both
 * again behind it.
 */
interface PayslipSeed {
  runId: string
  employeeId: string
  runEmployee: unknown
}

const PayslipSeedContext = createContext<PayslipSeed | null>(null)

export function PayslipSeedProvider({ seed, children }: { seed: PayslipSeed | null; children: ReactNode }) {
  return <PayslipSeedContext.Provider value={seed}>{children}</PayslipSeedContext.Provider>
}

/** The server's read of this payslip's run row (GET /api/salary/runs/[id]/employees/[employeeId]'s data), or null. */
export function usePayslipSeed(runId: string, employeeId: string): unknown | null {
  const seed = useContext(PayslipSeedContext)
  return seed && seed.runId === runId && seed.employeeId === employeeId ? seed.runEmployee : null
}
