import type { SupabaseClient } from '@supabase/supabase-js'
import { plainFactsOf, type PlainSubject } from '@/components/pending-operations/plain-facts'
import { ONE_ROW_PER_KIND } from '@/components/pending-operations/seller-groups'
import { approvesInReview, complianceWarningOf } from '@/components/pending-operations/vocabulary'
import { missingFields } from '@/components/pending-operations/review-model'
import { cannotBeUndone, requiresWebApproval } from '@/lib/pending-operations/risk-tiers'
import { DAILY_BATCH_TYPES_FILTER } from '@/lib/pending-operations/daily-batches'
import { categorizeTitleShown } from '@/lib/pending-operations/categorize-title'
import { isLedgerCurrency } from '@/lib/bookkeeping/currency-utils'
import { spokenDate, spokenMonth, spokenPeriod } from '@/lib/dates/spoken'
import { formatKronor } from '@/lib/utils'

/**
 * bokföring.ai: what waits for the person's yes, as the one list a "gör nästa" ends with (lead, 26 Dec:
 * "end with one list to say yes to, not one job per message"). The same seller booked the same way is one
 * line, as Att godkänna shows it ("Telia, 12 betalningar, 4 788 kr"), with the ids one approval call
 * takes. A proposal that cannot be undone stands alone (its own yes, confirmed), and the app's own
 * question whether a seller is booked by itself is the person's press: the AI never approves it.
 */
export interface WaitingLine {
  /** The line as the person reads it, in plain Swedish. */
  say: string
  /** Oldest staged first, as the approval commits them. */
  operation_ids: string[]
  /** The proposal's kind (operation_type): what a line that is no booking does (send_invoice e-mails the customer). */
  kind: string
  /**
   * Stands by itself, as on Att godkänna: one that cannot be undone, changes a setting, carries a warning or
   * lacks a field. Said with its `note`, approved by itself (confirmed when it is high risk).
   */
  alone?: true
  /** Approving it cannot be taken back ("kan inte ångras"). */
  final?: true
  /** What the person must hear before a yes: the proposal's own warning, in its words. */
  note?: string
  /** Only the person approves it, in Bokföring.ai (app_url): the AI cannot. */
  in_app?: true
  /** The app's own question ("Ska Telia bokföras av sig själv?"): a yes is the person's press on Att godkänna. */
  question?: true
}

export interface WaitingList {
  /** Every proposal and question that waits, read or not. */
  count: number
  lines: WaitingLine[]
  /** Waiting ones past the rows read (READ_AT_MOST): on Att godkänna, not in `lines`. */
  more: number
}

export type WaitingRow = {
  id: string
  operation_type: string
  title: string | null
  /** The title's key and values: names the account a sign-off is about ("Aktiekapital"). */
  title_i18n?: unknown
  preview_data: unknown
  params: unknown
  risk_level: string | null
  actor_type: string | null
  created_at: string
  /** pending: what Att godkänna lists (missingFields reads it). */
  status?: string
}

/** The app's own proposals Hem counts on Att godkänna (read-facts appQuestions); its other suggestions have their own rows. */
const APP_QUESTION_TYPES: ReadonlySet<string> = new Set(['create_grant', 'import_sie'])

/** What the person must hear of a proposal's own warning, in plain words; null when it has none. */
function warningOf(row: WaitingRow): string | null {
  const data = row.preview_data && typeof row.preview_data === 'object' ? (row.preview_data as Record<string, unknown>) : null
  const warning = complianceWarningOf({ operation_type: row.operation_type, preview_data: data })
  if (warning) {
    if (warning.kind === 'vat' || warning.kind === 'note') return warning.text
    if (warning.kind === 'missing_underlag') return 'Kvittot eller underlaget saknas.'
    if (warning.kind === 'salary_unpaid') return 'Lönen är inte utbetald än.'
  }
  const missing = missingFields({ operation_type: row.operation_type, preview_data: row.preview_data, status: row.status ?? 'pending' } as Parameters<typeof missingFields>[0])
  return missing.length > 0 ? 'Det saknas uppgifter, som syns på Att godkänna.' : null
}

