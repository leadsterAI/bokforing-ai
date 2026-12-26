/**
 * Hem's words for the one thing to do now (hem-now-section.tsx wordsOf), where
 * they depend on more than the kind: a year moved in whose bokslut was done in
 * the old program is marked closed, as the AI's 'next' answer says it
 * (lib/onboarding/close-earlier-year.ts), never closed again, and a read that
 * fails keeps the year-end words; the VAT periods not filed here are named by
 * their months; a deadline's own title is said with one full stop.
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
  /** The year's verifikat moved in from the old program (imported_entries), and its completed moves (sie_imports). */
  moved: [] as unknown[],
  imports: [] as unknown[],
  /** The newest annual report version's status (annual_report_versions). */
  report: null as string | null,
  /** The accounts the account check counts (listReconciliationDue), and the money accounts behind bank:<id>. */
  due: null as { through: string; account_keys: string[] } | null,
  cash: [] as { id: string; kind: string; ledger_account: string }[],
}))

/** Just enough of a client for the two reads of what was moved into the year. */
const supabase = vi.hoisted(() => {
  const chainOf = (rows: () => unknown[]) => {
    const chain = {
      select: () => chain,
      not: () => chain,
      neq: () => chain,
      eq: () => chain,
      in: () => chain,
      or: () => chain,
      is: () => chain,
      order: () => chain,
      limit: () => Object.assign(Promise.resolve({ data: rows(), error: null }), { maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }) }),
      // A query awaited without limit() (cash_accounts .in()).
      then: (resolve: (value: { data: unknown[]; error: null }) => unknown) => resolve({ data: rows(), error: null }),
    }
    return chain
  }
  return {
    from: (table: string) =>
      table === 'sie_imports'
        ? chainOf(() => state.imports)
        : table === 'annual_report_versions'
          ? chainOf(() => (state.report ? [{ status: state.report }] : []))
          : table === 'cash_accounts'
            ? chainOf(() => state.cash)
            : chainOf(() => state.moved),
  }
})

vi.mock('../request-context', () => ({
  getDashboardAuthContext: async () => ({ supabase }),
  getDashboardCompanyRole: async () => 'owner',
  getDashboardSettings: async () => ({ data: { company_name: 'Testbolaget AB' }, error: null }),
}))

/** The Swedish words with their {placeholders} filled in, and the plurals ({count, plural, one {…} other {# …}}) chosen. */
function format(text: string, values: Record<string, unknown> = {}): string {
  let out = ''
  for (let i = 0; i < text.length; ) {
    const plural = /^\{(\w+), plural, /.exec(text.slice(i))
    if (!plural) {
      out += text[i]
      i++
      continue
    }
    // The arms "one {…}" and "other {…}", each with balanced braces.
    let j = i + plural[0].length
    const arms: Record<string, string> = {}
    while (text[j] !== '}') {
      const key = /^\s*(\w+)\s*\{/.exec(text.slice(j))
      if (!key) break
      j += key[0].length
      let depth = 1
      const start = j
      while (depth > 0) {
        if (text[j] === '{') depth++
        if (text[j] === '}') depth--
        j++
      }
      arms[key[1]] = text.slice(start, j - 1)
      while (text[j] === ' ') j++
    }
    const n = Number(values[plural[1]])
    out += (n === 1 && arms.one !== undefined ? arms.one : (arms.other ?? '')).replace(/#/g, String(n))
    i = j + 1
  }
  return out.replace(/\{(\w+)\}/g, (all, name: string) => (name in values ? String(values[name]) : all))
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
vi.mock('@/lib/worklist/categories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/worklist/categories')>()),
  listReconciliationDue: async () => state.due ?? { through: '2026-11-30', account_keys: [] },
}))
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
  state.moved = [{ id: 'verifikat-1' }]
  state.imports = []
  state.report = null
  state.due = null
  state.cash = [
    { id: '1', kind: 'bank', ledger_account: '1930' },
    { id: '2', kind: 'bank', ledger_account: '1940' },
  ]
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

  it('never says a year with nothing moved in was closed in the old program (a first year never used)', async () => {
    state.next = yearEnd('ai')
    state.closable.mockResolvedValue({ ok: true, yearIds: [YEAR] })
    state.moved = []
    expect((await hem()).title).toBe('Gör bokslutet för 2025.')
  })

  it('counts a year moved in as balances only (a completed move, no verifikat) as closed in the old program', async () => {
    state.next = yearEnd('ai')
    state.closable.mockResolvedValue({ ok: true, yearIds: [YEAR] })
    state.moved = []
    state.imports = [{ id: 'sie-import-1' }]
    expect((await hem()).title).toBe('Markera året 2025 som stängt.')
  })

  it('asks nothing of the old program when the next thing is not the year-end', async () => {
    state.next = { ...yearEnd('ai'), kind: 'reconcile', periodId: null, task: 'reconcile' }
    await hem()
    expect(state.closable).not.toHaveBeenCalled()
  })
})

