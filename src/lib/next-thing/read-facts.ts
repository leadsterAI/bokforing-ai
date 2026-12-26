import type { SupabaseClient } from '@supabase/supabase-js'
import { roleMayWrite } from '@/lib/auth/role-may-write'
import { hasOwnEntry } from '@/lib/bookkeeping/own-entries'
import { whereMigrationImportInPlace } from '@/lib/bookkeeping/sie-import-in-place'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { filterOpenDeadlines } from '@/lib/deadlines/open'
import { BENEFICIAL_OWNER_FILING_URL, BENEFICIAL_OWNER_REMINDER_PREFIX } from '@/lib/bolaget/beneficial-owners'
import { skippedSetupSteps } from '@/lib/onboarding/checklist'
import { pickConnectedAiClient } from '@/lib/onboarding/ai-clients'
import { readAiConnection } from '@/lib/onboarding/ai-clients.server'
import { countOpenQuestions } from '@/lib/questions/app-answer'
import { createServiceClient } from '@/lib/supabase/server'
import { getWorklistCounts } from '@/lib/worklist'
import type { WorklistCounts } from '@/lib/worklist/types'
import { createLogger } from '@/lib/logger'
import type { UserUiState } from '@/types'
import { DEADLINE_SOON_DAYS, type DeadlineWhere, type NextThingFacts } from './next-thing'
import { readPayrollDue } from './payroll-due'
import { readVatStanding } from './vat-standing'
import { readYearToFile } from './annual-standing'
import { readReceiptsWaitingEntries } from './receipts-waiting'

const log = createLogger('next-thing')

/** The tax deadlines a VAT review settles: the AI can prepare those. */
const VAT_DEADLINES = new Set(['moms_monthly', 'moms_quarterly', 'moms_yearly'])

/** The annual report's filing to Bolagsverket, of both forms that file one. */
const ANNUAL_REPORT_DEADLINES = new Set(['arsredovisning', 'arsredovisning_ekonomisk_forening'])

/** The later of two days (YYYY-MM-DD); either may be missing. */
function laterDay(a: string | null, b: string | null): string | null {
  return a && b ? (a > b ? a : b) : (a ?? b)
}

/**
 * The newest day a bank account in use was checked against the bank's own
 * balance with nothing left unexplained; null when none or unread. A sign-off
 * forced past a difference, or one without the statement's balance, proves
 * nothing about rows that never came in.
 */
function provenSignedThrough(
  signoffs: { data: unknown; error: unknown },
  accounts: { data: unknown; error: unknown },
): string | null {
  if (signoffs.error || accounts.error) return null
  const inUse = new Set(((accounts.data ?? []) as { id: string }[]).map((account) => `bank:${account.id}`))
  const rows = (signoffs.data ?? []) as { account_key: string; through_date: string; external_balance: number | null; unexplained_difference: number | null }[]
  const proven = rows.find((row) => inUse.has(row.account_key) && row.external_balance !== null && Number(row.unexplained_difference ?? 0) === 0)
  return proven?.through_date ?? null
}

/** The oldest open deadline past its day that is not VAT (the books count VAT themselves); null when none or unread. */
function overdueOf(read: { data: unknown; error: unknown }): NextThingFacts['overdueDeadline'] {
  if (read.error) return null
  const rows = (read.data ?? []) as DeadlineRow[]
  const row = rows.find((r) => !VAT_DEADLINES.has(String(r.tax_deadline_type ?? '')))
  return row ? { title: row.title, dueDate: row.due_date, annualReport: ANNUAL_REPORT_DEADLINES.has(String(row.tax_deadline_type ?? '')), ...whereOf(row) } : null
}

type DeadlineRow = { id: string; title: string; due_date: string; tax_deadline_type: string | null; source_key: string | null }

/** Which deadline, and the e-service it is done in when the app knows it (the "Anmäl verklig huvudman" reminder: Bolagsverket's). */
function whereOf(row: DeadlineRow): DeadlineWhere {
  return { id: row.id, doneAt: row.source_key?.startsWith(BENEFICIAL_OWNER_REMINDER_PREFIX) ? BENEFICIAL_OWNER_FILING_URL : null }
}

