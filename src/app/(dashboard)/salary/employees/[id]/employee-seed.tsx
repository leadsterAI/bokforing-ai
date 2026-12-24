'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { EmployeeMasked } from '@/types'

/**
 * bokföring.ai: the employee as the page's layout (./layout.tsx) read it on
 * the server, so the page's first picture is the employee. A salary page is
 * never kept by the browser (lib/kept-page): before this every visit and
 * every reload drew two grey boxes until the browser's read came. The page
 * starts from it and reads again behind it.
 */
interface EmployeeSeed {
  id: string
  employee: EmployeeMasked
}

const EmployeeSeedContext = createContext<EmployeeSeed | null>(null)

export function EmployeeSeedProvider({ seed, children }: { seed: EmployeeSeed | null; children: ReactNode }) {
  return <EmployeeSeedContext.Provider value={seed}>{children}</EmployeeSeedContext.Provider>
}

/** The server's read of this employee, or null where there is none (the page reads it itself, as before). */
export function useEmployeeSeed(id: string): EmployeeMasked | null {
  const seed = useContext(EmployeeSeedContext)
  return seed && seed.id === id ? seed.employee : null
}
