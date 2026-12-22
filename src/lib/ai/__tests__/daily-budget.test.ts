import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  aiUsageCostUsd,
  aiDailyBudgetReached,
  noteAiSpend,
  forgetAiDailySpend,
  AiDailyBudgetError,
} from '../daily-budget'
import { withMetering, type AiBudgetGate, type AiUsageRow } from '../meter'
import { classifyExtractionError } from '@/lib/documents/inbox-extraction/extraction-failure'
import { isAiProviderUnavailable } from '@/lib/agent/ask/errors'
import type { AiService } from '../types'

interface EventRow {
  id: number
  company_id: string | null
  model: string
  input_tokens?: number
  output_tokens?: number
  cache_read_tokens?: number
  cache_write_tokens?: number
}

// ai_usage_events as the meter reads it: id-ordered pages after an id.
function usageEvents(rows: EventRow[], opts: { fail?: boolean } = {}) {
  const calls = { reads: 0 }
  const client = {
    from(table: string) {
      expect(table).toBe('ai_usage_events')
      let afterId = 0
      const query = {
        select: () => query,
        gte: () => query,
        gt: (_column: string, id: number) => {
          afterId = id
          return query
        },
        order: () => query,
        limit: async (n: number) => {
          calls.reads++
          if (opts.fail) return { data: null, error: { message: 'down' } }
          const data = rows
            .filter((r) => r.id > afterId)
            .slice(0, n)
            .map((r) => ({ input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, ...r }))
          return { data, error: null }
        },
      }
      return query
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

// Half a dollar on Claude Sonnet 5: 50 000 output tokens at $10 per million.
const halfDollar = (id: number, companyId: string | null): EventRow => ({ id, company_id: companyId, model: 'claude-sonnet-5', output_tokens: 50_000 })

const NOON = Date.parse('2026-12-22T12:00:00Z')
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => forgetAiDailySpend())
afterEach(() => {
  vi.unstubAllEnvs()
  forgetAiDailySpend()
})

describe('what a call cost', () => {
  const tokens = (model: string, input: number, output: number, cacheRead = 0, cacheWrite = 0) =>
    aiUsageCostUsd({ model, input_tokens: input, output_tokens: output, cache_read_tokens: cacheRead, cache_write_tokens: cacheWrite })

  it('prices a call by its model, Bedrock ids included', () => {
    expect(tokens('claude-haiku-5-5', 1_000_000, 1_000_000)).toBeCloseTo(0.6)
    expect(tokens('claude-haiku-5-5', 0, 0, 1_000_000, 1_000_000)).toBeCloseTo(0.135)
    expect(tokens('claude-sonnet-5', 1_000_000, 1_000_000)).toBeCloseTo(12)
    expect(tokens('eu.anthropic.claude-sonnet-5', 1_000_000, 1_000_000)).toBeCloseTo(12)
    expect(tokens('claude-opus-5-5', 1_000_000, 1_000_000)).toBeCloseTo(24)
    expect(tokens('eu.anthropic.claude-haiku-4-5', 1_000_000, 0)).toBeCloseTo(1)
  })

  it('counts a model it does not know at the dearest rate, so the ceiling never under-counts', () => {
    expect(tokens('gpt-5', 1_000_000, 1_000_000)).toBeCloseTo(60)
    expect(tokens('claude-fable-5-2', 1_000_000, 0)).toBeCloseTo(10)
  })
})

describe('the daily ceiling', () => {
  it('with no ceiling set, never reads the meter and never refuses', async () => {
    const { client, calls } = usageEvents([halfDollar(1, 'co-1'), halfDollar(2, 'co-1')])
    expect(await aiDailyBudgetReached('co-1', client, NOON)).toBeNull()
    expect(calls.reads).toBe(0)
  })

  it('refuses every company once the day reaches AI_DAILY_BUDGET_USD', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', '1')
    const { client } = usageEvents([halfDollar(1, 'co-1'), halfDollar(2, 'co-2')])
    expect(await aiDailyBudgetReached('co-3', client, NOON)).toBe('total')
    expect(await aiDailyBudgetReached(null, client, NOON)).toBe('total')
  })

  it('lets calls through below the ceiling', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', '1.5')
    const { client } = usageEvents([halfDollar(1, 'co-1'), halfDollar(2, 'co-2')])
    expect(await aiDailyBudgetReached('co-1', client, NOON)).toBeNull()
  })

  it('stops one company at AI_COMPANY_DAILY_BUDGET_USD while the others go on', async () => {
    vi.stubEnv('AI_COMPANY_DAILY_BUDGET_USD', '0.5')
    const { client } = usageEvents([halfDollar(1, 'co-1')])
    expect(await aiDailyBudgetReached('co-1', client, NOON)).toBe('company')
    expect(await aiDailyBudgetReached('co-2', client, NOON)).toBeNull()
    expect(await aiDailyBudgetReached(null, client, NOON)).toBeNull()
  })

  it('ignores a ceiling that is not a positive number', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', 'abc')
    vi.stubEnv('AI_COMPANY_DAILY_BUDGET_USD', '0')
    const { client, calls } = usageEvents([halfDollar(1, 'co-1'), halfDollar(2, 'co-1')])
    expect(await aiDailyBudgetReached('co-1', client, NOON)).toBeNull()
    expect(calls.reads).toBe(0)
  })

  it('counts a call as it returns without reading again, and reads again after five minutes', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', '1')
    const { client, calls } = usageEvents([halfDollar(1, 'co-1')])
    expect(await aiDailyBudgetReached('co-1', client, NOON)).toBeNull()
    noteAiSpend({ company_id: 'co-1', model: 'claude-sonnet-5', input_tokens: 0, output_tokens: 50_000, cache_read_tokens: 0, cache_write_tokens: 0 }, NOON)
    expect(await aiDailyBudgetReached('co-1', client, NOON + 60_000)).toBe('total')
    expect(calls.reads).toBe(1)
    await aiDailyBudgetReached('co-1', client, NOON + 6 * 60_000)
    await flush()
    expect(calls.reads).toBe(2)
  })

  it('starts a new UTC day from what the database says for that day', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', '1')
    expect(await aiDailyBudgetReached('co-1', usageEvents([halfDollar(1, 'co-1'), halfDollar(2, 'co-1')]).client, NOON)).toBe('total')
    const nextDay = usageEvents([])
    expect(await aiDailyBudgetReached('co-1', nextDay.client, NOON + 24 * 3_600_000)).toBeNull()
    expect(nextDay.calls.reads).toBe(1)
  })

  it('lets calls through while the meter cannot be read, and keeps the last spend it knew', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', '1')
    expect(await aiDailyBudgetReached('co-1', usageEvents([], { fail: true }).client, NOON)).toBeNull()
    expect(await aiDailyBudgetReached('co-1', usageEvents([halfDollar(1, 'co-1'), halfDollar(2, 'co-1')]).client, NOON)).toBe('total')
    const down = usageEvents([], { fail: true })
    expect(await aiDailyBudgetReached('co-1', down.client, NOON + 6 * 60_000)).toBe('total')
    await flush()
    expect(await aiDailyBudgetReached('co-1', down.client, NOON + 7 * 60_000)).toBe('total')
    expect(down.calls.reads).toBe(1)
  })

  it('reads a busy day page by page', async () => {
    vi.stubEnv('AI_DAILY_BUDGET_USD', '1')
    // 2 500 Haiku 5.5 calls of 1 000 output tokens: $0.0005 each, $1.25 in all.
    const rows = Array.from({ length: 2500 }, (_, i) => ({ id: i + 1, company_id: 'co-1', model: 'claude-haiku-5-5', output_tokens: 1000 }))
    const { client, calls } = usageEvents(rows)
    expect(await aiDailyBudgetReached('co-1', client, NOON)).toBe('total')
    expect(calls.reads).toBe(3)
  })
})

