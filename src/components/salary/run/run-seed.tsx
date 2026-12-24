'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { RunDetail } from './types'
import type { PreviewData } from './RunJournalPreview'
import type { RunReview } from '@/lib/salary/run-review'

/**
 * bokföring.ai: the run, its Kontroll and its verifikat preview as the run's
 * layout (app/(dashboard)/salary/runs/[id]/layout.tsx) read them on the
 * server, so the run page's first picture is the run with its checks and
 * its "Beräkning och N verifikat" (a salary page is never kept by the
 * browser). Each reader starts from its part for the run it was read for and
 * reads it again behind it; a part that was not read is null.
 */
interface RunSeed {
  id: string
  run: unknown
  review: unknown | null
  preview: unknown | null
}

const RunSeedContext = createContext<RunSeed | null>(null)

export function RunSeedProvider({ seed, children }: { seed: RunSeed | null; children: ReactNode }) {
  return <RunSeedContext.Provider value={seed}>{children}</RunSeedContext.Provider>
}

function useSeedFor(id: string): RunSeed | null {
  const seed = useContext(RunSeedContext)
  return seed && seed.id === id ? seed : null
}

/** GET /api/salary/runs/[id]'s data as the server read it, or null: the page reads it itself, as before. */
export function useRunSeed(id: string): RunDetail | null {
  return (useSeedFor(id)?.run as RunDetail | undefined) ?? null
}

/** GET /api/salary/runs/[id]/kontroll's data as the server read it, or null. */
export function useRunReviewSeed(id: string): RunReview | null {
  return (useSeedFor(id)?.review as RunReview | null | undefined) ?? null
}

/** GET /api/salary/runs/[id]/preview's data as the server read it, or null. */
export function useRunPreviewSeed(id: string): PreviewData | null {
  return (useSeedFor(id)?.preview as PreviewData | null | undefined) ?? null
}
