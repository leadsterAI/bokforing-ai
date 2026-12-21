import 'server-only'
import { createLeadsterProvider } from './leadster'
import { createScbRegisterProvider } from './scb'
import { isScbConfigured, scbConfigFromEnv } from '@/lib/parties/scb/config'
import type { RegisterProvider } from './types'

/**
 * The register the way in reads, or null when none is set up here: then the
 * one-screen way in asks for what a register would have filled.
 *
 * Leadster when LEADSTER_API_KEY is set (every field the way in asks, an
 * enskild firma too); else SCB's Företagsregister when its certificate is
 * (SCB_API_CERT_PFX_BASE64, lib/parties/scb: no räkenskapsår, no enskild
 * firma). Bolagsverket can be added here beside them later.
 */
export function registerProvider(env: NodeJS.ProcessEnv = process.env): RegisterProvider | null {
  const key = env.LEADSTER_API_KEY?.trim()
  if (key) return createLeadsterProvider({ apiKey: key })
  if (isScbConfigured(env)) return createScbRegisterProvider({ config: scbConfigFromEnv(env) })
  return null
}

/** Whether a register is set up here: the page tells the way in so it searches names and looks numbers up. */
export function registerConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env.LEADSTER_API_KEY?.trim() || isScbConfigured(env)
}

/**
 * A plain per-person limit on register calls, in this process: a signed-up
 * person creates a company or two, never hundreds. Searches come when the
 * typing pauses (the page waits 350 ms), lookups once per number. Two
 * windows: a minute, so one person cannot run the register dry in a burst,
 * and ten minutes for a longer pull.
 */
const MINUTE_MS = 60 * 1000
const WINDOW_MS = 10 * 60 * 1000
const LIMITS = {
  lookup: { minute: 10, window: 30 },
  search: { minute: 40, window: 200 },
  // A customer or supplier form's org number (GET /api/parties/registry), once per number typed.
  party: { minute: 30, window: 300 },
} as const
const calls = new Map<string, number[]>()

export function takeRegisterCall(userId: string, kind: keyof typeof LIMITS, now: number = Date.now()): boolean {
  const key = `${kind}:${userId}`
  const recent = (calls.get(key) ?? []).filter((at) => now - at < WINDOW_MS)
  const lastMinute = recent.filter((at) => now - at < MINUTE_MS).length
  if (recent.length >= LIMITS[kind].window || lastMinute >= LIMITS[kind].minute) {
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