describe('a deadline of the person\'s own', () => {
  it('says a title that ends in a full stop with one full stop, late or not', async () => {
    state.next = { ...yearEnd('you'), kind: 'deadline', task: null, periodId: null, title: 'Betala hyran.', date: '2026-12-19', href: '/deadlines' }
    expect((await hem()).title).toBe('Betala hyran.')
    state.next = { ...yearEnd('you'), kind: 'deadline', task: null, periodId: null, title: 'Betala hyran.', date: '2027-01-12', href: '/deadlines' }
    expect((await hem()).title).toMatch(/^Betala hyran, senast /)
  })

  it('names it once with nothing else to do, without a second full stop', async () => {
    state.next = { ...yearEnd('you'), kind: 'done', task: null, periodId: null, title: 'Betala hyran.', date: '2027-01-12', href: '/' }
    expect((await hem()).body).toMatch(/^Nästa: Betala hyran, senast /)
  })
})

describe('the VAT returns not filed here', () => {
  type Span = { periodType: 'monthly' | 'quarterly' | 'yearly'; start: string; end: string } | null
  async function vatTitle(span: Span, count: number): Promise<string> {
    state.facts = { ...(state.facts as object), vatUnfiled: { count, oldestEnd: '2026-01-31', span } }
    state.next = { ...yearEnd('ai'), kind: 'deadline', task: 'vat', periodId: null, count, date: '2026-01-31', href: '/reports/vat-declaration' }
    return (await hem()).title
  }

  it('are named by their months, with the year where it is not this one', async () => {
    expect(await vatTitle({ periodType: 'monthly', start: '2026-01-01', end: '2026-11-30' }, 11)).toBe('Momsen för januari till november är inte inlämnad här.')
    expect(await vatTitle({ periodType: 'monthly', start: '2026-11-01', end: '2026-11-30' }, 1)).toBe('Momsen för november är inte inlämnad här.')
    expect(await vatTitle({ periodType: 'monthly', start: '2025-01-01', end: '2025-12-31' }, 12)).toBe('Momsen för januari till december 2025 är inte inlämnad här.')
    expect(await vatTitle({ periodType: 'monthly', start: '2025-12-01', end: '2026-02-28' }, 3)).toBe('Momsen för december 2025 till februari 2026 är inte inlämnad här.')
  })

  it('names a quarter by its months and a year by itself', async () => {
    expect(await vatTitle({ periodType: 'quarterly', start: '2026-07-01', end: '2026-09-30' }, 1)).toBe('Momsen för juli till september är inte inlämnad här.')
    expect(await vatTitle({ periodType: 'yearly', start: '2025-01-01', end: '2025-12-31' }, 1)).toBe('Momsen för 2025 är inte inlämnad här.')
  })

  it('counts them where no one span says them', async () => {
    expect(await vatTitle(null, 10)).toContain('perioder')
    expect(await vatTitle({ periodType: 'yearly', start: '2024-01-01', end: '2025-12-31' }, 2)).toContain('perioder')
  })
})

