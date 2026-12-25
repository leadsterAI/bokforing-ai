'use client'

import { createContext, useContext, useEffect, type ReactNode } from 'react'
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
 *
 * Each part is for the first page drawn after the read only: the layout
 * stays while a person moves between the run and its payslips, so its read
 * grows old there (an approved run would come back as the draft it was,
 * with its buttons). A later visit inside the run reads afresh, as before.
 */
interface RunSeed {
  id: string
  run: unknown
  review: unknown | null
  preview: unknown | null
}

/** The seed with what has been drawn from it (parts are taken by the first page that mounts with them). */
interface SeedHolder {
  seed: RunSeed
  taken: Set<'run' | 'review' | 'preview'>
}

const RunSeedContext = createContext<SeedHolder | null>(null)

export function RunSeedProvider({ seed, children }: { seed: RunSeed | null; children: ReactNode }) {
  // One holder per server read: a new read (a refresh, another run) is a new seed.
  const holder = useHolder(seed)
  return <RunSeedContext.Provider value={holder}>{children}</RunSeedContext.Provider>
}

const holders = new WeakMap<RunSeed, SeedHolder>()

function useHolder(seed: RunSeed | null): SeedHolder | null {
  if (!seed) return null
  let holder = holders.get(seed)
  if (!holder) {
    holder = { seed, taken: new Set() }
    holders.set(seed, holder)
  }
  return holder
}

/**
 * The part for this run while no page has drawn it yet. Read during the
 * first render (the state initialisers); taken once that page has mounted,
 * so React's second run of its effects in development keeps it.
 */
function usePart(id: string, part: 'run' | 'review' | 'preview'): unknown | null {
  const holder = useContext(RunSeedContext)
  const value = holder && holder.seed.id === id && !holder.taken.has(part) ? holder.seed[part] : null
  useEffect(() => {
    if (value !== null && holder) holder.taken.add(part)
  }, [holder, part, value])
  return value
}

/** GET /api/salary/runs/[id]'s data as the server read it, or null: the page reads it itself, as before. */
export function useRunSeed(id: string): RunDetail | null {
  return (usePart(id, 'run') as RunDetail | null) ?? null
}

/** GET /api/salary/runs/[id]/kontroll's data as the server read it, or null. */
export function useRunReviewSeed(id: string): RunReview | null {
  return (usePart(id, 'review') as RunReview | null) ?? null
}

/** GET /api/salary/runs/[id]/preview's data as the server read it, or null. */
export function useRunPreviewSeed(id: string): PreviewData | null {
  return (usePart(id, 'preview') as PreviewData | null) ?? null
}
