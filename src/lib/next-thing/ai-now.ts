import type { SupabaseClient } from '@supabase/supabase-js'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { createServiceClient } from '@/lib/supabase/server'
import { createLogger } from '@/lib/logger'
import { credentialActor } from '@/lib/auth/api-keys'
import { API_KEY_CONNECTED_DAYS } from '@/lib/onboarding/ai-clients.server'
import { plainFactsOf } from '@/components/pending-operations/plain-facts'
import { categorizeTitleShown } from '@/lib/pending-operations/categorize-title'
import { isLedgerCurrency } from '@/lib/bookkeeping/currency-utils'

/**
 * What the person's own AI is doing in the books, or has just done, for Hem's
 * live line (components/dashboard/HemAiNow.tsx): read off what the app
 * already records, the AI's key (when it last called) and its proposals
 * (pending_operations by an agent). Nothing is guessed: an AI that only read
 * something has called, and has prepared nothing.
 */

/** A call this recent means the AI is at work now. */
export const WORKING_MINUTES = 3

/** How far back the last work is named ("senast den 23 december"). */
export const IDLE_DAYS = 28

/** Who an AI is in pending_operations.actor_type. */
const AI_ACTORS = ['mcp_oauth', 'api_key']

const PROPOSALS_READ = 300

/** How far back the AI's newest write names what it is doing now. */
export const DOING_MINUTES = 10

/** What the AI is doing while it works, from its newest write (audit_log) or proposal. */
export type AiDoing = 'preparing' | 'booking' | 'receipts' | 'bills' | 'closing' | 'annual_report' | 'tax_account' | 'payroll' | 'rules' | 'reading'

/** The tables an AI's write lands in, as what it is doing; any other (settings, accounts, suppliers) says nothing. */
const DOING_OF_TABLE: Readonly<Record<string, AiDoing>> = {
  journal_entries: 'booking',
  journal_entry_lines: 'booking',
  document_attachments: 'receipts',
  supplier_invoices: 'bills',
  fiscal_periods: 'closing',
  annual_report_profiles: 'annual_report',
  annual_report_versions: 'annual_report',
  arsredovisning_signature_requests: 'annual_report',
  skattekonto_transactions: 'tax_account',
  employees: 'payroll',
  salary_runs: 'payroll',
  categorization_templates: 'rules',
}

/**
 * What the AI is doing now, while it works: its newest write in the last
 * DOING_MINUTES that says something, or a proposal it made then, whichever is
 * newer. With no write at all it has only read; with writes that say nothing,
 * null. Pure.
 */
export function doingOf(
  writes: readonly { table_name: string; created_at: string }[],
  newestProposalAt: string | null,
  now: Date,
): AiDoing | null {
  const since = now.getTime() - DOING_MINUTES * 60_000
  const recent = writes.filter((row) => Date.parse(row.created_at) >= since)
  const write = recent.find((row) => DOING_OF_TABLE[row.table_name])
  const proposalAt = newestProposalAt && Date.parse(newestProposalAt) >= since ? Date.parse(newestProposalAt) : null
  if (write && (proposalAt === null || Date.parse(write.created_at) >= proposalAt)) return DOING_OF_TABLE[write.table_name]
  if (proposalAt !== null) return 'preparing'
  // It writes, but nothing it writes says what (its settings, the chart): nothing said, rather than "it reads".
  return recent.length > 0 ? null : 'reading'
}

/** The newest proposals read for their names, and how many names the line says. */
const NAMES_READ = 12
const NAMES_SHOWN = 3

const log = createLogger('ai-now')

