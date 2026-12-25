import 'server-only'
import { createLeadsterProvider } from './leadster'
import { createScbRegisterProvider } from './scb'
import { isScbConfigured, scbConfigFromEnv } from '@/lib/parties/scb/config'
import type { RegisterLookup, RegisterProvider, RegisterSearch } from './types'

/**
 * The register the way in reads, or null when none is set up here: then the
 * one-screen way in asks for what a register would have filled.
 *
 * Leadster when LEADSTER_API_KEY is set (every field the way in asks, an
 * enskild firma too), and SCB's Företagsregister when its certificate is
 * (SCB_API_CERT_PFX_BASE64, lib/parties/scb: no räkenskapsår, no enskild
 * firma). bokföring.ai: with both, Leadster is asked first and SCB when
 * Leadster has no company to give (not found, refused, timed out, any
 * error), the name search the same way (Rasmus, 25 Dec). Bolagsverket can be
 * added here beside them later.
 */
export function registerProvider(env: NodeJS.ProcessEnv = process.env): RegisterProvider | null {
  const key = env.LEADSTER_API_KEY?.trim()
  const leadster = key ? createLeadsterProvider({ apiKey: key }) : null
  const scb = isScbConfigured(env) ? createScbRegisterProvider({ config: scbConfigFromEnv(env) }) : null
  if (leadster && scb) return chainRegisterProviders(leadster, scb)
  return leadster ?? scb
}

type Unavailable = Extract<RegisterLookup, { status: 'unavailable' }>

/** The no-answer that says most: a limit or a timeout before a plain error. */
function unavailableOf(...answers: Array<RegisterLookup | RegisterSearch>): Unavailable {
  const reasons = answers.flatMap((a) => (a.status === 'unavailable' ? [a.reason] : []))
  const reason = reasons.find((r) => r === 'rate_limited') ?? reasons.find((r) => r === 'timeout') ?? 'error'
  return { status: 'unavailable', reason }
}

/**
 * bokföring.ai: two registers as one. The first is asked; the second only
 * when the first has no company or hits to give. A number or a name is "not
 * known" only when both say so (SCB does not look up a personnummer: there
 * the first's no stands alone); every other mix is the register not
 * answering, never "not known".
 */
export function chainRegisterProviders(first: RegisterProvider, second: RegisterProvider): RegisterProvider {
  return {
    name: `${first.name}+${second.name}`,
    async lookup(orgNumber, opts): Promise<RegisterLookup> {
      const a = await first.lookup(orgNumber, opts)
      if (a.status === 'found' || opts?.signal?.aborted) return a
      const b = await second.lookup(orgNumber, opts)
      if (b.status === 'found') return b
      const secondCannot = b.status === 'unavailable' && b.reason === 'not_supported'
      if (a.status === 'not_found' && (b.status === 'not_found' || secondCannot)) return { status: 'not_found' }
      if (secondCannot && a.status === 'unavailable') return a
      return unavailableOf(a, b)
    },
    async search(query, opts): Promise<RegisterSearch> {
      const a = await first.search(query, opts)
      if (a.status === 'found' || opts?.signal?.aborted) return a
      const b = await second.search(query, opts)
      if (b.status === 'found') return b
      if (a.status === 'not_found' && b.status === 'not_found') {
        return a.soleTradersOnly || b.soleTradersOnly ? { status: 'not_found', soleTradersOnly: true } : { status: 'not_found' }
      }
      return unavailableOf(a, b)
    },
  }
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
