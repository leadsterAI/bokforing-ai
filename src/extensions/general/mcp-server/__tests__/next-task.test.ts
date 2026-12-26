import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn(), createServiceClient: vi.fn() }))
vi.mock('@/lib/agent-skills/catalog', () => ({ loadSkillCatalog: vi.fn(), loadCatalogSkill: vi.fn() }))
vi.mock('@/lib/agent-skills/agent-bundle', async (original) => ({ ...(await original<object>()), loadAgentBundle: vi.fn() }))
vi.mock('@/lib/next-thing/read-facts', () => ({ readNextThingFacts: vi.fn() }))
vi.mock('@/lib/next-thing/read-progress', () => ({ readProgressFacts: vi.fn() }))
vi.mock('@/lib/onboarding/close-earlier-year', () => ({ yearsClosableTogether: vi.fn() }))
vi.mock('@/lib/worklist/categories', async (original) => ({ ...(await original<object>()), listReconciliationDue: vi.fn() }))
import { listReconciliationDue } from '@/lib/worklist/categories'
import { yearsClosableTogether } from '@/lib/onboarding/close-earlier-year'
import { readProgressFacts } from '@/lib/next-thing/read-progress'
import { PROGRESS_STEPS } from '@/lib/next-thing/progress'
import svMessages from '@/messages/sv.json'
vi.mock('@/lib/bokslut/checklist', async (original) => ({ ...(await original<object>()), buildBokslutChecklist: vi.fn() }))
import { BOKSLUT_CHECKLIST, buildBokslutChecklist } from '@/lib/bokslut/checklist'
import { OWNER_STEP_GUIDE } from '@/lib/bokslut/owner-steps'
import { loadCatalogSkill, loadSkillCatalog } from '@/lib/agent-skills/catalog'
import { loadAgentBundle, type AgentBundle } from '@/lib/agent-skills/agent-bundle'
import { readNextThingFacts } from '@/lib/next-thing/read-facts'
import { NEXT_THING_ORDER, type NextThing, type NextThingFacts } from '@/lib/next-thing/next-thing'
import { CLOSED_ELSEWHERE_GUIDE, NEXT_JOB_GUIDES, NEXT_LIST_INSTRUCTION, vatSpanWords, PERSON_FIRST_INSTRUCTION, PROGRESS_STEP_NAMES_SV, THEN_INSTRUCTION, spokenDate } from '@/lib/ai-handoff/next-job'
import { getAccountingTask, withBridges, type NextTask } from '../accounting-task'
import { guideToolReach, isDefaultCatalogTool, tools } from '../server'

/*
 * bokföring.ai: "Vad ska vi göra nu?" and "gör nästa". One
 * get_task call answers with the list Hem shows, in its order: the first
 * thing, the AI's own job with its task inside, where the books stand and
 * what only the person decides.
 */
const COMPANY = '0d6f2b1e-1111-4222-8333-444455556666'
const USER = 'a1b2c3d4-1111-4222-8333-444455556666'

/** The old program's verifikat in the year the list asks to close (imported_entries), per test. */
let importedRows = 0
/** Balances-only files of the old program for that year (sie_imports), per test. */
let importedFiles = 0
/** The newest annual report version's status for the year in scope, per test. */
let reportStatus: string | null = null
/** Bank rows still to book on or before a day (open_bank_rows with lte), per test. */
let openRowsThrough: (day: string) => number = () => 0

function db(waiting: Array<{ operation_type: string; params: Record<string, unknown> }> = []) {
  return {
    from(table: string) {
      const chain: Record<string, unknown> = {}
      const filters: Record<string, unknown> = {}
      chain.select = () => chain
      chain.not = () => chain
      chain.neq = () => chain
      chain.or = () => chain
      chain.eq = (column: string, value: unknown) => {
        filters[column] = value
        return chain
      }
      chain.is = () => chain
      chain.lte = (column: string, value: unknown) => {
        filters[`${column}<=`] = value
        return chain
      }
      chain.limit = () => chain
      chain.order = () => chain
      chain.range = () => chain
      let named: string[] = []
      chain.in = (_column: string, values: string[]) => {
        named = values
        return chain
      }
      if (table === 'imported_entries')
        chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: null, count: importedRows, error: null })
      // The money accounts a check names: the company's bank account.
      if (table === 'cash_accounts')
        chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: [{ id: 'b1', kind: 'bank', ledger_account: '1930' }], error: null })
      if (table === 'sie_imports')
        chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: null, count: importedFiles, error: null })
      // The proposals waiting for the person's yes, with the bank rows they name in their params.
      if (table === 'pending_operations')
        chain.then = (resolve: (value: unknown) => unknown) => {
          const ofType = filters.operation_type ? waiting.filter((op) => op.operation_type === filters.operation_type) : waiting
          return resolve({ data: ofType.map((op, i) => ({ id: `op-${i}`, ...op })), count: ofType.length, error: null })
        }
      // Which of those rows are still open to book: every row a test names, unless it says booked.
      if (table === 'open_bank_rows')
        chain.then = (resolve: (value: unknown) => unknown) =>
          resolve({
            data: null,
            count: typeof filters['date<='] === 'string' ? openRowsThrough(filters['date<='] as string) : named.filter((id) => !id.startsWith('booked')).length,
            error: null,
          })
      chain.maybeSingle = async () => ({
        data:
          table === 'companies'
            ? { name: 'Exempel AB' }
            : table === 'company_members'
              ? { role: 'owner' }
              : table === 'annual_report_versions' && reportStatus
                ? { status: reportStatus }
                : null,
        error: null,
      })
      return chain
    },
  }
}