describe('the annual report to hand in', () => {
  async function reportTitle(status: string | null): Promise<HemNowProps> {
    state.report = status
    state.facts = { ...(state.facts as object), yearToFile: { periodId: YEAR, start: '2025-01-01', end: '2025-12-31', due: '2027-07-31' } }
    state.next = { ...yearEnd('ai'), kind: 'annual_report', task: 'skill:arsredovisning', date: '2027-07-31', href: `/bookkeeping/year-end/arsredovisning?period=${YEAR}` }
    return hem()
  }

  it('is the AI\'s to make until it is locked', async () => {
    const props = await reportTitle(null)
    expect(props.title).toBe('Lämna in årsredovisningen för 2025.')
    expect(props.action?.kind).toBe('copy')
  })

  it('is the board\'s to sign once locked, then the person\'s to send in once signed', async () => {
    const sign = await reportTitle('ready_for_signature')
    expect(sign.title).toBe('Årsredovisningen för 2025 ska skrivas under.')
    expect(sign.action).toMatchObject({ kind: 'link', label: 'Gå till årsredovisningen' })
    const send = await reportTitle('signed')
    expect(send.title).toBe('Skicka in årsredovisningen för 2025.')
    expect(send.body).toContain('Det som är kvar står på sidan för årsredovisningen.')
  })

  it('is sent but not handed in while Bolagsverket waits for a step (the signature of the fastställelseintyg)', async () => {
    const filed = await reportTitle('filed')
    expect(filed.title).toBe('Gör klart inlämningen av årsredovisningen för 2025.')
    expect(filed.action).toMatchObject({ kind: 'link', label: 'Gå till årsredovisningen' })
  })
})

describe('the account check', () => {
  async function reconcileTitle(due: { through: string; account_keys: string[] } | null): Promise<string> {
    state.due = due
    state.next = { ...yearEnd('ai'), kind: 'reconcile', task: 'reconcile', periodId: null, date: null, href: '/reconciliation' }
    return (await hem()).title
  }

  it('names the accounts and the day, as the AI says it', async () => {
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: ['bank:1', 'skattekonto'] })).toBe(
      'Kontrollera att bokföringen stämmer med banken och skattekontot till och med 30 november.',
    )
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: ['bank:1', 'bank:2'] })).toBe('Kontrollera att bokföringen stämmer med 2 bankkonton till och med 30 november.')
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: ['skattekonto'] })).toBe('Kontrollera att bokföringen stämmer med skattekontot till och med 30 november.')
  })

  it('calls a till, a card or a Stripe balance an account, never a bank account', async () => {
    state.cash = [
      { id: '1', kind: 'bank', ledger_account: '1930' },
      { id: '2', kind: 'bank', ledger_account: '1686' },
    ]
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: ['bank:1', 'bank:2', 'skattekonto'] })).toContain('med 2 konton och skattekontot')
    state.cash = [{ id: '2', kind: 'bank', ledger_account: '1910' }]
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: ['bank:2'] })).toContain('ett konto')
  })

  it('keeps its words for accounts it cannot name, or none', async () => {
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: ['kassa'] })).toBe('Kontrollera att bokföringen stämmer med banken.')
    expect(await reconcileTitle({ through: '2026-11-30', account_keys: [] })).toBe('Kontrollera att bokföringen stämmer med banken.')
  })
})

describe('what waits for a yes', () => {
  async function approveTitle(counts: Record<string, number>, appQuestions: number): Promise<string> {
    state.facts = { ...(state.facts as object), counts, appQuestions }
    state.next = { ...yearEnd('you'), kind: 'approve', task: null, periodId: null, date: null, count: 3, href: '/pending' }
    return (await hem()).title
  }

  it('asks the app\'s own questions as questions when only they wait', async () => {
    expect(await approveTitle({ pending_operations: 0, suggestion: 0 }, 3)).toBe('Svara på frågorna från Bokföring.ai.')
    expect(await approveTitle({ pending_operations: 0, suggestion: 1 }, 0)).toBe('Svara på en fråga från Bokföring.ai.')
  })

  it('asks for a yes on what is prepared when proposals wait, with or without questions', async () => {
    expect(await approveTitle({ pending_operations: 2, suggestion: 0 }, 1)).toBe('Godkänn det som är förberett åt dig.')
    expect(await approveTitle({ pending_operations: 3, suggestion: 0 }, 0)).toBe('Godkänn det som är förberett åt dig.')
  })
})
