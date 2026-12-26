import { cache } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getLocale, getTranslations } from 'next-intl/server'
import { HemProgress, type HemProgressProps } from '@/components/dashboard/HemProgress'
import { HemAiNow } from '@/components/dashboard/HemAiNow'
import { namedProposals, readAiNow, type AiNow, type NamedRow } from '@/lib/next-thing/ai-now'
import { booksProgress, type BooksProgress, type ProgressStepKind } from '@/lib/next-thing/progress'
import { readProgressFacts } from '@/lib/next-thing/read-progress'
import { getWorklistCounts } from '@/lib/worklist'
import { listOverdueInvoiceRows, listReconciliationDue } from '@/lib/worklist/categories'
import { hasEnded, isPastDue } from '@/lib/dates/iso'
import { formatKronor, intlDateLocale } from '@/lib/utils'
import { HEM_ALL_HREF, HEM_HREF } from '@/lib/navigation/hem-address'
import { readableBankName } from '@/lib/bookkeeping/readable-bank-name'
import { missingReceiptWho } from '@/lib/next-thing/receipt-names'
import { verifikatNextStepKinds } from '@/lib/receipt-hunt/agent-worklist'
import { readReceiptsWaitingEntries } from '@/lib/next-thing/receipts-waiting'
import { HemNow, type HemNowProps } from '@/components/dashboard/HemNow'
import { HemAll, type HemAllRowItem, type HemAllTop } from '@/components/dashboard/HemAll'
import { listNextThings, pickNextThing, type NextThing, type NextThingFacts, type NextThingKind } from '@/lib/next-thing/next-thing'
import { readNextThingFacts } from '@/lib/next-thing/read-facts'
import { AI_CLIENTS, aiChatLink } from '@/lib/onboarding/ai-clients'
import { yearsClosableTogether } from '@/lib/onboarding/close-earlier-year'
import { previousSystemEntries } from '@/lib/bookkeeping/imported-entries'
import { readAnnualReportState } from '@/lib/next-thing/annual-standing'
import { whereMigrationImportInPlace } from '@/lib/bookkeeping/sie-import-in-place'
import { createLogger } from '@/lib/logger'
import { getDashboardAuthContext, getDashboardCompanyRole, getDashboardSettings } from './request-context'

/**
 * Hem once the getting-started steps are done: the one thing to do now
 * (lib/next-thing, the same list the person's AI is told), in plain words,
 * with one button. Streamed behind its own Suspense in page.tsx.
 */

type T = Awaited<ReturnType<typeof getTranslations>>

const log = createLogger('hem-now')

/** What a step says beside the facts: the names behind it, the first question, a year closed in the old program. */
interface StepExtras {
  named?: AiNow['latest']
  listed?: { names: AiNow['latest']; total: number } | null
  question?: string | null
  /** The year to close had its bokslut in the old program (yearsClosableTogether): it is marked closed here, never closed again. */
  closedElsewhere?: boolean
  /** The newest annual report of the year to file, once it is locked, signed or sent: the person's step, as the AI says it. */
  reportState?: 'ready_for_signature' | 'signed' | 'filed' | null
  /** The accounts the account check counts and their day (listReconciliationDue), and how many of them are bank accounts. */
  reconcileDue?: { through: string; account_keys: string[]; banks: number } | null
}

/** "2025", or "2025/26" for a year that does not follow the calendar. */
function yearLabel(start: string, end: string): string {
  const a = start.slice(0, 4)
  const b = end.slice(0, 4)
  return a === b ? a : `${a}/${b.slice(2)}`
}