function facts(over: Partial<NextThingFacts> = {}): NextThingFacts {
  return {
    counts: {},
    incomplete: false,
    openQuestions: 0,
    ai: { connected: false, client: null, skipped: false },
    setup: { open: false, booksIn: true, bankIn: true },
    nextDeadline: null,
    yearToClose: null,
    canWrite: true,
    today: '2026-12-25',
    ...over,
  }
}

const run = async (f: NextThingFacts, waiting: Parameters<typeof db>[0] = []) => {
  vi.mocked(readNextThingFacts).mockResolvedValue(f)
  return (await getAccountingTask({ kind: 'next' }, COMPANY, db(waiting) as never, { userId: USER })) as NextTask
}

describe('get_task kind "next"', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadSkillCatalog).mockResolvedValue([])
    vi.mocked(readProgressFacts).mockResolvedValue(null)
    vi.mocked(yearsClosableTogether).mockResolvedValue({ ok: true, yearIds: [] })
    importedRows = 0
    importedFiles = 0
    reportStatus = null
    vi.mocked(listReconciliationDue).mockResolvedValue({ through: '2026-11-30', account_keys: [] })
  })

  it('says how far the year\'s books are, as Hem\'s bar does', async () => {
    vi.mocked(readProgressFacts).mockResolvedValue({
      year: { periodId: 'p1', start: '2026-01-01', end: '2026-12-31', closed: false },
      booked: 90, toBook: 10, receiptsMissing: 0, vat: null, toMatch: 0, annualReport: null, today: '2026-12-25',
    })
    const task = await run(facts({ counts: { book_transaction: 10 } }))
    expect(task.progress?.now).toBe('booked')
    expect(task.progress?.steps[0]).toMatchObject({ step: 'booked', name: 'Bokföra', state: 'now', done: 90, total: 100, left: 10 })
  })

  it('names the bar\'s steps as Hem does', () => {
    const hem = (svMessages as unknown as { hem_now: Record<string, string> }).hem_now
    for (const step of PROGRESS_STEPS) expect(PROGRESS_STEP_NAMES_SV[step]).toBe(hem[`progress_step_${step}`])
  })

  it('gives the AI its job with the job\'s own task, as Hem orders it', async () => {
    const task = await run(facts({ counts: { book_transaction: 12 } }))
    expect(task.kind).toBe('next')
    expect(task.next).toMatchObject({ kind: 'book', who: 'ai', task: 'bookkeep', count: 12 })
    expect(task.job).toMatchObject({ kind: 'book', task: 'bookkeep' })
    expect(task.job?.check.length).toBeGreaterThan(0)
    expect(task.skills).toContain('bookkeep')
    expect(task.instructions[1]).toBe(NEXT_LIST_INSTRUCTION)
    expect(task.instructions).not.toContain(PERSON_FIRST_INSTRUCTION)
    expect(task.books).toEqual(['12 rader från banken ska bokföras. Jag förbereder dem, och du säger ja.'])
    expect(task.person).toEqual([])
  })

  it('says how many rows already wait for a yes, and the AI prepares only the rest', async () => {
    const task = await run(facts({ counts: { pending_operations: 3, book_transaction: 5 } }), [
      { operation_type: 'categorize_transaction', params: { transaction_id: 't1' } },
      { operation_type: 'bulk_book_transactions', params: { tx_ids: ['t2', 't3'] } },
      // A receipt attached to a booked row names no row to book, nor does a proposal for a row booked since.
      { operation_type: 'attach_document_to_transaction', params: { transaction_id: 'booked-1' } },
      { operation_type: 'categorize_transaction', params: { transaction_id: 'booked-2' } },
    ])
    expect(task.job).toMatchObject({ kind: 'book' })
    expect(task.job?.say).toBe('5 rader från banken ska bokföras. 3 av dem har förslag som väntar på ditt ja, och jag förbereder resten.')
    expect(task.job?.how.join(' ')).toContain('never stage it again')
  })

  it('says one row in the singular', async () => {
    const task = await run(facts({ counts: { book_transaction: 1 } }))
    expect(task.job?.say).toBe('En rad från banken ska bokföras. Jag förbereder den, och du säger ja.')
  })

  it('goes on to the next job when every row to book has a proposal waiting for the person', async () => {
    const both = [
      { operation_type: 'categorize_transaction', params: { transaction_id: 't1' } },
      { operation_type: 'categorize_transaction', params: { transaction_id: 't2' } },
    ]
    // A tax account event still to book keeps the job the AI's.
    const withEvent = await run(facts({ counts: { pending_operations: 2, book_transaction: 2, book_skattekonto: 1 }, vatUnfiled: { count: 1, oldestEnd: '2025-03-31' } }), both)
    expect(withEvent.job).toMatchObject({ kind: 'book' })
    const task = await run(facts({ counts: { pending_operations: 2, book_transaction: 2 }, vatUnfiled: { count: 1, oldestEnd: '2025-03-31' } }), both)
    expect(task.next).toMatchObject({ kind: 'approve', who: 'you' })
    expect(task.job).toMatchObject({ kind: 'deadline', task: 'vat' })
    expect(task.books).toContain('2 rader från banken ska bokföras, och alla har förslag som väntar på ditt ja.')
  })

  it('tells the VAT job the day the bank\'s rows stop, and never holds it (a quiet account still files)', async () => {
    const behind = { open: false, booksIn: true, bankIn: true, bankThrough: '2025-12-30' }
    const some = await run(facts({ setup: behind, vatUnfiled: { count: 7, oldestEnd: '2025-03-31' } }))
    expect(some.next).toMatchObject({ kind: 'bank_file', date: '2025-12-31' })
    expect(some.job).toMatchObject({ kind: 'deadline', task: 'vat' })
    expect(some.job?.how[0]).toContain('Declare the periods that ended before it')
    const later = await run(facts({ setup: behind, vatUnfiled: { count: 3, oldestEnd: '2026-03-31' } }))
    expect(later.job).toMatchObject({ kind: 'deadline', task: 'vat' })
    expect(later.job?.how[0]).toContain('ask the person once for the bank\'s file from that day')
    // A bank a few days behind asks for no file: the VAT job goes on, told the bank's last day.
    const recent = await run(facts({ setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2026-12-20' }, vatUnfiled: { count: 1, oldestEnd: '2026-12-31' } }))
    expect(recent.job).toMatchObject({ kind: 'deadline', task: 'vat' })
    expect(recent.job?.how[0]).toContain('stop before 2026-12-21')
  })

  it('counts the AI as connected: a person who has not connected one is never asked to, by their AI', async () => {
    const task = await run(facts({ counts: { book_transaction: 1 }, setup: { open: true, booksIn: true, bankIn: true } }))
    expect(task.next.kind).toBe('book')
    expect(task.books.join(' ')).not.toContain('Koppla din AI')
  })

  it('ends with one list of what waits for the person\'s yes, with the ids one approval takes', async () => {
    const task = await run(facts({ counts: { pending_operations: 2, book_transaction: 2 } }), [
      { operation_type: 'categorize_transaction', params: { transaction_id: 't1' } },
      { operation_type: 'categorize_transaction', params: { transaction_id: 't2' } },
    ])
    expect(task.waiting?.count).toBe(2)
    expect(task.waiting?.lines.flatMap((line) => line.operation_ids)).toEqual(['op-0', 'op-1'])
    expect(task.waiting?.app_url).toMatch(/\/pending$/)
    expect(task.instructions[1]).toContain('`waiting.lines` of that last answer')
    const none = await run(facts({ counts: { book_transaction: 2 } }))
    expect(none.waiting).toBeUndefined()
  })

  it('says the person\'s thing first, then gives the AI its own job', async () => {
    const task = await run(facts({ counts: { pending_operations: 3, book_transaction: 2 } }))
    expect(task.next).toMatchObject({ kind: 'approve', who: 'you', count: 3 })
    expect(task.job).toMatchObject({ kind: 'book' })
    expect(task.goal).toContain('End with one message that starts with what only the person can do (next).')
    expect(task.instructions).toContain(PERSON_FIRST_INSTRUCTION)
    expect(task.person.map((p) => p.kind)).toEqual(['approve'])
    expect(task.person[0].decides).toEqual(['Ja eller nej till varje förslag.'])
    expect(task.next.app_url).toMatch(/\/pending$/)
  })

  it('tells the AI which step of the year-end to do now, and what is open in it', async () => {
    const open = new Set(['bank_signed', 'accruals_posted'])
    const items = BOKSLUT_CHECKLIST.map((def) => {
      const state = open.has(def.key) ? ('open' as const) : ('done' as const)
      // The system judges bank_signed itself; accruals_posted waits for a person's tick.
      return { ...def, auto_state: def.auto ? state : null, stored_state: def.auto ? null : state, effective_state: state, note: null, done_by: null, done_at: null }
    })
    vi.mocked(buildBokslutChecklist).mockResolvedValue({ period: { id: 'p1', name: 'Räkenskapsår 2025', period_start: '2025-01-01', period_end: '2025-12-31' }, items, summary: { total: items.length, done: 0, not_applicable: 0, open: 2 } })
    const task = await run(facts({ yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' } }))
    expect(task.year_end?.now).toBe('preflight')
    expect(task.job?.how[0]).toContain('"Kolla böckerna"')
    expect(task.job?.how[0]).toContain('Bankkonton avstämda')
    expect(task.job?.check[0]).toBe(OWNER_STEP_GUIDE.preflight.check[0])
    // A tick only the person can make is named once, and never holds the year-end.
    expect(task.job?.how.at(-1)).toContain('Periodiseringar bokförda')
  })

  it('works the judgement steps in order once the system finds nothing open, so asking again never loops', async () => {
    const items = BOKSLUT_CHECKLIST.map((def) => ({ ...def, auto_state: null, stored_state: null, effective_state: def.auto ? ('done' as const) : ('open' as const), note: null, done_by: null, done_at: null }))
    vi.mocked(buildBokslutChecklist).mockResolvedValue({ period: { id: 'p1', name: 'Räkenskapsår 2025', period_start: '2025-01-01', period_end: '2025-12-31' }, items, summary: { total: items.length, done: 0, not_applicable: 0, open: 0 } })
    const task = await run(facts({ yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' } }))
    expect(task.year_end?.now).toBeNull()
    expect(task.job?.how[0]).toContain('"Rätt år", "Skatten" and "Titta igenom"')
    // The close's own words reach the AI too: it is never year_end.now.
    expect(task.job?.how.join(' ')).toContain('Stage it only once the year\'s own postings')
    expect(task.job?.check.join(' ')).toContain('shows the year closed and the next one open')
  })

  it('never starts the year-end while something of the person\'s comes first: an empty company starts with the old books and the bank', async () => {
    const year = { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' }
    const empty = await run(facts({ setup: { open: true, booksIn: false, bankIn: false }, yearToClose: year }))
    expect(empty.next.kind).toBe('move_books')
    expect(empty.job).toBeNull()
    expect(empty.goal).toContain('go on to the next one in `person`')
    expect(empty.person.map((p) => p.kind)).toEqual(['move_books', 'bank_file'])
    const waiting = await run(facts({ counts: { pending_operations: 4 }, yearToClose: year }))
    expect(waiting.next.kind).toBe('approve')
    expect(waiting.job).toBeNull()
  })

  it('names the job after a receipt hunt, so the receipts only the person has never hold the year-end', async () => {
    const bundle: AgentBundle = {
      agent: { id: 'kvittojakten', name: 'Kvittojakten' },
      workflow: { slug: 'kvittojakten-claude', version: 1, body: '# Kvittojakten' },
      knowledge: [], industry_sections: [], references: [], company: [], connections: [],
      company_knowledge: { name: 'Exempel AB', org_number: null, facts: [], remembered: [], documents: { total: 0, look_up: [] } },
    } as unknown as AgentBundle
    vi.mocked(loadAgentBundle).mockResolvedValue(bundle)
    const task = await run(facts({ counts: { verifikat_missing_document: 86 }, yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' } }))
    expect(task.job).toMatchObject({ kind: 'receipts', task: 'agent:kvittojakten' })
    // bokföring.ai: the list's job is known, so the agent's "Clarify the objective" never reaches the goal.
    expect(task.goal).not.toContain('Clarify the objective')
    expect(task.then).toMatchObject({ kind: 'year_end', task: 'year-end' })
    expect(task.later).toEqual([])
    expect(task.then?.how.join(' ')).toContain('year-end-close')
    expect(task.instructions).toContain(THEN_INSTRUCTION)
    const alone = await run(facts({ counts: { book_transaction: 3 } }))
    expect(alone.then).toBeNull()
    expect(alone.instructions).not.toContain(THEN_INSTRUCTION)
  })

  it('lists every later job, so a check that waits for a statement only the person has never holds the year-end', async () => {
    vi.mocked(loadAgentBundle).mockResolvedValue({
      agent: { id: 'kvittojakten', name: 'Kvittojakten' }, workflow: { slug: 'kvittojakten-claude', version: 1, body: '#' },
      knowledge: [], industry_sections: [], references: [], company: [], connections: [],
      company_knowledge: { name: 'Exempel AB', org_number: null, facts: [], remembered: [], documents: { total: 0, look_up: [] } },
    } as unknown as AgentBundle)
    const task = await run(facts({ counts: { verifikat_missing_document: 86, reconciliation_due: 1 }, yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' } }))
    expect(task.job?.kind).toBe('receipts')
    expect(task.then?.kind).toBe('reconcile')
    expect(task.later.map((l) => l.kind)).toEqual(['year_end'])
    expect(task.later[0].scope).toEqual({ fiscal_period_id: '9f0e8d7c-1111-4222-8333-444455556666' })
  })

  it('holds the account check and the year-end while rows up to their day still wait to be booked, and not for later rows', async () => {
    const year = { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' }
    vi.mocked(listReconciliationDue).mockResolvedValue({ through: '2026-11-30', account_keys: ['bank:b1'] })
    // Rows of 2025 wait for a yes: neither runs in this "gör nästa".
    openRowsThrough = () => 12
    const open = await run(facts({ counts: { book_transaction: 12, reconciliation_due: 1 }, yearToClose: year }))
    expect(open.job?.kind).toBe('book')
    expect([open.then?.kind, ...open.later.map((l) => l.kind)]).toEqual([undefined])
    expect(open.year_end).toBeUndefined()
    // Only today's rows are open: last month's check and the year go on.
    const today = new Date().toISOString().slice(0, 10)
    openRowsThrough = (day) => (day >= today ? 3 : 0)
    const recent = await run(facts({ counts: { book_transaction: 3, reconciliation_due: 1 }, yearToClose: year }))
    expect([recent.then?.kind, ...recent.later.map((l) => l.kind)]).toEqual(['reconcile', 'year_end'])
    openRowsThrough = () => 0
  })

  // bokföring.ai: the months the account check waits for have no rows while the bank stops long ago.
  it('leaves the account check out while the bank stops long ago, so it never runs on months with no rows', async () => {
    vi.mocked(loadAgentBundle).mockResolvedValue({
      agent: { id: 'kvittojakten', name: 'Kvittojakten' }, workflow: { slug: 'kvittojakten-claude', version: 1, body: '#' },
      knowledge: [], industry_sections: [], references: [], company: [], connections: [],
      company_knowledge: { name: 'Exempel AB', org_number: null, facts: [], remembered: [], documents: { total: 0, look_up: [] } },
    } as unknown as AgentBundle)
    const task = await run(facts({
      counts: { verifikat_missing_document: 86, reconciliation_due: 1 },
      setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2025-12-31', bankLive: false },
      yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' },
    }))
    expect(task.next.kind).toBe('bank_file')
    expect(task.job?.kind).toBe('receipts')
    expect([task.then?.kind, ...task.later.map((l) => l.kind)]).not.toContain('reconcile')
    expect(task.then?.kind).toBe('year_end')

    // With the receipts done, the year-end is the job: the bank file asked for begins after the year.
    const closing = await run(facts({
      counts: { reconciliation_due: 1 },
      setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2025-12-31', bankLive: false },
      yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' },
    }))
    expect(closing.next.kind).toBe('bank_file')
    expect(closing.job).toMatchObject({ kind: 'year_end', task: 'year-end' })
    // A bank that stops inside the year still holds the year-end.
    const inside = await run(facts({
      setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2025-09-30', bankLive: false },
      yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' },
    }))
    expect(inside.job).toBeNull()
  })

  it('runs the year-end on the year that ended, with its period in scope', async () => {
    const task = await run(facts({ yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' } }))
    expect(task.job).toMatchObject({ kind: 'year_end', task: 'year-end' })
    expect(task.scope).toEqual({ fiscal_period_id: '9f0e8d7c-1111-4222-8333-444455556666' })
    expect(task.skills).toContain('year-end-close')
    expect(task.next.say).toContain('31 december 2025')
  })

  it('marks a year the old program closed as closed here too, on the person\'s yes: never a second bokslut, and the bank file never holds it', async () => {
    const year = { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2024-09-01', end: '2025-08-31' }
    vi.mocked(yearsClosableTogether).mockResolvedValue({ ok: true, yearIds: [year.periodId] })
    importedRows = 131
    // The old books are moved in, the bank file is not: marking the old year needs nothing from the bank.
    const task = await run(facts({ setup: { open: true, booksIn: true, bankIn: false }, yearToClose: year }))
    expect(yearsClosableTogether).toHaveBeenCalledWith(expect.anything(), year.periodId)
    expect(task.next.kind).toBe('bank_file')
    expect(task.job).toMatchObject({ kind: 'year_end' })
    expect(task.job?.say).toBe('Året som slutade 31 augusti 2025 stängdes redan i det gamla programmet. Jag markerar det som stängt här också, och du säger ja.')
    expect(task.job?.how.join(' ')).toContain('gnubok_close_fiscal_period_external')
    expect(task.job?.how.join(' ')).toContain('no year-end run')
    // Its own how is the whole job: no task that would start a bokslut, and the old receipts are asked about first.
    expect(task.job).not.toHaveProperty('task')
    expect(task.job?.how.join(' ')).toContain('receipts and invoices for that year are to be linked here')
    expect(task.scope).toEqual({ fiscal_period_id: year.periodId })
    expect(task.skills).not.toContain('year-end-close')
    expect(task.year_end).toBeUndefined()
    expect(buildBokslutChecklist).not.toHaveBeenCalled()
    // Its close staged and waiting for the person's yes: the yes comes first, and it is never staged twice,
    // also not as the job after another one.
    const close = [{ operation_type: 'close_fiscal_period_external', params: { fiscal_period_id: year.periodId } }]
    const waiting = await run(facts({ counts: { pending_operations: 1 }, yearToClose: year }), close)
    expect(waiting.next.kind).toBe('approve')
    expect(waiting.job).toBeNull()
    const waitingBehind = await run(facts({ counts: { pending_operations: 1, book_transaction: 3 }, yearToClose: year }), close)
    expect([waitingBehind.job?.kind, waitingBehind.then?.kind, ...waitingBehind.later.map((l) => l.kind)]).not.toContain('year_end')
    // Something else of the person's waiting holds nothing: the old year needs no yes of theirs but its own.
    const other = await run(facts({ counts: { pending_operations: 1 }, yearToClose: year }), [{ operation_type: 'categorize_transaction', params: { transaction_id: 't1' } }])
    expect(other.next.kind).toBe('approve')
    expect(other.job).toMatchObject({ kind: 'year_end' })
    expect(other.job?.how.join(' ')).toContain('gnubok_close_fiscal_period_external')
    // Behind another job it carries no task either ("call gnubok_get_task with kind task" would start a bokslut).
    const behind = await run(facts({ counts: { book_transaction: 3 }, yearToClose: year }))
    expect(behind.job).toMatchObject({ kind: 'book' })
    expect(behind.then).toMatchObject({ kind: 'year_end' })
    expect(behind.then).not.toHaveProperty('task')
    // A year moved in as a balances-only file of the old program counts as kept there too.
    importedRows = 0
    importedFiles = 1
    const balances = await run(facts({ yearToClose: year }))
    expect(balances.job?.say).toContain('stängdes redan i det gamla programmet')
    importedFiles = 0
    // A year the old program never held (empty, or waiting for its file) is not said to be closed there.
    importedRows = 0
    const empty = await run(facts({ yearToClose: year }))
    expect(empty.job).toMatchObject({ kind: 'year_end', task: 'year-end' })
    expect(empty.job?.say).toContain('är inte stängt än')
    // Before the old books are in, nothing is asked about them.
    importedRows = 131
    vi.mocked(yearsClosableTogether).mockClear()
    const before = await run(facts({ setup: { open: true, booksIn: false, bankIn: false }, yearToClose: year }))
    expect(before.next.kind).toBe('move_books')
    expect(before.job).toBeNull()
    expect(yearsClosableTogether).not.toHaveBeenCalled()
    // A year kept here, or the latest one without proof, is closed by its own bokslut as before.
    vi.mocked(yearsClosableTogether).mockResolvedValue({ ok: true, yearIds: [] })
    const own = await run(facts({ yearToClose: year }))
    expect(own.job).toMatchObject({ kind: 'year_end', task: 'year-end' })
    expect(own.job?.say).toContain('är inte stängt än')
    expect(own.skills).toContain('year-end-close')
  })

  it('hands the annual report of the closed year to its own skill, with that year in scope', async () => {
    vi.mocked(loadCatalogSkill).mockResolvedValue({ slug: 'arsredovisning', name: 'Årsredovisning', tier: 'workflow', body: '', active: true } as never)
    const task = await run(facts({ yearToFile: { periodId: '7a6b5c4d-1111-4222-8333-444455556666', due: '2026-07-31' } } as never))
    expect(task.job).toMatchObject({ kind: 'annual_report', task: 'skill:arsredovisning' })
    expect(task.scope).toEqual({ fiscal_period_id: '7a6b5c4d-1111-4222-8333-444455556666' })
    expect(task.skills).toContain('arsredovisning')
    expect(loadCatalogSkill).toHaveBeenCalledWith(expect.anything(), COMPANY, 'arsredovisning')
  })

  it('says what is left of a locked annual report as the person\'s, by its newest version', async () => {
    vi.mocked(loadCatalogSkill).mockResolvedValue({ slug: 'arsredovisning', name: 'Årsredovisning', tier: 'workflow', body: '', active: true } as never)
    const filing = { yearToFile: { periodId: '7a6b5c4d-1111-4222-8333-444455556666', due: '2027-03-31' } }
    reportStatus = 'ready_for_signature'
    const locked = await run(facts(filing as never))
    expect(locked.job?.say).toBe('Årsredovisningen är klar. Nu skriver styrelsen under den. Den ska in till Bolagsverket senast 31 mars 2027.')
    reportStatus = 'signed'
    expect((await run(facts(filing as never))).job?.say).toMatch(/^Årsredovisningen är underskriven\. Nu beslutar årsstämman om den/)
    // Sent in, a step left at Bolagsverket: said as such, never "Jag gör den klar".
    reportStatus = 'filed'
    expect((await run(facts(filing as never))).job?.say).toBe('Årsredovisningen är inskickad till Bolagsverket, men ett steg återstår där innan den är klar. Jag säger vilket, och vem som gör det.')
    reportStatus = null
    expect((await run(facts(filing as never))).job?.say).toMatch(/^Bokslutet är klart\. Årsredovisningen ska in till Bolagsverket senast 31 mars 2027\. Jag gör den klar/)
  })

  it('runs the month\'s salaries with the month in scope', async () => {
    const task = await run(facts({ payroll: { employees: 1, payday: '2026-12-23', month: '2026-12' } } as never))
    expect(task.job).toMatchObject({ kind: 'payroll', task: 'payroll' })
    expect(task.scope).toEqual({ date_from: '2026-12-01', date_to: '2026-12-31' })
    expect(task.next.say).toBe('Lönerna för december, som ska betalas ut 23 december 2026, är inte klara för en anställd. Jag räknar ut dem, och du godkänner och betalar ut dem.')
  })

  it('never declares VAT or closes a year before the books and the bank have come in: the person\'s step comes first', async () => {
    const empty = await run(facts({
      setup: { open: true, booksIn: false, bankIn: false },
      vatUnfiled: { count: 4, oldestEnd: '2025-03-31' },
      yearToClose: { periodId: '9f0e8d7c-1111-4222-8333-444455556666', start: '2025-01-01', end: '2025-12-31' },
    } as never))
    expect(empty.next.kind).toBe('move_books')
    expect(empty.job).toBeNull()
    expect(empty.books.join(' ')).toContain('Momsen för 4 perioder')
    // Once the bank is in, the VAT is the AI's job.
    const withBank = await run(facts({ setup: { open: false, booksIn: true, bankIn: true }, vatUnfiled: { count: 4, oldestEnd: '2025-03-31' } } as never))
    expect(withBank.job).toMatchObject({ kind: 'deadline', task: 'vat' })
  })

  it('says all is done only when every count was read', async () => {
    const done = await run(facts())
    expect(done.next.kind).toBe('done')
    expect(done.job).toBeNull()
    expect(done.books).toEqual(['Allt är gjort just nu.'])
    const unread = await run(facts({ incomplete: true }))
    expect(unread.next.kind).toBe('not_read')
    expect(unread.books[0]).not.toContain('gjort')
  })

  it('needs the signed-in person', async () => {
    vi.mocked(readNextThingFacts).mockResolvedValue(facts())
    await expect(getAccountingTask({ kind: 'next' }, COMPANY, db() as never, {})).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})

describe('what the AI is told about each thing', () => {
  const thing = (kind: NextThing['kind'], over: Partial<NextThing> = {}): NextThing => ({
    kind, who: 'you', count: 2, href: '/', task: null, date: '2027-02-12', title: 'Momsdeklaration', periodId: null, ...over,
  })

  it('has words for every kind on the list', () => {
    for (const kind of NEXT_THING_ORDER) {
      const say = NEXT_JOB_GUIDES[kind].say(thing(kind))
      expect(say.length, kind).toBeGreaterThan(10)
      // Plain words, whole: never cut, never the bookkeeper's terms.
      expect(say, kind).not.toMatch(/…|\.\.\.|verifikat|kontera|underlag|pending/i)
    }
  })

  it('names every tool that is not in tools/list with the bridge that reaches it, once a line', () => {
    const reach = (name: string) => (name === 'gnubok_mark_vat_period_filed' ? 'stage_tool' : name === 'gnubok_list_vat_filings' ? 'call_tool' : null)
    expect(
      withBridges(
        [
          'Record it with gnubok_mark_vat_period_filed, then gnubok_list_vat_filings shows it; gnubok_mark_vat_period_filed again for the next.',
          'Stage gnubok_mark_vat_period_filed for the period, through gnubok_stage_tool.',
          'Read gnubok_get_vat_report.',
        ],
        reach,
      ),
    ).toEqual([
      'Record it with gnubok_mark_vat_period_filed (through gnubok_stage_tool), then gnubok_list_vat_filings (through gnubok_call_tool) shows it; gnubok_mark_vat_period_filed again for the next.',
      'Stage gnubok_mark_vat_period_filed for the period, through gnubok_stage_tool.',
      'Read gnubok_get_vat_report.',
    ])
  })

  it('reaches every tool the guides name: listed, or through a bridge', () => {
    const byName = new Map(tools.map((t) => [t.name, t]))
    const text = JSON.stringify(Object.values(NEXT_JOB_GUIDES).map((g) => [g.how, g.check])) + JSON.stringify(OWNER_STEP_GUIDE) + JSON.stringify(CLOSED_ELSEWHERE_GUIDE)
    const unlisted = [...new Set(text.match(/gnubok_[a-z_]+/g))].filter((name) => !isDefaultCatalogTool(byName.get(name)!))
    expect(unlisted).toContain('gnubok_mark_vat_period_filed')
    expect(unlisted.filter((name) => guideToolReach(name) === null)).toEqual([])
    expect(guideToolReach('gnubok_mark_vat_period_filed')).toBe('stage_tool')
    expect(guideToolReach('gnubok_list_vat_filings')).toBe('call_tool')
    expect(guideToolReach('gnubok_get_vat_report')).toBeNull()
  })

  it('names the bridges in the answer itself, where get_task passes the reach', async () => {
    vi.mocked(readNextThingFacts).mockResolvedValue(facts({ vatUnfiled: { count: 2, oldestEnd: '2026-06-30' } } as never))
    const task = (await getAccountingTask({ kind: 'next' }, COMPANY, db() as never, { userId: USER, toolReach: guideToolReach })) as NextTask
    expect(task.job).toMatchObject({ kind: 'deadline', task: 'vat' })
    expect(task.job?.how.join(' ')).toContain('gnubok_mark_vat_period_filed (through gnubok_stage_tool)')
  })

  it('names only tools that exist', () => {
    const registry = new Set(tools.map((t) => t.name))
    const text = JSON.stringify(Object.values(NEXT_JOB_GUIDES).map((g) => [g.how, g.check])) + JSON.stringify(OWNER_STEP_GUIDE) + JSON.stringify(CLOSED_ELSEWHERE_GUIDE) + NEXT_LIST_INSTRUCTION + PERSON_FIRST_INSTRUCTION + THEN_INSTRUCTION
    const named = [...new Set(text.match(/gnubok_[a-z_]+/g))]
    expect(named.length).toBeGreaterThan(10)
    expect(named.filter((name) => !registry.has(name))).toEqual([])
  })

  it('names the accounts to check and the day they are signed off through, with how each kind is signed', async () => {
    vi.mocked(listReconciliationDue).mockResolvedValue({ through: '2026-11-30', account_keys: ['bank:b1', 'skattekonto'] })
    const task = await run(facts({ counts: { reconciliation_due: 2 } }))
    expect(task.job).toMatchObject({ kind: 'reconcile' })
    expect(task.job?.say).toBe('Jag kontrollerar att bokföringen stämmer med banken och skattekontot till och med 30 november 2026, och du säger ja.')
    expect(task.job?.how[0]).toBe('The accounts to sign off now: bank:b1, skattekonto, each through 2026-11-30 (the last day of last month), so the list moves on.')
    expect(task.job?.how.join(' ')).toContain('force and a note')
    // A till or a card among them is no bank: they are "konton".
    expect(NEXT_JOB_GUIDES.reconcile.say(thing('reconcile', { count: 3 }), undefined, { reconcileDue: { through: '2026-11-30', accountKeys: ['bank:b1', 'bank:k1', 'skattekonto'], banks: 1 } })).toBe('Jag kontrollerar att bokföringen stämmer med 2 konton och skattekontot till och med 30 november 2026, och du säger ja.')
    // The money accounts unread (banks unknown): the general words, never "kontot" of a plain bank.
    expect(NEXT_JOB_GUIDES.reconcile.say(thing('reconcile', { count: 1 }), undefined, { reconcileDue: { through: '2026-11-30', accountKeys: ['bank:b1'] } })).toBe('Jag kontrollerar att bokföringen stämmer med banken, för ett konto: de ska visa samma saldo.')
    // Without the accounts read, the words stay general and never say "båda" of more than two.
    expect(NEXT_JOB_GUIDES.reconcile.say(thing('reconcile', { count: 3 }))).toBe('Jag kontrollerar att bokföringen stämmer med banken, för 3 konton: de ska visa samma saldo.')
  })

  it('says the unfiled VAT periods as one stretch of months, as Hem does', () => {
    const vat = thing('deadline', { who: 'ai', count: 4, date: '2025-09-30' })
    const quarters = { periodType: 'quarterly' as const, start: '2025-07-01', end: '2026-06-30' }
    expect(NEXT_JOB_GUIDES.deadline.say(vat, undefined, { vatSpan: quarters })).toMatch(/^Momsen för juli 2025 till juni 2026 är inte inlämnad här\. Jag frågar dig först om de redan är inlämnade/)
    expect(vatSpanWords({ periodType: 'monthly', start: '2026-01-01', end: '2026-11-30' }, '2026-12-26')).toBe('januari till november')
    expect(vatSpanWords({ periodType: 'quarterly', start: '2025-07-01', end: '2025-09-30' }, '2026-12-26')).toBe('juli till september 2025')
    expect(vatSpanWords({ periodType: 'monthly', start: '2026-11-01', end: '2026-11-30' }, '2026-12-26')).toBe('november')
    // A yearly period, or no stretch read: the count is said as before.
    expect(vatSpanWords({ periodType: 'yearly', start: '2025-01-01', end: '2025-12-31' }, '2026-12-26')).toBeNull()
    expect(NEXT_JOB_GUIDES.deadline.say(vat)).toMatch(/^Momsen för 4 perioder som är slut är inte inlämnad här\. Den första slutade 30 september 2025\./)
  })

  it('says the app\'s own questions as questions, never as bookings waiting', () => {
    expect(NEXT_JOB_GUIDES.approve.say(thing('approve', { count: 3 }), {}, { appQuestions: 3 })).toBe('3 frågor från Bokföring.ai väntar på ditt svar.')
    expect(NEXT_JOB_GUIDES.approve.say(thing('approve', { count: 1 }), {}, { appQuestions: 1 })).toBe('En fråga från Bokföring.ai väntar på ditt svar.')
    expect(NEXT_JOB_GUIDES.approve.say(thing('approve', { count: 3 }), {}, { appQuestions: 1 })).toBe('2 förslag och en fråga väntar på ditt ja. Inget bokförs förrän du säger ja.')
    expect(NEXT_JOB_GUIDES.approve.say(thing('approve', { count: 2 }))).toBe('2 förslag väntar på ditt ja. Inget bokförs förrän du säger ja.')
  })

  it('says one and many, and a date as a person says it', () => {
    expect(NEXT_JOB_GUIDES.approve.say(thing('approve', { count: 1 }))).toBe('Ett förslag väntar på ditt ja. Inget bokförs förrän du säger ja.')
    expect(NEXT_JOB_GUIDES.receipts.say(thing('receipts', { count: 4 }))).toBe('4 bokförda rader saknar kvitto. Jag letar efter kvittona.')
    // bokföring.ai: a deadline whose day has passed is said as late.
    expect(NEXT_JOB_GUIDES.deadline.say(thing('deadline', { who: 'ai', count: null, date: '2020-02-12' }))).toBe('Momsen skulle ha varit inne 12 februari 2020, så den är sen. Jag gör i ordning momsdeklarationen nu, och du skickar in den.')
    expect(NEXT_JOB_GUIDES.deadline.say(thing('deadline', { count: null, date: '2020-02-12', title: 'Arbetsgivardeklaration januari' }))).toBe('Arbetsgivardeklaration januari. Det skulle ha varit gjort 12 februari 2020.')
    // A title that is an order reads as one, as Hem says it.
    expect(NEXT_JOB_GUIDES.deadline.say(thing('deadline', { count: null, date: '2026-12-19', title: 'Anmäl verklig huvudman till Bolagsverket' }))).toBe('Anmäl verklig huvudman till Bolagsverket. Det skulle ha varit gjort 19 december 2026.')
    // bokföring.ai: a bank that cannot be connected here is never offered.
    expect(NEXT_JOB_GUIDES.bank_file.say(thing('bank_file', { date: null }), undefined, { bank: false })).toBe('Inga bankrader har kommit in än. Ladda upp en fil med kontoutdraget från internetbanken.')
    expect(NEXT_JOB_GUIDES.bank_file.say(thing('bank_file', { date: '2026-01-29' }), undefined, { bank: false })).toBe('Här finns banken bara till och med 28 januari 2026. Ladda upp kontoutdraget från banken från 29 januari 2026. Har inget hänt på kontot sedan dess? Säg hur mycket som finns på kontot i banken i dag, så jämför jag med bokföringen.')
    expect(NEXT_JOB_GUIDES.bank_file.say(thing('bank_file', { date: null }), undefined, { bank: true })).toContain('Koppla banken')
    expect(spokenDate('2027-02-12')).toBe('12 februari 2027')
    // The books' bank stops long ago: the sentence names how far it reaches, never "no rows yet".
    expect(NEXT_JOB_GUIDES.bank_file.say(thing('bank_file', { date: '2026-01-01' }))).toBe('Här finns banken bara till och med 31 december 2025. Ladda upp kontoutdraget från banken från 1 januari 2026, eller koppla banken. Har inget hänt på kontot sedan dess? Säg hur mycket som finns på kontot i banken i dag, så jämför jag med bokföringen.')
    expect(NEXT_JOB_GUIDES.bank_file.say(thing('bank_file', { date: null }))).toBe('Inga bankrader har kommit in än. Koppla banken, eller ladda upp en fil från banken.')
    // What is to book is named by where it came from, as Hem names it: tax account rows are not bank rows.
    expect(NEXT_JOB_GUIDES.book.say(thing('book', { count: 6 }), { book_skattekonto: 6 })).toBe('6 händelser på skattekontot ska bokföras. Jag förbereder dem, och du säger ja.')
    expect(NEXT_JOB_GUIDES.book.say(thing('book', { count: 4 }), { book_transaction: 2, book_skattekonto: 1, inbox_document: 1 })).toBe('2 rader från banken, en händelse på skattekontot och ett kvitto eller en faktura ska bokföras. Jag förbereder dem, och du säger ja.')
    expect(NEXT_JOB_GUIDES.book.say(thing('book', { count: 3 }))).toBe('3 bankrader och kvitton ska bokföras. Jag förbereder dem, och du säger ja.')
    expect(NEXT_JOB_GUIDES.deadline.say(thing('deadline', { who: 'ai', count: null }))).toBe('Momsen ska vara inne senast 12 februari 2027. Jag gör i ordning momsdeklarationen, och du skickar in den.')
    // VAT periods that are over with no return filed here: never "senast" a day that has passed.
    expect(NEXT_JOB_GUIDES.deadline.say(thing('deadline', { who: 'ai', count: 4, date: '2025-03-31', title: null }))).toBe('Momsen för 4 perioder som är slut är inte inlämnad här. Den första slutade 31 mars 2025. Jag frågar dig först om de redan är inlämnade i ett annat program. Annars gör jag deklarationerna klara, en i taget, och du skickar in dem.')
    expect(NEXT_JOB_GUIDES.deadline.say(thing('deadline', { count: 1, date: '2025-12-31', title: null }))).toBe('Momsen för perioden som slutade 31 december 2025 är inte inlämnad här. Lämna in den på Moms, eller markera den som inlämnad om det redan är gjort.')
  })
})
