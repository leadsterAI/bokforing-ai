'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { RunDetail } from '@/components/salary/run/types'

/**
 * bokföring.ai: the run as the layout (./layout.tsx) read it on the server,
 * so the run page's first picture is the run. The page starts from it for
 * the run it was read for and reads it again behind it.
 */
interface RunSeed {
  id: string
  run: unknown
}

const RunSeedContext = createContext<RunSeed | null>(null)

export function RunSeedProvider({ seed, children }: { seed: RunSeed | null; children: ReactNode }) {
  return <RunSeedContext.Provider value={seed}>{children}</RunSeedContext.Provider>
}

/** The server's read of this run (GET /api/salary/runs/[id]'s data), or null: the page reads it itself, as before. */
export function useRunSeed(id: string): RunDetail | null {
  const seed = useContext(RunSeedContext)
  return seed && seed.id === id ? (seed.run as RunDetail) : null
}
