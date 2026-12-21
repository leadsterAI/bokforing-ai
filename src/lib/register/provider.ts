import 'server-only'
import { createLeadsterProvider } from './leadster'
import type { RegisterProvider } from './types'

/**
 * The register the way in reads, or null when none is set up here: then the
 * one-screen way in asks for what a register would have filled.
 *
 * Leadster when LEADSTER_API_KEY is set. SCB's API-key API (lib/parties/scb)
 * or Bolagsverket can be added here beside it later.
 */
export function registerProvider(env: Record<string, string | undefined> = process.env): RegisterProvider | null {
  const key = env.LEADSTER_API_KEY?.trim()
  if (key) return createLeadsterProvider({ apiKey: key })
  return null
}

/**
 * A plain per-person limit on register calls, in this process: a signed-up
 * person creates a company or two, never hundreds. Searches come per
 * keystroke (debounced), lookups once per number.
 */
const WINDOW_MS = 10 * 60 * 1000
const LIMITS = { lookup: 30, search: 200 } as const
const calls = new Map<string, number[]>()

export function takeRegisterCall(userId: string, kind: keyof typeof LIMITS, now: number = Date.now()): boolean {
  const key = `${kind}:${userId}`
  const recent = (calls.get(key) ?? []).filter((at) => now - at < WINDOW_MS)
  if (recent.length >= LIMITS[kind]) {
    calls.set(key, recent)
    return false
  }
  recent.push(now)
  calls.set(key, recent)
  if (calls.size > 5000) {
    for (const [k, times] of calls) if (times.every((at) => now - at >= WINDOW_MS)) calls.delete(k)
  }
  return true
}
