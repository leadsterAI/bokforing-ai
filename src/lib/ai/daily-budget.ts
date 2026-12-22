import type { SupabaseClient } from '@supabase/supabase-js'
import { globalSingleton } from '@/lib/global-singleton'
import { createLogger } from '@/lib/logger'
import { roundDecimals } from '@/lib/money'

const log = createLogger('ai-budget')

/**
 * A deployment's ceiling on model spend per UTC day, in US dollars:
 * AI_DAILY_BUDGET_USD for every company together, AI_COMPANY_DAILY_BUDGET_USD
 * for any one company. Unset or 0 is no ceiling, as on a self-hosted install
 * that pays its own bill.
 *
 * Why: sign-up is open and a production key can be shared with other
 * products. A stranger who loops the assistant or the inbox has to stop at
 * the ceiling instead of spending the key's month, and the per-company ceiling
 * keeps one such company from using up the day for everyone else.
 *
 * The day's spend is what ai_usage_events says (meter.ts writes a row for
 * every call): read once, kept in memory and added to as calls return, and
 * read again every five minutes so calls from another process count too. A
 * reading that fails keeps the spend last known; while none ever succeeded,
 * calls go through, since an unreadable meter must not stop the product.
 */

/** US dollars per million tokens. */
interface Price {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}

// First match wins, so a version comes before its family. Anthropic's list
// prices (December 2026); a Bedrock id ("eu.anthropic.claude-sonnet-5")
// matches as the plain one does. Cache writes at the five-minute rate.
const PRICES: ReadonlyArray<readonly [RegExp, Price]> = [
  [/haiku-5/, { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 }],
  [/haiku/, { input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25 }],
  [/sonnet-5/, { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 }],
  [/sonnet/, { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 }],
  [/opus-5-5/, { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 }],
  [/opus/, { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 }],
]

// Any other model (Fable, Mythos, one this list has not met, another
// provider's) counts at the dearest rate, so the ceiling never under-counts.
const DEAREST: Price = { input: 10, output: 50, cacheRead: 1, cacheWrite: 12.5 }

/** The token counts of one recorded call (an ai_usage_events row). */
export interface AiUsageTokens {
  model: string
  input_tokens: number
  output_tokens: number
  cache_read_tokens: number
  cache_write_tokens: number
}

/** What one recorded call cost, in US dollars. */
export function aiUsageCostUsd(row: AiUsageTokens): number {
  const model = row.model.toLowerCase()
  const price = PRICES.find(([name]) => name.test(model))?.[1] ?? DEAREST
  const n = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0)
  return (
    (n(row.input_tokens) * price.input +
      n(row.output_tokens) * price.output +
      n(row.cache_read_tokens) * price.cacheRead +
      n(row.cache_write_tokens) * price.cacheWrite) /
    1_000_000
  )
}

function dollars(name: string): number | null {
  const value = Number(process.env[name]?.trim() || '')
  return Number.isFinite(value) && value > 0 ? value : null
}

/** The ceilings in force: null where none is set. */
export function aiDailyBudgets(): { total: number | null; perCompany: number | null } {
  return { total: dollars('AI_DAILY_BUDGET_USD'), perCompany: dollars('AI_COMPANY_DAILY_BUDGET_USD') }
}

export type AiBudgetScope = 'total' | 'company'

/**
 * Thrown instead of calling the model once today's spend has reached a
 * ceiling. It carries HTTP 429 on purpose: every caller already reads a 429
 * as "the provider cannot take calls right now" (classifyExtractionError), so
 * an inbox reading is stamped provider_unavailable and read again later by
 * the inbox sweep, and the assistants say the AI service is unavailable for
 * now. No caller has a new failure to learn.
 */
export class AiDailyBudgetError extends Error {
  readonly code = 'AI_DAILY_BUDGET_REACHED'
  readonly status = 429
  constructor(readonly scope: AiBudgetScope) {
    super(scope === 'total' ? 'The AI budget for today is spent' : "This company's AI budget for today is spent")
    this.name = 'AiDailyBudgetError'
  }
}

interface DaySpend {
  /** The UTC day, YYYY-MM-DD. */
  day: string
  total: number
  byCompany: Map<string, number>
  /** When the database was last read (ms). */
  readAt: number
}

const REREAD_MS = 5 * 60_000
const PAGE = 1000
// More calls than this in one day is past any ceiling set here: counted as spent.
const MAX_ROWS = 200_000

