/**
 * A year moved in whose bokslut was done in the old program: Hem asks to mark
 * it closed, as the AI's 'next' answer does (lib/onboarding/close-earlier-year.ts),
 * never to make the bokslut again. A read that fails keeps the year-end words.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ReactElement } from 'react'
import sv from '@/messages/sv.json'
import type { NextThing } from '@/lib/next-thing/next-thing'
import type { HemNowProps } from '@/components/dashboard/HemNow'

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: <A extends unknown[], R>(fn: (...args: A) => R) => fn,
}))

const state = vi.hoisted(() => ({
  next: null as unknown,
  facts: null as unknown,
  closable: vi.fn(),
}))

vi.mock('../request-context', () => ({
  getDashboardAuthContext: async () => ({ supabase: {} }),
  getDashboardCompanyRole: async () => 'owner',
  getDashboardSettings: async () => ({ data: { company_name: 'Testbolaget AB' }, error: null }),
}))

/** The Swedish words with their simple {placeholders} filled in. */
function format(text: string, values: Record<string, unknown> = {}): string {
  return text.replace(/\{(\w+)\}/g, (all, name: string) => (name in values ? String(values[name]) : all))
}

vi.mock('next-intl/server', () => ({
  getLocale: async () => 'sv',
  getTranslations: async (namespace: string) => {
    const words = (sv as unknown as Record<string, Record<string, string>>)[namespace]
    return (key: string, values?: Record<string, unknown>) => format(words[key] ?? key, values)
  },
}))
vi.mock('@/lib/next-thing/read-facts', () => ({ readNextThingFacts: async () => state.facts }))
vi.mock('@/lib/worklist', () => ({ getWorklistCounts: async () => ({}) }))
vi.mock('@/lib/onboarding/close-earlier-year', () => ({ yearsClosableTogether: state.closable }))
vi.mock('@/lib/next-thing/next-thing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/next-thing/next-thing')>()),
  pickNextThing: () => state.next,
}))

const { HemNowSection } = await import('../hem-now-section')

const YEAR = 'year-2025'

function yearEnd(who: NextThing['who']): NextThing {
  return {
    kind: 'year_end',
    who,
    href: `/bookkeeping/year-end?period=${YEAR}`,
    count: null,
    task: 'year-end',
    date: '2025-12-31',
    title: null,
    periodId: YEAR,
    byHand: null,
  }
}

async function hem(): Promise<HemNowProps> {
  const element = (await HemNowSection({ companyId: 'company-1', userId: 'user-1', now: new Date('2026-12-26T12:00:00Z') })) as ReactElement<HemNowProps>
  return element.props
}

beforeEach(() => {
  state.closable.mockReset()
  state.facts = {
    ai: { connected: true, client: 'claude' },
    canWrite: true,
    counts: {},
    today: '2026-12-26',
    yearToClose: { periodId: YEAR, start: '2025-01-01', end: '2025-12-31' },
  }
})

describe('the year-end of a year closed in the old program', () => {
  it('asks to mark the year closed, and the AI is handed the same job', async () => {
    state.next = yearEnd('ai')
    state.closable.mockResolvedValue({ ok: true, yearIds: [YEAR] })
    const props = await hem()
    expect(props.title).toBe('Markera året 2025 som stängt.')
    expect(props.body).toContain('gjordes i det gamla programmet')
    expect(props.action?.kind).toBe('copy')
    expect(props.action?.kind === 'copy' && props.action.prompt).toContain('stängdes i det gamla programmet')
    // The same answer the AI's 'next' reads, asked for this year only.
    expect(state.closable).toHaveBeenCalledWith(expect.objectContaining({ companyId: 'company-1', userId: 'user-1' }), YEAR)
  })

  it('sends the person who does it by hand to the year-end page, where the year is marked closed', async () => {
    state.next = yearEnd('you')
    state.closable.mockResolvedValue({ ok: true, yearIds: [YEAR] })
    const props = await hem()
    expect(props.title).toBe('Markera året 2025 som stängt.')
    expect(props.action).toMatchObject({ kind: 'link', label: 'Markera året som stängt', href: `/bookkeeping/year-end?period=${YEAR}` })
  })

  it('keeps the year-end words for a year whose bokslut is still to be made here', async () => {
    state.next = yearEnd('ai')
    state.closable.mockResolvedValue({ ok: true, yearIds: ['another-year'] })
    expect((await hem()).title).toBe('Gör bokslutet för 2025.')
  })

  it('keeps the year-end words when the old program could not be read', async () => {
    state.next = yearEnd('ai')
    state.closable.mockRejectedValue(new Error('down'))
    expect((await hem()).title).toBe('Gör bokslutet för 2025.')
    state.closable.mockResolvedValue({ ok: false, code: 'UNKNOWN_ERROR' })
    expect((await hem()).title).toBe('Gör bokslutet för 2025.')
  })

  it('asks nothing of the old program when the next thing is not the year-end', async () => {
    state.next = { ...yearEnd('ai'), kind: 'reconcile', periodId: null, task: 'reconcile' }
    await hem()
    expect(state.closable).not.toHaveBeenCalled()
  })
})