describe('the meter keeps the ceiling: a call past it never reaches the model', () => {
  const usage = { inputTokens: 1200, outputTokens: 300, cacheCreationInputTokens: null, cacheReadInputTokens: 800 }

  function fakeService(): AiService {
    return {
      provider: 'anthropic',
      capabilities: {} as AiService['capabilities'],
      modelFor: () => 'claude-haiku-5-5',
      generateText: vi.fn(async () => ({ text: 'ok', model: 'claude-sonnet-5', usage })),
      generateStructured: vi.fn(async () => ({ value: {}, model: 'claude-haiku-5-5', usage })),
      extractFromDocument: vi.fn(async () => ({ ok: true as const, text: 't', model: 'claude-haiku-5-5', usage })),
    }
  }
  const never = async () => false

  it('refuses every kind of call with a 429 that callers already wait out', async () => {
    const service = fakeService()
    const record = vi.fn(async () => undefined)
    const gate: AiBudgetGate = { reached: async () => 'total', spent: vi.fn() }
    const ai = withMetering(service, record, never, gate)

    const text = await ai.generateText({ tier: 'assistant', prompt: 'p', maxTokens: 10, meter: { feature: 'ask', companyId: 'co-1' } }).catch((e: unknown) => e)
    expect(text).toBeInstanceOf(AiDailyBudgetError)
    expect((text as AiDailyBudgetError).status).toBe(429)
    expect(classifyExtractionError(text)).toBe('provider_unavailable')
    expect(isAiProviderUnavailable(text)).toBe(true)

    await expect(ai.generateStructured({ tier: 'cheap', prompt: 'p', maxTokens: 10, schema: { name: 's', jsonSchema: {} } })).rejects.toBeInstanceOf(AiDailyBudgetError)
    await expect(
      ai.extractFromDocument({ document: { kind: 'text', text: 'x' }, system: 's', instruction: 'i', maxTokens: 10, meter: { feature: 'inbox_extract', companyId: 'co-1' } }),
    ).rejects.toBeInstanceOf(AiDailyBudgetError)

    expect(service.generateText).not.toHaveBeenCalled()
    expect(service.generateStructured).not.toHaveBeenCalled()
    expect(service.extractFromDocument).not.toHaveBeenCalled()
    expect(record).not.toHaveBeenCalled()
    expect(gate.spent).not.toHaveBeenCalled()
  })

  it('asks the ceiling about the company the call is made for, and adds each call that returns to the day', async () => {
    const asked: Array<string | null> = []
    const spent: AiUsageRow[] = []
    const gate: AiBudgetGate = {
      reached: async (companyId) => {
        asked.push(companyId)
        return null
      },
      spent: (row) => {
        spent.push(row)
      },
    }
    const ai = withMetering(fakeService(), async () => undefined, never, gate)
    await ai.generateText({ tier: 'assistant', prompt: 'p', maxTokens: 10, meter: { feature: 'ask', companyId: 'co-1' } })
    await ai.extractFromDocument({ document: { kind: 'text', text: 'x' }, system: 's', instruction: 'i', maxTokens: 10, meter: { feature: 'inbox_extract', companyId: 'co-2' } })
    await ai.generateStructured({ tier: 'cheap', prompt: 'p', maxTokens: 10, schema: { name: 's', jsonSchema: {} } })
    expect(asked).toEqual(['co-1', 'co-2', null])
    expect(spent.map((r) => [r.company_id, r.model])).toEqual([
      ['co-1', 'claude-sonnet-5'],
      ['co-2', 'claude-haiku-5-5'],
      [null, 'claude-haiku-5-5'],
    ])
  })

  it('asks a company that switched AI off nothing about the ceiling: the switch answers first', async () => {
    const reached = vi.fn(async () => 'total' as const)
    const ai = withMetering(fakeService(), async () => undefined, async () => true, { reached, spent: vi.fn() })
    const out = await ai.extractFromDocument({ document: { kind: 'text', text: 'x' }, system: 's', instruction: 'i', maxTokens: 10, meter: { feature: 'inbox_extract', companyId: 'co-off' } })
    expect(out).toEqual({ ok: false, skipped: 'ai_switched_off' })
    expect(reached).not.toHaveBeenCalled()
  })
})