function dayLabel(iso: string, today: string, locale: string): string {
  const sameYear = iso.slice(0, 4) === today.slice(0, 4)
  return new Intl.DateTimeFormat(intlDateLocale(locale), {
    day: 'numeric',
    month: 'long',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`))
}

/** "11 från banken, 2 från skattekontot och 3 kvitton och fakturor", and the parts beside the bank's own. */
function bookParts(facts: NextThingFacts, t: T, locale: string): { only: 'bank' | 'tax' | 'docs' | null; list: string; rest: string[] } {
  const parts = [
    { key: 'bank' as const, count: facts.counts.book_transaction ?? 0 },
    { key: 'tax' as const, count: facts.counts.book_skattekonto ?? 0 },
    { key: 'docs' as const, count: facts.counts.inbox_document ?? 0 },
  ].filter((part) => part.count > 0)
  const words = parts.map((part) => t(`book_part_${part.key}`, { count: part.count }))
  const list = new Intl.ListFormat(intlDateLocale(locale), { style: 'long', type: 'conjunction' }).format(words)
  const rest = parts.filter((part) => part.key !== 'bank').map((part) => t(`book_part_${part.key}`, { count: part.count }))
  return { only: parts.length === 1 ? parts[0].key : null, list, rest }
}

/** Who the waiting proposals concern: "Clas Ohlson, Hetzner, Jula med flera", or one with its kronor. */
export function sayNames(names: AiNow['latest'], count: number, t: T, locale: string): string | null {
  if (names.length === 0) return null
  const only = names[0]
  if (count === 1 && names.length === 1 && only.paid !== null) return `${only.who}, ${formatKronor(only.paid)}`
  // "med flera" only for what no shown name stands for: three Uber trips are Uber, not "Uber med flera".
  const covered = names.reduce((sum, name) => sum + (name.rows ?? 1), 0)
  if (count > covered) return `${names.map((name) => name.who).join(', ')} ${t('names_more')}`
  return new Intl.ListFormat(intlDateLocale(locale), { style: 'long', type: 'conjunction' }).format(names.map((name) => name.who))
}

/** What waits for the signature, by its kind when only one kind waits: "En betalning väntar på din underskrift." */
/**
 * The VAT periods not filed, by their months: "november", "januari till november", "januari till december
 * 2025", "december 2025 till november 2026", or a year ("2025"). The year is said where it is not this one.
 * Null where only their count can say it (a filed one between them, several years of yearly VAT).
 */
function vatSpanWords(span: NonNullable<NextThingFacts['vatUnfiled']>['span'], count: number, today: string, locale: string, t: T): string | null {
  if (!span) return null
  if (span.periodType === 'yearly') return count === 1 ? yearLabel(span.start, span.end) : null
  const month = (iso: string, withYear: boolean) =>
    new Intl.DateTimeFormat(intlDateLocale(locale), { month: 'long', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
  const lastMonth = `${span.end.slice(0, 7)}-01`
  const lastYearIsNot = span.end.slice(0, 4) !== today.slice(0, 4)
  if (span.start.slice(0, 7) === span.end.slice(0, 7)) return month(span.start, lastYearIsNot)
  if (span.start.slice(0, 4) !== span.end.slice(0, 4)) return t('vat_span_range', { from: month(span.start, true), to: month(lastMonth, true) })
  return t('vat_span_range', { from: month(span.start, false), to: month(lastMonth, lastYearIsNot) })
}

/** The accounts due for a check in words: "banken", "2 bankkonton", "skattekontot", "banken och skattekontot". Null for others. */
function reconcileWhere(due: StepExtras['reconcileDue'], t: T): string | null {
  if (!due || due.account_keys.length === 0) return null
  // Every money account the books keep is keyed bank:<id>: a till, a card or a Stripe balance too. Only bank
  // accounts are called that; any other among them makes them "konton".
  const cash = due.account_keys.filter((key) => key.startsWith('bank:')).length
  const tax = due.account_keys.includes('skattekonto')
  if (cash + (tax ? 1 : 0) !== due.account_keys.length) return null
  const accounts =
    cash === 0 ? null : due.banks === cash ? (cash === 1 ? t('reconcile_where_bank') : t('reconcile_where_banks', { count: cash })) : t('reconcile_where_accounts', { count: cash })
  return accounts && tax ? t('reconcile_where_both', { bank: accounts }) : (accounts ?? t('reconcile_where_tax'))
}

/** A deadline's title without the full stop a person may have ended their own with ("Betala hyran."): Hem's words add theirs, as the AI's do. */
function bareTitle(title: string | null): string {
  return (title ?? '').trim().replace(/\.+$/, '')
}

function signTitle(facts: NextThingFacts, count: number, t: T): string {
  const kinds = [
    ['payments', facts.counts.payments_to_sign ?? 0],
    ['documents', facts.counts.documents_to_sign ?? 0],
    ['return', facts.counts.return_to_sign ?? 0],
    ['payee', facts.counts.supplier_payee_change ?? 0],
  ] as const
  const waiting = kinds.filter(([, n]) => n > 0)
  return waiting.length === 1 ? t(`sign_title_${waiting[0][0]}`, { count: waiting[0][1] }) : t('sign_title', { count })
}

/** The button that copies a prompt for the person's AI, with where to paste it once copied. */
function copyAction(prompt: string, facts: NextThingFacts, t: T, pin: string): HemNowProps['action'] {
  const aiName = AI_CLIENTS.find((client) => client.id === facts.ai.client)?.name ?? null
  return {
    kind: 'copy',
    label: t('copy'),
    done: t('copy_done'),
    failed: t('copy_failed'),
    note: aiName ? t('copy_note', { ai: aiName }) : t('copy_note_any'),
    // The AI's name opens an empty chat there: the prompt itself never goes into an address.
    noteLink: aiName && facts.ai.client ? { text: aiName, href: aiChatLink(facts.ai.client) } : undefined,
    prompt: `${prompt} ${pin}`,
  }
}

function wordsOf(
  next: NextThing,
  facts: NextThingFacts,
  t: T,
  locale: string,
  pin: string,
  extras: StepExtras = {},
  /** Where "Försök igen" reads again: Hem, or the whole list it stands on. */
  retryHref: string = HEM_HREF,
): HemNowProps {
  const { named = [], listed = null, question = null, closedElsewhere = false, reportState = null, reconcileDue = null } = extras
  const byHand = next.who === 'ai' ? { label: t('by_hand'), href: next.href } : null
  const copy = (prompt: string) => copyAction(prompt, facts, t, pin)
  const open = (label: string): HemNowProps['action'] => ({ kind: 'link', label, href: next.href })
  // Done by hand only because no AI is connected (Kom igång's Hoppa över): the quiet way is to let one do it.
  const letAi = facts.canWrite && !facts.ai.connected ? { label: t('let_ai'), href: '/connect-ai' } : null
  const count = next.count ?? 0
  const kicker = t('kicker')

  switch (next.kind) {
    case 'payment_problem': {
      // Which went wrong, when it is one kind: the money did not arrive, or it left twice.
      const failed = facts.counts.payment_failed ?? 0
      const twice = facts.counts.payment_paid_twice ?? 0
      const title =
        failed > 0 && twice === 0 ? t('payment_failed_title', { count: failed }) : twice > 0 && failed === 0 ? t('payment_twice_title', { count: twice }) : t('payment_problem_title', { count })
      return { kicker, title, body: t('payment_problem_body'), action: open(t('payment_problem_button')), byHand: null }
    }
    case 'sign':
      return { kicker, title: signTitle(facts, count, t), body: t('sign_body'), action: open(t('sign_button')), byHand: null }
    case 'approve': {
      // What is prepared, by name, the oldest first as Att godkänna lists them: never a count such as 554.
      const names = sayNames(named, count, t, locale)
      // Only the app's own questions wait ("Ska Hetzner bokföras av sig själv?"): asked as questions, as the AI says them.
      const questions = Math.max(0, facts.appQuestions ?? 0, facts.counts.suggestion ?? 0)
      if ((facts.counts.pending_operations ?? 0) === 0 && questions > 0) {
        // No names: the ones read for what waits belong to proposals, never to the app's questions.
        return { kicker, title: t('approve_questions_title', { count: questions }), body: t('approve_questions_body', { count: questions }), action: open(t('approve_button', { count })), byHand: null }
      }
      const body = names ? `${t('approve_named', { names })} ${t('approve_body', { count })}` : t('approve_body', { count })
      return { kicker, title: t('approve_title', { count }), body, action: open(t('approve_button', { count })), byHand: null }
    }
    case 'answer':
      // The oldest open question in its own words, when it could be read: what only the person knows.
      return {
        kicker,
        title: t('answer_title', { count }),
        body: question ? t('answer_first', { count, question: question.replace(/\s+/g, ' ').trim() }) : t('answer_body'),
        action: open(t('answer_button')),
        byHand: null,
      }
    case 'connect_ai':
      return {
        kicker,
        title: t('connect_ai_title'),
        body: t('connect_ai_body'),
        action: open(t('connect_ai_button')),
        byHand: next.byHand ? { label: t('by_hand'), href: next.byHand } : null,
      }
    case 'move_books':
      return { kicker, title: t('move_books_title'), body: t('move_books_body'), action: open(t('move_books_button')), byHand: null }
    case 'bank_file': {
      // The books' bank stops long ago: the statements since are the person's to bring in.
      const through = facts.setup.bankThrough
      if (next.date && through) {
        return {
          kicker,
          title: t('bank_behind_title', { date: dayLabel(next.date, facts.today, locale) }),
          body: t('bank_behind_body', { date: dayLabel(through, facts.today, locale) }),
          action: open(t('bank_file_button')),
          // Nothing happened on the account since: checking it against the bank (Stäm av) says so, and the step ends.
          byHand: facts.canWrite ? { label: t('bank_quiet'), href: '/reconciliation' } : null,
        }
      }
      // With no AI to book the rows, the person is told they book them.
      return { kicker, title: t('bank_file_title'), body: facts.ai.connected ? t('bank_file_body') : t('bank_file_body_self'), action: open(t('bank_file_button')), byHand: null }
    }
    case 'payroll': {
      // "december": the month of the payday, as the person says it.
      const date = next.date ?? facts.today
      const month = new Intl.DateTimeFormat(intlDateLocale(locale), { month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
      const day = dayLabel(date, facts.today, locale)
      return next.who === 'ai'
        ? { kicker, title: t('payroll_title', { month }), body: t('payroll_body_ai', { count, date: day }), action: copy(t('payroll_prompt', { month })), byHand }
        : { kicker, title: t('payroll_title', { month }), body: t('payroll_body_you', { count, date: day }), action: open(t('payroll_button')), byHand: letAi }
    }
    case 'book': {
      const parts = bookParts(facts, t, locale)
      const title = parts.only ? t(`book_title_${parts.only}`, { count }) : t('book_title_mixed', { count })
      // The bank's rows by name, the oldest first: "Det är Clas Ohlson, Hetzner, Jula med flera."
      const bankNames = listed ? sayNames(listed.names, listed.total, t, locale) : null
      const others = parts.rest.length > 0 ? new Intl.ListFormat(intlDateLocale(locale), { style: 'long', type: 'conjunction' }).format(parts.rest) : null
      const what = bankNames
        ? `${others ? t('book_from_named_mixed', { names: bankNames, rest: others }) : t('book_from_named', { names: bankNames })} `
        : parts.only
          ? ''
          : `${t('book_from', { parts: parts.list })} `
      return next.who === 'ai'
        ? { kicker, title, body: `${what}${t('ai_does_it')}`, action: copy(t('book_prompt')), byHand }
        : { kicker, title, body: `${what}${t('book_body_you')}`, action: open(t('book_button')), byHand: letAi }
    }
    case 'receipts': {
      // Which purchases, by name, the largest first: "Det är köp från Bauhaus Göteborg, Clas Ohlson med flera."
      const names = sayNames(named, count, t, locale)
      const ai = next.who === 'ai'
      const body = names ? t(ai ? 'receipts_named_ai' : 'receipts_named_you', { count, names }) : t(ai ? 'receipts_body_ai' : 'receipts_body_you')
      return ai
        ? { kicker, title: t('receipts_title', { count }), body, action: copy(t('receipts_prompt', { client: facts.ai.client ?? 'claude' })), byHand }
        : { kicker, title: t('receipts_title', { count }), body, action: open(t('receipts_button')), byHand: letAi }
    }
    case 'pay': {
      // Said by what waits when it is one kind: bills to pay, bills to approve, money back to someone, the tax account.
      const kinds = [
        ['bills', facts.counts.attested_to_pay ?? 0],
        ['approve', facts.counts.supplier_invoice_approval ?? 0],
        ['payout', facts.counts.expense_payout ?? 0],
        ['tax', facts.counts.skattekonto_payment_due ?? 0],
      ] as const
      const waiting = kinds.filter(([, n]) => n > 0)
      if (waiting.length === 1) {
        const [kind, n] = waiting[0]
        return { kicker, title: t(`pay_title_${kind}`, { count: n }), body: t(`pay_body_${kind}`, { count: n }), action: open(t(`pay_button_${kind}`)), byHand: null }
      }
      const parts = new Intl.ListFormat(intlDateLocale(locale), { style: 'long', type: 'conjunction' }).format(waiting.map(([kind, n]) => t(`pay_part_${kind}`, { count: n })))
      return { kicker, title: t('pay_title', { count }), body: waiting.length > 0 ? t('pay_body_mixed', { parts }) : t('pay_body'), action: open(t('pay_button')), byHand: null }
    }
    case 'overdue_invoices': {
      // Who has not paid, the oldest first: "Det är Nordljus Media AB med flera."
      const customers = listed ? sayNames(listed.names, listed.total, t, locale) : null
      const body = customers ? `${t('overdue_named', { names: customers })} ${t('overdue_body')}` : t('overdue_body')
      return { kicker, title: t('overdue_title', { count }), body, action: open(t('overdue_button')), byHand: null }
    }
    case 'deadline': {
      // VAT periods that are over with no return filed here (lib/next-thing/vat-standing.ts).
      if (next.count && next.count > 0) {
        // The periods by their months where they follow one another ("januari till november"), else by their count.
        const span = vatSpanWords(facts.vatUnfiled?.span ?? null, count, facts.today, locale, t)
        const title = span ? t('vat_unfiled_title_span', { span }) : t('vat_unfiled_title', { count })
        return next.who === 'ai'
          ? { kicker, title, body: t('vat_unfiled_body_ai', { count }), action: copy(t('vat_unfiled_prompt')), byHand }
          : { kicker, title, body: t('vat_unfiled_body_you', { count }), action: open(t('vat_button')), byHand: letAi }
      }
      // A deadline past its day is named as the task itself, and the line under it says when it was due:
      // "Anmäl verklig huvudman till Bolagsverket." / "Det skulle ha varit gjort 19 december." (a title is often
      // an order, so "<title> skulle ha varit klar" read wrong).
      const late = !!next.date && isPastDue(next.date, facts.today)
      const date = dayLabel(next.date ?? facts.today, facts.today, locale)
      const title = t(late ? 'deadline_title_late' : 'deadline_title', { title: bareTitle(next.title), date })
      if (next.who === 'ai') return { kicker, title, body: t('deadline_body_vat'), action: copy(t('vat_prompt')), byHand }
      // Where it is done: the authority's e-service when the app knows it (Bolagsverket's for verklig huvudman), else Frister.
      // Done already: marked here in one press (it took Frister, the row, and its confirm).
      const action: HemNowProps['action'] = next.doneAt
        ? { kind: 'link', label: t('deadline_at_bolagsverket'), href: next.doneAt, external: true }
        : open(t('deadline_button'))
      const markDone =
        next.deadlineId && facts.canWrite
          ? { label: t('deadline_mark_done'), url: `/api/deadlines/${encodeURIComponent(next.deadlineId)}/complete`, done: t('deadline_marked'), undo: t('deadline_undo'), failed: t('deadline_mark_failed') }
          : null
      return { kicker, title, body: late ? t('deadline_body_late', { date }) : t('deadline_body_you'), action, byHand: facts.nextDeadline?.vat ? letAi : null, markDone }
    }
    case 'reconcile': {
      // Which accounts and through which day, as the AI says it: "... stämmer med banken och skattekontot till och med 30 november."
      const where = reconcileWhere(reconcileDue, t)
      const title = where && reconcileDue ? t('reconcile_title_due', { where, date: dayLabel(reconcileDue.through, facts.today, locale) }) : t('reconcile_title')
      // With the accounts named in the title, the line under it names none (it said "banken och skattekontot" for a bank alone).
      return next.who === 'ai'
        ? { kicker, title, body: t(where ? 'reconcile_body_ai_named' : 'reconcile_body_ai'), action: copy(t('reconcile_prompt')), byHand }
        : { kicker, title, body: where ? t('reconcile_body_you_named') : t('reconcile_body_you', { count }), action: open(t('reconcile_button')), byHand: letAi }
    }
    case 'year_end': {
      const year = facts.yearToClose ? yearLabel(facts.yearToClose.start, facts.yearToClose.end) : ''
      // A year moved in whose bokslut was done in the old program is marked closed, as the AI's answer says it.
      if (closedElsewhere) {
        return next.who === 'ai'
          ? { kicker, title: t('year_end_closed_title', { year }), body: t('year_end_closed_body_ai'), action: copy(t('year_end_closed_prompt', { year })), byHand }
          : { kicker, title: t('year_end_closed_title', { year }), body: t('year_end_closed_body_you'), action: open(t('year_end_closed_button')), byHand: letAi }
      }
      return next.who === 'ai'
        ? { kicker, title: t('year_end_title', { year }), body: t('year_end_body_ai'), action: copy(t('year_end_prompt', { year })), byHand }
        : { kicker, title: t('year_end_title', { year }), body: t('year_end_body_you'), action: open(t('year_end_button')), byHand: letAi }
    }
    case 'annual_report': {
      const filing = facts.yearToFile
      const year = filing ? yearLabel(filing.start, filing.end) : ''
      const date = dayLabel(next.date ?? facts.today, facts.today, locale)
      // Its last day passed: said as late, never as a day still ahead.
      const late = !!next.date && isPastDue(next.date, facts.today)
      // Locked, signed or sent, the AI's part is done: what is left is said so it holds whichever signature,
      // meeting or step at Bolagsverket is next; the annual report's page lists it.
      if (reportState === 'ready_for_signature') {
        return { kicker, title: t('annual_report_sign_title', { year }), body: t(late ? 'annual_report_sign_body_late' : 'annual_report_sign_body', { date }), action: open(t('annual_report_open_button')), byHand: null }
      }
      if (reportState === 'signed') {
        return { kicker, title: t('annual_report_send_title', { year }), body: t(late ? 'annual_report_send_body_late' : 'annual_report_send_body', { date }), action: open(t('annual_report_open_button')), byHand: null }
      }
      if (reportState === 'filed') {
        return { kicker, title: t('annual_report_filed_title', { year }), body: t('annual_report_filed_body'), action: open(t('annual_report_open_button')), byHand: null }
      }
      return next.who === 'ai'
        ? { kicker, title: t('annual_report_title', { year }), body: t(late ? 'annual_report_body_ai_late' : 'annual_report_body_ai', { date }), action: copy(t('annual_report_prompt', { year })), byHand }
        : { kicker, title: t('annual_report_title', { year }), body: t(late ? 'annual_report_body_you_late' : 'annual_report_body_you', { date }), action: open(t('annual_report_button')), byHand: letAi }
    }
    case 'not_read':
      // One press reads Hem again; what waits is kept meanwhile.
      return { kicker, title: t('not_read_title'), body: t('not_read_body'), action: { kind: 'link', label: t('not_read_button'), href: retryHref }, byHand: null }
    case 'done': {
      const said = next.title && next.date ? t('done_body_deadline', { title: bareTitle(next.title), date: dayLabel(next.date, facts.today, locale) }) : t('done_body')
      // With an AI at hand, the quiet time is for a second look at what is booked.
      const canCheck = facts.ai.connected && facts.canWrite
      return {
        kicker,
        title: t('done_title'),
        body: canCheck ? `${said} ${t('done_check_body')}` : said,
        action: canCheck ? copy(t('done_check_prompt')) : null,
        byHand: null,
      }
    }
  }
}

/** The worklist's counts, read once for Hem's one thing and its bar (React cache: one request). */
const hemWorklist = cache(async (companyId: string) => {
  const { supabase } = await getDashboardAuthContext()
  return getWorklistCounts(supabase, companyId)
})

/** The oldest proposals that wait for a yes, by who they concern, as Att godkänna lists them first. Empty on a failed read. Once per request. */
export const readWaitingNames = cache(async function readWaitingNames(supabase: SupabaseClient, companyId: string): Promise<AiNow['latest']> {
  const { data, error } = await supabase
    .from('pending_operations')
    .select('operation_type, preview_data, params, title, created_at')
    .eq('company_id', companyId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(12)
  return error ? [] : namedProposals((data ?? []) as NamedRow[])
})

/** Names in order, each once with how many carry it, at most three shown; empty names are skipped. */
function namesInOrder(raw: readonly string[]): AiNow['latest'] {
  const out: AiNow['latest'] = []
  const byName = new Map<string, AiNow['latest'][number]>()
  for (const name of raw) {
    const who = name.trim()
    if (!who) continue
    const kept = byName.get(who.toLocaleLowerCase('sv'))
    if (kept) {
      kept.rows += 1
      continue
    }
    if (out.length === 3) continue
    const named = { who, paid: null, rows: 1 }
    byName.set(who.toLocaleLowerCase('sv'), named)
    out.push(named)
  }
  return out
}

/**
 * The bank rows still to book (open_bank_rows, the list Att bokföra reads), the
 * oldest first, by the name a person reads, with how many open rows there are.
 */
export async function readOpenBankNames(supabase: SupabaseClient, companyId: string): Promise<{ names: AiNow['latest']; total: number }> {
  const { data, error, count } = await supabase
    .from('open_bank_rows')
    .select('merchant_name, description', { count: 'exact' })
    .eq('company_id', companyId)
    .order('date', { ascending: true })
    .limit(25)
  if (error) return { names: [], total: 0 }
  const rows = (data ?? []) as { merchant_name: string | null; description: string | null }[]
  const raw = rows.map((row) => {
    const text = row.merchant_name?.trim() || row.description?.trim() || ''
    return text ? readableBankName(text) : ''
  })
  return { names: namesInOrder(raw), total: count ?? rows.length }
}

/**
 * The purchases that miss their receipt, by who they were from: the largest
 * of the newest page first (verifikat_without_documents lists newest first),
 * each name once with how many rows carry it. What has no receipt to find (a
 * dividend, the tax account) is never named a purchase (missingReceiptWho).
 * Empty on a failed read.
 */
export async function readMissingReceiptNames(supabase: SupabaseClient, companyId: string): Promise<AiNow['latest']> {
  const { data, error } = await supabase.rpc('verifikat_without_documents', { p_company_id: companyId, p_limit: 25, p_offset: 0 })
  type Row = { journal_entry_id: string; description: string | null; gross_amount?: number | null; source_type?: string | null }
  // A receipt that has come in a waiting proposal is not missing (Kvitton says Väntar på ditt ja).
  const waiting = await readReceiptsWaitingEntries(supabase, companyId)
  const rows = (error ? [] : ((data as { ok?: boolean; verifikat?: Row[] } | null)?.verifikat ?? [])).filter((row) => !waiting.has(row.journal_entry_id))
  // Each one's errand read on its lines, as the AI's list reads it: a transfer or a share issue buys nothing.
  const kinds = await verifikatNextStepKinds(supabase, companyId, rows).catch(() => null) // safe: the words alone decide then
  const largestFirst = [...rows].sort((a, b) => Math.abs(Number(b.gross_amount) || 0) - Math.abs(Number(a.gross_amount) || 0))
  return namesInOrder(largestFirst.map((row) => missingReceiptWho(row.description, row.source_type, kinds?.get(row.journal_entry_id)) ?? ''))
}

/** The customers of the invoices past their due date, the oldest first, by name; empty when they cannot be read. */
export async function readOverdueCustomerNames(supabase: SupabaseClient, companyId: string): Promise<{ names: AiNow['latest']; total: number }> {
  const rows = await listOverdueInvoiceRows(supabase, companyId).catch(() => null) // safe: the names are left out, the step stands without them
  if (!rows || rows.length === 0) return { names: [], total: 0 }
  // Every overdue invoice counts for its customer, so thirty to one customer are that customer, not "med flera".
  const perCustomer = new Map<string, number>()
  for (const row of rows) if (row.customer_id) perCustomer.set(row.customer_id, (perCustomer.get(row.customer_id) ?? 0) + 1)
  const first = [...perCustomer.keys()].slice(0, 3)
  if (first.length === 0) return { names: [], total: rows.length }
  const { data, error } = await supabase.from('customers').select('id, name').eq('company_id', companyId).in('id', first)
  if (error) return { names: [], total: rows.length }
  const nameOf = new Map(((data ?? []) as { id: string; name: string | null }[]).map((customer) => [customer.id, customer.name?.trim() ?? '']))
  const names = first.flatMap((id) => (nameOf.get(id) ? [{ who: nameOf.get(id) as string, paid: null, rows: perCustomer.get(id) ?? 1 }] : []))
  return { names, total: rows.length }
}

/** The oldest open question to the company (company_questions), its text only; null when there is none or the read failed. */
export async function readFirstQuestion(supabase: SupabaseClient, companyId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('company_questions')
    .select('question')
    .eq('company_id', companyId)
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  const text = !error && data ? String((data as { question?: unknown }).question ?? '').trim() : ''
  return text || null
}

/** The names behind the steps, each read only when one of the steps is about them, all at once. */
/**
 * Whether the year had its bokslut in the old program: the same answer the AI's 'next' reads
 * (lib/onboarding/close-earlier-year.ts). A read that fails says no, and the year-end reads as before.
 */
const readClosedInOldProgram = cache(async function readClosedInOldProgram(supabase: SupabaseClient, companyId: string, userId: string, periodId: string): Promise<boolean> {
  try {
    const answer = await yearsClosableTogether({ supabase, companyId, userId, log }, periodId)
    if (!answer.ok || !answer.yearIds.includes(periodId)) return false
    // An earlier year joins that answer by its date alone: one with nothing moved in (a first year never used)
    // was not closed in any old program, so it is not said to be. Moved in is the old program's own verifikat in
    // the year, or a completed move of it (a balances-only SIE file brings none), as the bokslut page reads it.
    const [entries, imports] = await Promise.all([
      previousSystemEntries(supabase, 'id').eq('company_id', companyId).eq('fiscal_period_id', periodId).limit(1),
      whereMigrationImportInPlace(supabase.from('sie_imports').select('id').eq('company_id', companyId).eq('fiscal_period_id', periodId)).limit(1),
    ])
    return (!entries.error && (entries.data ?? []).length > 0) || (!imports.error && (imports.data ?? []).length > 0)
  } catch (err) { // safe: the year-end step reads as before
    log.warn('whether the year was closed in the old program could not be read', { companyId, error: err instanceof Error ? err.message : String(err) })
    return false
  }
})

/** The newest annual report of the year to hand in, once locked for signing or signed (annual-standing.ts, as the AI reads it). */
async function readReportState(supabase: SupabaseClient, companyId: string, periodId: string): Promise<StepExtras['reportState']> {
  return readAnnualReportState(supabase, companyId, periodId)
}

/** The accounts the account check counts and their day; a failed read says nothing more (the step reads as before). */
async function readReconcileDue(supabase: SupabaseClient, companyId: string): Promise<StepExtras['reconcileDue']> {
  try {
    const due = await listReconciliationDue(supabase, companyId)
    const ids = due.account_keys.filter((key) => key.startsWith('bank:')).map((key) => key.slice('bank:'.length))
    if (ids.length === 0) return { ...due, banks: 0 }
    // Which of them are bank accounts (BAS 1920-1979), not a till (1910-1919), a card or a payment provider's balance.
    const { data, error } = await supabase.from('cash_accounts').select('id, kind, ledger_account').eq('company_id', companyId).in('id', ids)
    if (error) return null
    const asked = new Set(ids)
    const banks = ((data ?? []) as { id: string; kind: string | null; ledger_account: string | null }[]).filter(
      (row) => asked.has(row.id) && row.kind === 'bank' && Number(row.ledger_account) >= 1920 && Number(row.ledger_account) <= 1979,
    ).length
    return { ...due, banks }
  } catch (err) { // safe: the step keeps its words without the accounts
    log.warn('accounts due for a check unreadable for Hem', { companyId, error: err instanceof Error ? err.message : String(err) })
    return null
  }
}

async function readStepNames(supabase: SupabaseClient, companyId: string, userId: string, facts: NextThingFacts, kinds: ReadonlySet<NextThingKind>) {
  const yearId = facts.yearToClose?.periodId ?? null
  const fileId = facts.yearToFile?.periodId ?? null
  const [waiting, missing, bank, overdue, question, closedElsewhere, reportState, reconcileDue] = await Promise.all([
    // The oldest waiting proposals, and the purchases missing their receipt.
    kinds.has('approve') ? readWaitingNames(supabase, companyId) : [],
    kinds.has('receipts') ? readMissingReceiptNames(supabase, companyId) : [],
    // The bank's rows to book, and the customers who have not paid.
    kinds.has('book') && (facts.counts.book_transaction ?? 0) > 0 ? readOpenBankNames(supabase, companyId) : null,
    kinds.has('overdue_invoices') ? readOverdueCustomerNames(supabase, companyId) : null,
    kinds.has('answer') ? readFirstQuestion(supabase, companyId) : null,
    // A year to close that was closed in the old program already.
    kinds.has('year_end') && yearId ? readClosedInOldProgram(supabase, companyId, userId, yearId) : false,
    // How far the annual report to hand in has come.
    kinds.has('annual_report') && fileId ? readReportState(supabase, companyId, fileId) : null,
    // Which accounts the check counts, through which day.
    kinds.has('reconcile') ? readReconcileDue(supabase, companyId) : null,
  ])
  return (next: NextThing): StepExtras => ({
    named: next.kind === 'approve' ? waiting : next.kind === 'receipts' ? missing : [],
    listed: next.kind === 'book' ? bank : next.kind === 'overdue_invoices' ? overdue : null,
    question: next.kind === 'answer' ? question : null,
    closedElsewhere: next.kind === 'year_end' && next.periodId === yearId && closedElsewhere,
    reportState: next.kind === 'annual_report' && next.periodId === fileId ? reportState : null,
    reconcileDue: next.kind === 'reconcile' ? reconcileDue : null,
  })
}

/** What Hem's words for the next things are read from: the facts, the words, the company's pin for the prompts. Once per request. */
const readHemWords = cache(async (companyId: string, userId: string, now: Date) => {
  const [{ supabase }, role, { data: settings }, t, locale] = await Promise.all([
    getDashboardAuthContext(),
    getDashboardCompanyRole(),
    getDashboardSettings(),
    getTranslations('hem_now'),
    getLocale(),
  ])
  const facts = await readNextThingFacts(supabase, { companyId, userId, role, now, worklist: hemWorklist(companyId) })
  const company = (settings as { company_name?: string | null } | null)?.company_name?.trim() || null
  const pin = company ? t('prompt_pin', { company, companyId }) : t('prompt_pin_id', { companyId })
  return { supabase, facts, t, locale, pin }
})

export async function HemNowSection({ companyId, userId, now }: { companyId: string; userId: string; now: Date }) {
  const { supabase, facts, t, locale, pin } = await readHemWords(companyId, userId, now)
  const next = pickNextThing(facts)
  const namesOf = await readStepNames(supabase, companyId, userId, facts, new Set([next.kind]))
  return <HemNow {...wordsOf(next, facts, t, locale, pin, namesOf(next))} />
}

/** The whole list's own address, where its "Försök igen" reads again. */
const ALL_HREF = HEM_ALL_HREF

/**
 * Hem's whole list (?vy=allt): every step that waits, in the order Hem and
 * the AI take them (listNextThings), each in Hem's own words with its own
 * button. Nothing waits: Hem's own words for that, never an empty page.
 */
export async function HemAllSection({ companyId, userId, now }: { companyId: string; userId: string; now: Date }) {
  const { supabase, facts, t, locale, pin } = await readHemWords(companyId, userId, now)
  const things = listNextThings(facts)
  if (things.length === 0) return <HemNow {...wordsOf(pickNextThing(facts), facts, t, locale, pin, {}, ALL_HREF)} />
  // The titles follow the step's facts (which accounts, which report state), so those are read; the names under them are not said here.
  const namesOf = await readStepNames(supabase, companyId, userId, facts, new Set(things.map((next) => next.kind)))
  const steps = things.map((next) => ({ next, words: wordsOf(next, facts, t, locale, pin, namesOf(next)) }))
  // A count that could not be read is said at the foot, never left out as if nothing waited there.
  if (facts.incomplete) {
    const unread: NextThing = { kind: 'not_read', who: 'you', href: ALL_HREF, count: null, task: null, date: null, title: null, periodId: null, byHand: null }
    steps.push({ next: unread, words: wordsOf(unread, facts, t, locale, pin, {}, ALL_HREF) })
  }

  // One handover at the top: one prompt that gives the AI all of it (it does every job it can in one go,
  // get_task kind "next"), or, with no AI yet, the way to connect one. Each step is then one line.
  const connect = steps.find((step) => step.next.kind === 'connect_ai')
  const aiTakes = steps.some((step) => step.words.action?.kind === 'copy')
  const yoursToo = aiTakes && steps.some((step) => step.words.action?.kind !== 'copy')
  const top: HemAllTop | null = aiTakes
    ? { body: t(yoursToo ? 'all_ai_body_some' : 'all_ai_body'), action: copyAction(t('all_prompt'), facts, t, pin) }
    : connect
      ? { body: connect.words.body, action: connect.words.action }
      : null
  const rows: HemAllRowItem[] = steps
    .filter((step) => step !== connect || !top)
    .map(({ next, words }, index) => ({
      key: `${next.kind}-${index}`,
      title: words.title,
      // The page where it is done: the step's own button, or for the AI's work the place to do it by hand.
      href: words.action?.kind === 'link' && !words.action.external ? words.action.href : next.href,
      yours: aiTakes ? yoursOf(next, words) : null,
    }))
  return <HemAll top={top} rows={rows} />

  /**
   * Marked Du while the person's AI takes the rest: a step only they can do, and the moms and the annual report,
   * which the AI makes ready but only the owner hands in (the title says Lämna in; the mark says whose that is).
   */
  function yoursOf(next: NextThing, words: HemNowProps): string | null {
    const handIn = (next.kind === 'deadline' && next.task === 'vat') || next.kind === 'annual_report'
    return words.action?.kind !== 'copy' || handIn ? t('all_yours') : null
  }
}

const NEXT_WORD: Record<ProgressStepKind, string> = {
  booked: 'progress_next_booked',
  receipts: 'progress_next_receipts',
  vat: 'progress_next_vat',
  matched: 'progress_next_matched',
  year_end: 'progress_next_year_end',
  annual_report: 'progress_next_annual_report',
}

function progressWords(progress: BooksProgress, t: T, locale: string, today: string, closedElsewhere = false): HemProgressProps {
  const year = yearLabel(progress.year.start, progress.year.end)
  const num = (value: number) => new Intl.NumberFormat(intlDateLocale(locale)).format(value)
  const index = progress.steps.findIndex((step) => step.kind === progress.current)
  const current = index >= 0 ? progress.steps[index] : null
  // "Sedan ..." names the next step still to do: one already done (every receipt in) is passed over.
  const after = index >= 0 ? progress.steps.slice(index + 1).find((step) => step.state !== 'done') : undefined
  const next = after ? t(NEXT_WORD[after.kind]) : null
  const then = (sentence: string) => (next ? `${sentence} ${t('progress_then', { next })}` : sentence)
  const day = (iso: string | null) => (iso ? dayLabel(iso, today, locale) : '')
  const ended = hasEnded(progress.year.end, today)

  let line = t('progress_line_done', { year })
  if (current) {
    switch (current.kind) {
      case 'booked':
        line = (current.total ?? 0) > 0
          ? then(t('progress_line_booked', { done: num(current.done ?? 0), total: num(current.total ?? 0), left: num(current.left ?? 0) }))
          : t('progress_line_booked_empty')
        break
      case 'receipts':
        line = then(t('progress_line_receipts', { left: current.left ?? 0 }))
        break
      case 'vat':
        line = current.date
          ? t('progress_line_vat', { done: current.done ?? 0, total: current.total ?? 0, date: day(current.date) })
          : (current.total ?? 0) > 0
            ? t('progress_line_vat_count', { done: current.done ?? 0, total: current.total ?? 0 })
            : t('progress_line_vat_none')
        break
      case 'matched':
        line = (current.left ?? 0) > 0
          ? then(t('progress_line_matched', { left: current.left ?? 0 }))
          : ended
            ? then(t('progress_line_matched_year', { date: day(progress.year.end) }))
            : t('progress_line_matched_wait', { date: day(progress.year.end) })
        break
      case 'year_end':
        line = closedElsewhere ? t('progress_line_year_end_closed') : ended ? t('progress_line_year_end') : t('progress_line_year_end_wait', { date: day(progress.year.end) })
        break
      case 'annual_report':
        line = current.date
          ? t(isPastDue(current.date, today) ? 'progress_line_annual_report_late' : 'progress_line_annual_report', { date: day(current.date) })
          : t('progress_line_annual_report_nodate')
        break
    }
  }
  return {
    title: t('progress_title', { year }),
    label: t('progress_label', { year }),
    line,
    // Where the names under the bar do not fit (a phone), the step said in words: "Steg 1 av 6: Bokföra".
    where: current ? t('progress_where', { n: index + 1, count: progress.steps.length, step: t(`progress_step_${current.kind}`) }) : undefined,
    steps: progress.steps.map((step) => {
      const label = t(`progress_step_${step.kind}`)
      return { key: step.kind, label, state: step.state, share: step.share, spoken: t(`progress_spoken_${step.state}`, { step: label }) }
    }),
  }
}

/** Hem's bar of how far the year's books are (lib/next-thing/progress.ts), streamed on its own. */
export async function HemProgressSection({ companyId, userId, now }: { companyId: string; userId: string; now: Date }) {
  const [{ supabase }, t, locale] = await Promise.all([getDashboardAuthContext(), getTranslations('hem_now'), getLocale()])
  const facts = await readProgressFacts(supabase, { companyId, now, worklist: hemWorklist(companyId) })
  if (!facts) return null
  const progress = booksProgress(facts)
  // The bokslut step of a year closed in the old program says so, as Hem's step does.
  const closedElsewhere =
    progress.current === 'year_end' && hasEnded(progress.year.end, facts.today) ? await readClosedInOldProgram(supabase, companyId, userId, progress.year.periodId) : false
  return <HemProgress {...progressWords(progress, t, locale, facts.today, closedElsewhere)} />
}

/** Hem's live line of what the person's own AI is doing (lib/next-thing/ai-now.ts), streamed on its own. */
export async function HemAiNowSection({ companyId, userId, now }: { companyId: string; userId: string; now: Date }) {
  const [{ supabase }, words] = await Promise.all([getDashboardAuthContext(), readHemWords(companyId, userId, now)])
  const data = await readAiNow(supabase, { companyId, userId, now })
  if (!data) return null
  // The names Hem's step above says, when it is the yes on what waits: the line never says them twice.
  const next = pickNextThing(words.facts)
  const namedAbove = next.kind === 'approve' ? (await readWaitingNames(supabase, companyId)).map((name) => name.who) : []
  return <HemAiNow initial={data} namedAbove={namedAbove} />
}