/**
 * Reads what the next thing is picked from (next-thing.ts), counted from the
 * books: the worklist's counts (the menu's own), the open questions, the
 * person's AI, the getting-started state, the next deadline and the oldest
 * ended year not closed. Hem and the MCP answer both call this, so they say
 * the same next thing. Server only. `worklist` lets a page that already reads
 * the counts share them.
 *
 * A read that fails answers in the safe direction: a failed count marks the
 * facts incomplete (never "all done"), a failed AI read counts as connected
 * (never asks a connected person to connect again), a failed setup read as
 * books and bank in (never sends a running company back to the start).
 */
export async function readNextThingFacts(
  supabase: SupabaseClient,
  input: { companyId: string; userId: string; role: string | null; now: Date; worklist?: Promise<WorklistCounts> },
): Promise<NextThingFacts> {
  const { companyId, userId, role, now } = input
  const today = todayIsoStockholm(now)
  const [worklist, openQuestions, ai, settings, preferences, deadline, year, pastDue] = await Promise.all([
    input.worklist ?? getWorklistCounts(supabase, companyId),
    countOpenQuestions(supabase, companyId),
    readAiConnection(createServiceClient(), userId).catch((err: unknown) => {
      log.warn('ai connection unavailable', { userId, error: err instanceof Error ? err.message : String(err) })
      return null
    }),
    supabase
      .from('company_settings')
      .select('initial_setup_completed_at, initial_setup_dismissed_at, initial_setup_path, vat_registered, moms_period, fiscal_year_start_month, entity_type, pays_salaries, salary_pay_day')
      .eq('company_id', companyId)
      .maybeSingle(),
    supabase.from('user_preferences').select('ui_state').eq('user_id', userId).maybeSingle(),
    filterOpenDeadlines(supabase.from('deadlines').select('id, title, due_date, tax_deadline_type, source_key').eq('company_id', companyId))
      .gte('due_date', today)
      .order('due_date', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('fiscal_periods')
      .select('id, period_start, period_end')
      .eq('company_id', companyId)
      .eq('is_closed', false)
      .lt('period_end', today)
      .order('period_end', { ascending: true })
      .limit(1)
      .maybeSingle(),
    // The oldest open deadlines already past their day (an AGI, a tax return): the most urgent of all. VAT is
    // left to the books' own count (vatUnfiled) in code below, so a literal query is read here.
    filterOpenDeadlines(supabase.from('deadlines').select('id, title, due_date, tax_deadline_type, source_key').eq('company_id', companyId))
      .lt('due_date', today)
      .order('due_date', { ascending: true })
      .limit(5),
  ])

  const setupOpen =
    !settings.error && !!settings.data && !settings.data.initial_setup_completed_at && !settings.data.initial_setup_dismissed_at
  // Whether the books and the bank have come in: a failed read counts as in, so a running company is never sent back to the start.
  const [own, imports, rows, newestRow, signoffs, enabledAccounts, live, appQuestions, receiptsWaiting] = await Promise.all([
    hasOwnEntry(supabase, companyId).catch(() => true), // safe: answers "booked", the direction that asks nothing of the person
    whereMigrationImportInPlace(supabase.from('sie_imports').select('id', { count: 'exact', head: true }).eq('company_id', companyId)),
    supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('company_id', companyId),
    // How far the books' bank reaches, and whether a bank sends its rows by itself. A bank file's own date_to is
    // no help: it is its newest row's day, and ahead of the books only when its last rows never came in.
    supabase.from('transactions').select('date').eq('company_id', companyId).order('date', { ascending: false }).limit(1).maybeSingle(),
    // A bank account checked against the bank's own balance through a day (Stäm av), and not opened again: nothing
    // is missing before it, also on an account where nothing happened (no file can say that). Only a check that
    // proves it counts (provenSignedThrough): the balance from the statement given, no difference left, an account
    // still in use.
    supabase
      .from('account_reconciliations')
      .select('account_key, through_date, external_balance, unexplained_difference')
      .eq('company_id', companyId)
      .like('account_key', 'bank:%')
      .is('reopened_at', null)
      .order('through_date', { ascending: false })
      .limit(20),
    supabase.from('cash_accounts').select('id').eq('company_id', companyId).eq('enabled', true),
    supabase.from('bank_connections').select('id', { count: 'exact', head: true }).eq('company_id', companyId).eq('status', 'active'),
    // What the app itself puts on Att godkänna for the person's yes, as many as the page lists (the worklist leaves the
    // app's own out, and its suggestion count stops at three): the rule questions ("Ska Uber bokföras av sig själv?")
    // and a mailed SIE file's import. Not the app's proposals for an inbox document, which the book step counts.
    supabase
      .from('pending_operations')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .eq('status', 'pending')
      .eq('actor_type', 'system')
      .in('operation_type', ['create_grant', 'import_sie']),
    // Receipts that have come in a waiting proposal: not missing (Kvitton counts them under Väntar på ditt ja).
    readReceiptsWaitingEntries(supabase, companyId),
  ])
  const booksIn = own || !!imports.error || (imports.count ?? 0) > 0
  const bankIn = !!rows.error || (rows.count ?? 0) > 0

  // The open years' VAT, from the books: an ended period with no filed return is the person's or the AI's to settle.
  const readVat = async () => {
    if (!settings.data?.vat_registered) return null
    const openYears = await supabase
      .from('fiscal_periods')
      .select('period_start, period_end')
      .eq('company_id', companyId)
      .eq('is_closed', false)
      .lte('period_start', today)
    if (openYears.error) return null
    return readVatStanding(supabase, {
      companyId,
      years: (openYears.data ?? []) as { period_start: string; period_end: string }[],
      today,
      momsPeriod: (settings.data.moms_period ?? null) as 'monthly' | 'quarterly' | 'yearly' | null,
      fiscalYearStartMonth: settings.data.fiscal_year_start_month ?? null,
    })
  }
  // Beside it, the newest year closed here while its annual report is still to hand in.
  const [vat, yearToFile, payroll] = await Promise.all([
    readVat(),
    settings.error ? null : readYearToFile(supabase, { companyId, today, entityType: settings.data?.entity_type }),
    // This month's salaries when their payday is near or past and the run is not booked (payroll-due.ts). A failed read is not read.
    settings.error
      ? null
      : readPayrollDue(supabase, {
          companyId,
          today,
          paysSalaries: settings.data?.pays_salaries === true,
          payDay: (settings.data?.salary_pay_day as number | null | undefined) ?? null,
          soonDays: DEADLINE_SOON_DAYS,
        }).catch((err: unknown) => {
          log.warn('payroll due unavailable', { companyId, error: err instanceof Error ? err.message : String(err) })
          return undefined
        }),
  ])

  const uiState = (preferences.data?.ui_state as UserUiState | null | undefined) ?? null
  return {
    counts: worklist.counts,
    // A failed read of the salaries or of the year to file (undefined) is never read as nothing to do.
    incomplete: worklist.incomplete === true || !!deadline.error || !!year.error || payroll === undefined || yearToFile === undefined,
    openQuestions,
    appQuestions: appQuestions.error ? undefined : (appQuestions.count ?? 0),
    receiptsWaiting: receiptsWaiting.size,
    ai: {
      connected: ai ? ai.connected : true,
      client: ai ? pickConnectedAiClient(ai.clients) : null,
      skipped: skippedSetupSteps(uiState, companyId).includes('claude'),
    },
    setup: {
      open: setupOpen,
      booksIn,
      bankIn,
      fresh: settings.data?.initial_setup_path === 'fresh',
      // A failed read says nothing is behind (null), or that a bank is connected: never asks for a statement from a guess.
      bankThrough: newestRow.error
        ? null
        : laterDay((newestRow.data as { date?: string } | null)?.date ?? null, provenSignedThrough(signoffs, enabledAccounts)),
      bankLive: !!live.error || (live.count ?? 0) > 0,
    },
    nextDeadline:
      deadline.data && !deadline.error
        ? {
            title: deadline.data.title,
            dueDate: deadline.data.due_date,
            vat: VAT_DEADLINES.has(String(deadline.data.tax_deadline_type ?? '')),
            annualReport: ANNUAL_REPORT_DEADLINES.has(String(deadline.data.tax_deadline_type ?? '')),
            ...whereOf(deadline.data as DeadlineRow),
          }
        : null,
    yearToClose:
      year.data && !year.error ? { periodId: year.data.id, start: year.data.period_start, end: year.data.period_end } : null,
    overdueDeadline: overdueOf(pastDue),
    canWrite: roleMayWrite(role),
    today,
    vatUnfiled: vat && vat.unfiled > 0 && vat.oldestUnfiledEnd ? { count: vat.unfiled, oldestEnd: vat.oldestUnfiledEnd, span: vat.unfiledSpan } : null,
    yearToFile: yearToFile ?? null,
    payroll: payroll ?? null,
  }
}