// One per process, not per module copy (lib/global-singleton.ts).
const state = globalSingleton('aiDailySpend', () => ({
  spend: null as DaySpend | null,
  reading: null as Promise<void> | null,
  told: new Set<string>(),
}))

function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

function add(spend: DaySpend, companyId: string | null, usd: number): void {
  spend.total += usd
  if (companyId) spend.byCompany.set(companyId, (spend.byCompany.get(companyId) ?? 0) + usd)
}

type UsageEventRow = AiUsageTokens & { id: number; company_id: string | null }

async function readDaySpend(supabase: SupabaseClient, day: string, now: number): Promise<DaySpend | null> {
  const spend: DaySpend = { day, total: 0, byCompany: new Map(), readAt: now }
  let afterId = 0
  for (let seen = 0; seen < MAX_ROWS; ) {
    const { data, error } = await supabase
      .from('ai_usage_events')
      .select('id, company_id, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens')
      .gte('created_at', `${day}T00:00:00.000Z`)
      .gt('id', afterId)
      .order('id', { ascending: true })
      .limit(PAGE)
    if (error) {
      log.warn('ai spend not read', { reason: error.message })
      return null
    }
    const rows = (data ?? []) as UsageEventRow[]
    for (const row of rows) add(spend, row.company_id, aiUsageCostUsd(row))
    if (rows.length < PAGE) return spend
    afterId = rows[rows.length - 1].id
    seen += rows.length
  }
  log.warn('ai spend past the reading limit, counted as spent', { day })
  spend.total = Infinity
  return spend
}

// Today's spend. A known spend is answered at once, even when due a new
// reading: that reading runs beside the call and replaces it when it lands.
// Only a day with nothing known yet waits for the database.
async function currentSpend(supabase: SupabaseClient | null, now: number): Promise<DaySpend | null> {
  const day = utcDay(now)
  const known = state.spend?.day === day ? state.spend : null
  if (supabase && !state.reading && (!known || now - known.readAt >= REREAD_MS)) {
    state.reading = readDaySpend(supabase, day, now)
      .then((read) => {
        if (read) state.spend = read
        else if (state.spend?.day === day) state.spend.readAt = now // try again in five minutes, not on every call
      })
      .catch((err) => log.warn('ai spend not read', { reason: err instanceof Error ? err.message : String(err) }))
      .finally(() => {
        state.reading = null
      })
  }
  if (known) return known
  if (state.reading) await state.reading
  return state.spend?.day === day ? state.spend : null
}

/** Which ceiling a call for this company would cross today, or null when it may go ahead. */
export async function aiDailyBudgetReached(
  companyId: string | null,
  supabase: SupabaseClient | null,
  now: number = Date.now(),
): Promise<AiBudgetScope | null> {
  const { total, perCompany } = aiDailyBudgets()
  if (total === null && perCompany === null) return null
  const spend = await currentSpend(supabase, now)
  if (!spend) return null
  let scope: AiBudgetScope | null = null
  if (total !== null && spend.total >= total) scope = 'total'
  else if (perCompany !== null && companyId && (spend.byCompany.get(companyId) ?? 0) >= perCompany) scope = 'company'
  if (scope) {
    // Once a day per ceiling (and company), so the log says when it happened without a line per refused call.
    const key = `${spend.day}:${scope}:${scope === 'company' ? companyId : ''}`
    if (!state.told.has(key)) {
      if (state.told.size > 1000) state.told.clear()
      state.told.add(key)
      log.warn('ai daily budget reached', {
        scope,
        companyId: scope === 'company' ? companyId : undefined,
        spentUsd: roundDecimals((scope === 'total' ? spend.total : spend.byCompany.get(companyId as string) ?? 0), 2),
        budgetUsd: scope === 'total' ? total : perCompany,
      })
    }
  }
  return scope
}

/** Adds a call that just returned to today's spend, so the next call counts it without a new reading. */
export function noteAiSpend(row: AiUsageTokens & { company_id: string | null }, now: number = Date.now()): void {
  const spend = state.spend
  if (!spend || spend.day !== utcDay(now)) return
  add(spend, row.company_id, aiUsageCostUsd(row))
}

/** Tests only: forget today's spend. */
export function forgetAiDailySpend(): void {
  state.spend = null
  state.reading = null
  state.told.clear()
}