export interface AiNow {
  /** Any key of this person for this company; false: no AI to show. */
  connected: boolean
  /** The AI called within WORKING_MINUTES. */
  working: boolean
  /** When it last called (ISO), null when never. */
  lastCallAt: string | null
  /** Its proposals today in Stockholm, or, when none, on the last day it made any (within IDLE_DAYS). */
  prepared: number
  /** Of those, how many the person has approved (booked) and turned down. */
  approved: number
  rejected: number
  /** Of those, how many were booked by themselves, under one of the company's rules: nobody approved them. */
  byRule: number
  /** When the newest of them came (ISO), null when there are none. */
  newestAt: string | null
  /** The day those proposals are of (YYYY-MM-DD, Stockholm); null when there are none. */
  day: string | null
  /** The AI's proposals that wait for the person, of any age. */
  waiting: number
  /**
   * The newest of that day's proposals by who they concern, as the approve page
   * names them (plain-facts.ts): newest first, each name once, at most three,
   * with the kronor paid where the proposal says so.
   */
  latest: { who: string; paid: number | null; /** How many of the rows read carry this name. */ rows: number }[]
  /** What it is doing while it works (doingOf); null when it is not at work now. */
  doing: AiDoing | null
}

const NOTHING: AiNow = { connected: false, working: false, lastCallAt: null, prepared: 0, approved: 0, rejected: 0, byRule: 0, newestAt: null, day: null, waiting: 0, latest: [], doing: null }

export type NamedRow = { operation_type: string; preview_data: unknown; params: unknown; title: string | null; created_at: string }

/**
 * Proposals by who they concern, as the approve page names them: in the rows'
 * order, each name once, at most `max`, each with how many of the rows carry
 * it, so "med flera" or "och 3 till" is said only for rows that are not named.
 * Pure.
 */
export function namedProposals(rows: readonly NamedRow[], max: number = NAMES_SHOWN): AiNow['latest'] {
  const out: AiNow['latest'] = []
  const byName = new Map<string, AiNow['latest'][number]>()
  for (const row of rows) {
    // The title as the approve page shows it (useProposalTitle): a categorisation's without its raw amount.
    const title = row.operation_type === 'categorize_transaction' ? categorizeTitleShown(row.title ?? '') : (row.title ?? '')
    const facts = plainFactsOf(row as Parameters<typeof plainFactsOf>[0], title)
    const who = facts.who?.trim()
    if (!who) continue
    const kept = byName.get(who.toLocaleLowerCase('sv'))
    if (kept) {
      kept.rows += 1
      continue
    }
    if (out.length === max) continue
    const named = { who, paid: facts.paid && isLedgerCurrency(facts.paid.currency) ? facts.paid.value : null, rows: 1 }
    byName.set(who.toLocaleLowerCase('sv'), named)
    out.push(named)
  }
  return out
}

/** The day's newest proposals by who they concern (each name once, at most three). Rows newest first. Pure. */
export function namedLatest(rows: readonly NamedRow[], day: string | null): AiNow['latest'] {
  if (!day) return []
  return namedProposals(rows.filter((row) => todayIsoStockholm(new Date(row.created_at)) === day))
}

/** Sums the AI's proposals of its newest day (Stockholm): today when it worked today. Rows newest first. Pure. */
export function summarizeAiWork(
  rows: readonly { status: string; created_at: string; grant?: unknown }[],
): Pick<AiNow, 'prepared' | 'approved' | 'rejected' | 'byRule' | 'newestAt' | 'day'> {
  const newest = rows[0]?.created_at ?? null
  if (!newest) return { prepared: 0, approved: 0, rejected: 0, byRule: 0, newestAt: null, day: null }
  const day = todayIsoStockholm(new Date(newest))
  const shown = rows.filter((row) => todayIsoStockholm(new Date(row.created_at)) === day)
  // A commit under a company rule carries its grant (approver.ts approvalOf): booked by itself, not approved.
  const byRule = (row: { status: string; grant?: unknown }) => row.status === 'committed' && !!row.grant && typeof row.grant === 'object'
  return {
    prepared: shown.length,
    approved: shown.filter((row) => row.status === 'committed' && !byRule(row)).length,
    rejected: shown.filter((row) => row.status === 'rejected').length,
    byRule: shown.filter(byRule).length,
    newestAt: newest,
    day,
  }
}

/**
 * Reads it for one person in one company. A failed read shows nothing (the
 * line is left out) rather than a wrong "has done nothing". Server only.
 */