/** As many as one answer says: Att godkänna holds the rest. */
export const READ_AT_MOST = 300

/** What a group's count counts, as Att godkänna says it (messages pending.group_count, sv; a test keeps them equal). */
export const GROUP_COUNT_WORDS: Readonly<Record<string, string>> = {
  expense_travel: 'resor',
  categorize_transaction: 'betalningar',
  create_invoice: 'fakturor',
  create_voucher: 'bokföringar',
  match_transaction_invoice: 'betalningar',
}
const OTHER_COUNT_WORD = 'förslag'

/** A new customer or supplier, one or several: "Ny kund", "3 nya kunder". */
const RECORD_WORDS: Readonly<Record<string, { one: string; many: string }>> = {
  create_customer: { one: 'Ny kund', many: 'nya kunder' },
  create_supplier: { one: 'Ny leverantör', many: 'nya leverantörer' },
}

const NAMES_SHOWN = 3

function titleShown(row: WaitingRow): string {
  const title = (row.title ?? '').trim()
  // As the approve page shows it (useProposalTitle): a categorisation's without its raw amount.
  return row.operation_type === 'categorize_transaction' ? categorizeTitleShown(title) : title
}

function factsOf(row: WaitingRow) {
  return plainFactsOf(row as Parameters<typeof plainFactsOf>[0], titleShown(row))
}

/** Who a proposal is about, as Att godkänna names it, as a key (lower case); null when it names no one. */
export function proposalWhoKey(row: Pick<WaitingRow, 'operation_type' | 'title' | 'preview_data' | 'params'>): string | null {
  const who = plainFactsOf(row as Parameters<typeof plainFactsOf>[0], titleShown(row as WaitingRow)).who?.trim()
  return who ? who.toLocaleLowerCase('sv-SE') : null
}

function kronorOf(rows: readonly WaitingRow[]): number | null {
  const paid = rows.map((row) => factsOf(row).paid)
  return paid.every((money) => money && isLedgerCurrency(money.currency)) ? paid.reduce((sum, money) => sum + (money?.value ?? 0), 0) : null
}

function countWord(rows: readonly WaitingRow[]): string {
  const trips = rows.every((row) => {
    const what = factsOf(row).what
    return what.kind === 'category' && what.category === 'expense_travel'
  })
  return trips ? GROUP_COUNT_WORDS.expense_travel : (GROUP_COUNT_WORDS[rows[0].operation_type] ?? OTHER_COUNT_WORD)
}