export async function readAiNow(supabase: SupabaseClient, input: { companyId: string; userId: string; now: Date }): Promise<AiNow | null> {
  const { companyId, userId, now } = input
  const idleFrom = new Date(now.getTime() - IDLE_DAYS * 86_400_000).toISOString()
  // Service role for the keys: a key minted before the company existed has no company_id,
  // and api_keys' policy hides it from the person's own client (hem-reads.ts readHemAiConnection).
  const doingFrom = new Date(now.getTime() - DOING_MINUTES * 60_000).toISOString()
  const [keys, proposals, waiting, named, writes] = await Promise.all([
    // This company's keys and the ones minted before any company (company_id null): kept below, a literal select here.
    createServiceClient()
      .from('api_keys')
      .select('last_used_at, company_id, name, client, scopes, service_account_id')
      .eq('user_id', userId)
      .is('revoked_at', null),
    supabase
      .from('pending_operations')
      .select('status, created_at, grant:result_data->grant')
      .eq('company_id', companyId)
      .in('actor_type', AI_ACTORS)
      .gte('created_at', idleFrom)
      .order('created_at', { ascending: false })
      .limit(PROPOSALS_READ),
    supabase
      .from('pending_operations')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .in('actor_type', AI_ACTORS)
      .eq('status', 'pending'),
    // The newest few with what names them; a failed read only leaves the names out.
    supabase
      .from('pending_operations')
      .select('operation_type, preview_data, params, title, created_at')
      .eq('company_id', companyId)
      .in('actor_type', AI_ACTORS)
      .gte('created_at', idleFrom)
      .order('created_at', { ascending: false })
      .limit(NAMES_READ),
    // The AI's newest writes, for what it is doing now; a failed read says it reads.
    supabase
      .from('audit_log')
      .select('table_name, created_at')
      .eq('company_id', companyId)
      .in('actor_type', AI_ACTORS)
      .gte('created_at', doingFrom)
      .order('created_at', { ascending: false })
      .limit(20),
  ])
  if (keys.error || proposals.error || waiting.error) {
    log.warn('what the AI is doing could not be read', {
      companyId,
      error: keys.error?.message ?? proposals.error?.message ?? waiting.error?.message,
    })
    return null
  }
  // Only a key that counts as the person's AI where Hem asks (ai-clients.server.ts readAiConnection): the OAuth
  // connector's, or one of their own with the agent's scope that has called lately. A REST integration's never.
  const usedSince = now.getTime() - API_KEY_CONNECTED_DAYS * 86_400_000
  type KeyRow = { last_used_at: string | null; company_id: string | null; name: string | null; client: string | null; scopes: string[] | null; service_account_id: string | null }
  // Who the key acts as, read the one way the app reads it (api-keys.ts credentialActor).
  const actsAs = (row: KeyRow) =>
    credentialActor({ apiKeyName: row.name ?? undefined, client: row.client, serviceAccount: row.service_account_id ? { id: row.service_account_id, name: '' } : null }).type
  const keyRows = ((keys.data ?? []) as KeyRow[]).filter((row) => {
    if (row.company_id !== companyId && row.company_id !== null) return false
    const type = actsAs(row)
    if (type === 'mcp_oauth') return true
    return type === 'api_key' && (row.scopes ?? []).includes('agent:read') && !!row.last_used_at && Date.parse(row.last_used_at) >= usedSince
  })
  if (keyRows.length === 0) return NOTHING
  const lastCallAt = keyRows.map((row) => row.last_used_at).filter((at): at is string => !!at).sort().at(-1) ?? null
  const working = !!lastCallAt && now.getTime() - Date.parse(lastCallAt) <= WORKING_MINUTES * 60_000
  const work = summarizeAiWork((proposals.data ?? []) as { status: string; created_at: string; grant?: unknown }[])
  return {
    connected: true,
    working,
    lastCallAt,
    ...work,
    waiting: waiting.count ?? 0,
    latest: named.error ? [] : namedLatest((named.data ?? []) as NamedRow[], work.day),
    doing: working ? doingOf(writes.error ? [] : ((writes.data ?? []) as { table_name: string; created_at: string }[]), work.newestAt, now) : null,
  }
}