/** "Provkund Ett AB, Provkund Två AB, Provkund Tre AB och 2 till". */
function namesOf(names: readonly string[]): string {
  const shown = names.slice(0, NAMES_SHOWN)
  const rest = names.length - shown.length
  if (rest > 0) return `${shown.join(', ')} och ${rest} till`
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} och ${shown[shown.length - 1]}` : (shown[0] ?? '')
}

/**
 * What a proposal that names no one is about, in Att godkänna's words (messages pending.plain_subject, sv;
 * a test keeps the heads equal), its head and its line as one: "Inget kvitto behövs för 13 bokningar
 * (Kontoutdraget)", "Momsen för januari–mars 2025, 4 250 kr att betala till Skatteverket".
 */
export function subjectLine(subject: PlainSubject, now: Date = new Date()): string {
  const day = (date: string) => spokenDate(date, 'sv', now)
  const period = (start: string, end: string) => spokenPeriod(start, end, 'sv', now)
  const account = (name: string | null, kind: 'tax' | 'bank' | null) => name ?? (kind === 'tax' ? 'Skattekontot' : kind === 'bank' ? 'Bankkontot' : 'Kontot')
  const many = (count: number, one: string, other: string) => (count === 1 ? one : other)
  switch (subject.kind) {
    case 'account_checked':
      return Math.abs(subject.difference) >= 0.005
        ? `${account(subject.account, subject.accountKind)}, skiljer ${formatKronor(Math.abs(subject.difference))} till och med ${day(subject.through)}`
        : `${account(subject.account, subject.accountKind)}, stämmer till och med ${day(subject.through)}`
    case 'vat': {
      const head = `Momsen för ${period(subject.start, subject.end)}`
      if (subject.net === null) return head
      if (subject.net === 0) return `${head}, ingen moms att betala`
      return `${head}, ${formatKronor(Math.abs(subject.net))} ${subject.net > 0 ? 'att betala till Skatteverket' : 'att få tillbaka från Skatteverket'}`
    }
    case 'year_end': {
      const head = `Bokslut för ${subject.start ? period(subject.start, subject.end) : subject.end.slice(0, 4)}`
      const result = subject.result === null || subject.result === 0 ? null : `${subject.result > 0 ? 'vinst' : 'förlust'} ${formatKronor(Math.abs(subject.result))}`
      return [head, 'året stängs', result].filter(Boolean).join(', ')
    }
    case 'salary': {
      const head = `Lön för ${spokenMonth(subject.month, 'sv', now)}`
      const line = subject.employees !== null && subject.paidOn
        ? `${many(subject.employees, `${subject.employees} anställd`, `${subject.employees} anställda`)}, utbetalning ${day(subject.paidOn)}`
        : subject.paidOn ? `utbetalning ${day(subject.paidOn)}` : null
      return [head, line].filter(Boolean).join(', ')
    }
    case 'agi':
      return [`Arbetsgivardeklaration för ${spokenMonth(subject.month, 'sv', now)}`, subject.paidOn ? `lönen ${day(subject.paidOn)}` : null].filter(Boolean).join(', ')
    case 'vat_filed':
      return [`Momsdeklarationen för ${period(subject.start, subject.end)}`, subject.filedOn ? `lämnad till Skatteverket ${day(subject.filedOn)}` : null].filter(Boolean).join(', ')
    case 'tax_rows':
      return `Skattekontot, ${many(subject.count, `${subject.count} rad bokförs`, `${subject.count} rader bokförs`)}`
    case 'rows_matched':
      return `${account(subject.account, subject.accountKind)}, ${many(subject.count, `${subject.count} rad kopplas till sin bokföring`, `${subject.count} rader kopplas till sin bokföring`)}`
    case 'no_receipt': {
      const head = many(subject.count, `Inget kvitto behövs för ${subject.count} bokning`, `Inget kvitto behövs för ${subject.count} bokningar`)
      return subject.reason ? `${head} (${subject.reason})` : head
    }
    case 'depreciation': {
      const head = `Värdeminskning för ${subject.start && subject.end ? period(subject.start, subject.end) : (subject.year ?? '')}`.trim()
      return subject.count !== null ? `${head}, ${many(subject.count, `${subject.count} sak`, `${subject.count} saker`)} som företaget äger` : head
    }
  }
}

/** One proposal as a line: who, the day and what was paid ("Telia, 3 december, 499 kr"); else what it is about, else its title. */
function oneLine(row: WaitingRow, now: Date): string {
  const facts = factsOf(row)
  const who = facts.who?.trim()
  if (!who) return facts.subject ? subjectLine(facts.subject, now) : titleShown(row) || row.operation_type
  const record = RECORD_WORDS[row.operation_type]
  if (record) return `${record.one}: ${who}`
  const parts = [who, facts.date ? spokenDate(facts.date, 'sv', now) : null, facts.paid && isLedgerCurrency(facts.paid.currency) ? formatKronor(facts.paid.value) : null]
  return parts.filter(Boolean).join(', ')
}

/** Several of one kind for one who, as Att godkänna's one row says them ("Telia, 12 betalningar, 4 788 kr"). */
function groupLine(rows: readonly WaitingRow[], now: Date): string {
  if (rows.length === 1) return oneLine(rows[0], now)
  const record = RECORD_WORDS[rows[0].operation_type]
  if (record) {
    const names = [...new Set(rows.map((row) => factsOf(row).who?.trim()).filter((who): who is string => !!who))]
    return `${rows.length} ${record.many}: ${namesOf(names)}`
  }
  const who = factsOf(rows[0]).who!.trim()
  const sum = kronorOf(rows)
  return [who, `${rows.length} ${countWord(rows)}`, sum !== null ? formatKronor(sum) : null].filter(Boolean).join(', ')
}

/**
 * The waiting rows (oldest first) as the list to say yes to: one line per kind and who, in the place of the
 * first of them, a high-risk one and the app's own questions each by itself. Pure.
 */
export function waitingLines(rows: readonly WaitingRow[], now: Date = new Date()): WaitingLine[] {
  type Line = { rows: WaitingRow[]; alone?: true; question?: true; inApp?: true; note?: string | null }
  const lines: Line[] = []
  const byKey = new Map<string, Line>()
  for (const row of rows) {
    if (row.actor_type === 'system' && row.operation_type === 'create_grant') {
      lines.push({ rows: [row], question: true, inApp: true })
      continue
    }
    const params = row.params && typeof row.params === 'object' ? (row.params as Record<string, unknown>) : null
    const inApp = requiresWebApproval(row.operation_type, params)
    const note = warningOf(row)
    // As Att godkänna's rows: only a plain booking stands among others of its seller.
    if (inApp || note || row.risk_level === 'high' || approvesInReview({ operation_type: row.operation_type, risk_level: row.risk_level })) {
      lines.push({ rows: [row], alone: true, ...(inApp ? { inApp: true as const } : {}), note })
      continue
    }
    const who = factsOf(row).who?.trim()
    if (!who) {
      lines.push({ rows: [row] })
      continue
    }
    const key = `${row.operation_type}|${ONE_ROW_PER_KIND.has(row.operation_type) ? '*' : who.toLocaleLowerCase('sv-SE')}`
    const kept = byKey.get(key)
    if (kept) {
      kept.rows.push(row)
      continue
    }
    const line: Line = { rows: [row] }
    byKey.set(key, line)
    lines.push(line)
  }
  return lines.map((line) => {
    const first = line.rows[0]
    return {
      say: line.question ? titleShown(first) : groupLine(line.rows, now),
      operation_ids: line.rows.map((row) => row.id),
      kind: first.operation_type,
      ...(line.alone ? { alone: true as const } : {}),
      ...(line.alone && cannotBeUndone(first.operation_type, first.risk_level) ? { final: true as const } : {}),
      ...(line.note ? { note: line.note } : {}),
      ...(line.inApp ? { in_app: true as const } : {}),
      ...(line.question ? { question: true as const } : {}),
    }
  })
}

/** What waits for the person's yes in the company, as one list. Null when it could not be read. */
export async function readWaitingList(supabase: SupabaseClient, companyId: string, now: Date = new Date()): Promise<WaitingList | null> {
  // As Hem counts Att godkänna: the daily batches have rows of their own, and of the app's own proposals only its
  // questions are on the list (countPendingOperations + read-facts appQuestions).
  const { data, count, error } = await supabase
    .from('pending_operations')
    .select('id, operation_type, title, title_i18n, preview_data, params, risk_level, actor_type, created_at, status', { count: 'exact' })
    .eq('company_id', companyId)
    .eq('status', 'pending')
    .not('operation_type', 'in', DAILY_BATCH_TYPES_FILTER)
    .or(`actor_type.neq.system,operation_type.in.(${[...APP_QUESTION_TYPES].join(',')})`)
    .order('created_at', { ascending: true })
    .limit(READ_AT_MOST)
  if (error || !data) return null
  const rows = data as WaitingRow[]
  const total = count ?? rows.length
  return { count: total, lines: waitingLines(rows, now), more: Math.max(0, total - rows.length) }
}
