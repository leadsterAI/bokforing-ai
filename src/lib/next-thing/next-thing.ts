/**
 * The one thing to do next in the books, and who does it: the person, or
 * their own AI (Claude, ChatGPT, Grok) while the person approves.
 *
 * THE ONE PLACE. Hem shows the first of these, and the MCP answer that tells
 * the person's AI what to do reads the same list (jobs: bf-lanes.txt). No
 * other surface may order the work on its own: a page or a tool that says
 * "what now" calls listNextThings or pickNextThing.
 *
 * The order runs as the books do, from an empty account to a closed year:
 * what cannot wait (money that went wrong, what only the person can sign),
 * the person's yes on what is already prepared, getting going (the AI, the
 * old books, the bank), booking what has come in, the receipts that are
 * missing, paying, the declarations, checking the months, closing the year.
 *
 * Pure: it orders facts counted from the books (read-facts.ts) and judges no
 * bookkeeping itself.
 */
import type { AiClient } from '@/lib/onboarding/ai-clients'
import { isPastDue } from '@/lib/dates/iso'
import type { WorklistCategory } from '@/lib/worklist/types'
import { HEM_ALL_HREF } from '@/lib/navigation/hem-address'

/** Who does it: the person in the app, or their AI with the copied prompt. */
export type NextThingWho = 'you' | 'ai'

/** Every kind, in the order they come first. */
export const NEXT_THING_ORDER = [
  /** A payment that did not go through, or that left the account twice. */
  'payment_problem',
  /** Payments, documents or a declaration that wait for the person's signature, changed bank details. */
  'sign',
  /** Work already prepared (by the AI, a rule, the app, and the app's own questions): one yes each books it. */
  'approve',
  /** A question only the person can answer. */
  'answer',
  /** No AI connected, and the person has not chosen to go on without one. */
  'connect_ai',
  /** Nothing booked here and no books moved in, while Kom igång is open, for a company that did not start afresh. */
  'move_books',
  /** No bank row has ever come in, or the books' bank stops long ago (`date`: the first day missing). */
  'bank_file',
  /** This month's salaries, when their payday is within DEADLINE_SOON_DAYS or has passed and the run is not booked. */
  'payroll',
  /** Bank rows, tax account events and uploaded documents to book. */
  'book',
  /** Purchases whose receipt is missing. */
  'receipts',
  /** Bills to pay, approve, or pay back to someone who paid with their own money. */
  'pay',
  /** Customers who have not paid by the due date. */
  'overdue_invoices',
  /** A declaration or payment to Skatteverket due soon. */
  'deadline',
  /** Accounts to check against the bank and the tax account. */
  'reconcile',
  /** A finished financial year that is not closed. */
  'year_end',
  /** A year closed here whose annual report is still to hand in (a form that files one). */
  'annual_report',
  /** Nothing waits. */
  'done',
  /** Nothing found, but a count could not be read: never said to be done. */
  'not_read',
] as const

export type NextThingKind = (typeof NEXT_THING_ORDER)[number]

/** Kvitton, the menu's receipts page for every company: what misses its receipt stands first, with one place to upload. */
export const RECEIPTS_HREF = '/e/general/invoice-inbox'

/** What the pay step is made of, each with the page where it is done. */
export const PAY_PAGES = [
  ['attested_to_pay', '/supplier-invoices?tab=to_pay'],
  ['supplier_invoice_approval', '/supplier-invoices?tab=registered'],
  ['expense_payout', '/expenses'],
  ['skattekonto_payment_due', '/skattekonto'],
] as const satisfies readonly (readonly [WorklistCategory, string])[]

/** A deadline closer than this is the thing to do now; a later one is only named once all is done. */
export const DEADLINE_SOON_DAYS = 14

/** The books' bank rows stopping this many days before today, with no bank connected: the statements since are the person's to bring in. */
export const BANK_BEHIND_DAYS = 45

/** Which deadline it is, so Hem can mark it done in one press, and where outside the app it is done, when that is known. */
export interface DeadlineWhere {
  /** deadlines.id. Absent: not read. */
  id?: string
  /** The authority's own e-service for it ("Anmäl verklig huvudman": Bolagsverket's), else null. */
  doneAt?: string | null
}

/** The facts the next thing is picked from, all counted from the books (read-facts.ts). */
export interface NextThingFacts {
  /** The worklist's counts (lib/worklist, the same counts as the menu's). A missing category is 0. */
  counts: Partial<Record<WorklistCategory, number>>
  /** At least one count could not be read and answered zero. */
  incomplete: boolean
  /** Open questions put to the company. */
  openQuestions: number
  /**
   * What the app itself waits on Att godkänna for (staged by the app: the rule
   * questions, "Ska Uber bokföras av sig själv?", and a mailed SIE file's
   * import), as many as the page lists. The worklist's 'suggestion' count holds
   * the rule questions too, with the app's other offers, but stops at three:
   * the larger of the two counts. Absent: not read.
   */
  appQuestions?: number
  /** Booked purchases whose receipt has come and waits in a proposal: not missing (Kvitton says Väntar på ditt ja). Absent: none left out. */
  receiptsWaiting?: number
  ai: {
    /** Any agent is connected for this person. */
    connected: boolean
    /** Which AI a chat can be opened in, when known. */
    client: AiClient | null
    /** The person chose to go on without an AI (Kom igång's Hoppa över). */
    skipped: boolean
  }
  setup: {
    /** Kom igång is still open. */
    open: boolean
    /** Something is booked here, or books were moved in. */
    booksIn: boolean
    /** The company said it starts afresh (Kom igång's "Det här är ny verksamhet"): there are no old books to move. Absent: not said. */
    fresh?: boolean
    /** A bank row has come in, or a bank is connected. */
    bankIn: boolean
    /** The day of the newest bank row in the books. Absent: not read. */
    bankThrough?: string | null
    /** A bank is connected and sends its rows by itself. */
    bankLive?: boolean
  }
  /** The next open deadline from today on. */
  nextDeadline: ({ title: string; dueDate: string; vat: boolean; /** The annual report's filing to Bolagsverket. */ annualReport?: boolean } & DeadlineWhere) | null
  /** The oldest open deadline already past its day, not VAT (an AGI, a tax return). Absent: not read. */
  overdueDeadline?: ({ title: string; dueDate: string; annualReport: boolean } & DeadlineWhere) | null
  /** The oldest financial year that has ended and is not closed. */
  yearToClose: { periodId: string; start: string; end: string } | null
  /** The newest year closed here whose annual report is still to hand in, and its last day (annual-standing.ts). Absent: not read. */
  yearToFile?: { periodId: string; start: string; end: string; due: string } | null
  /** This month's salaries when they are due (payroll-due.ts): employees paid, the payday, the month. Null or absent: not due. */
  payroll?: { employees: number; payday: string; month: string } | null
  /**
   * VAT periods of the open years that have ended with no return on record as
   * filed (vat-standing.ts), and the oldest one's last day. `span`: the periods as one stretch of months
   * when no filed one stands between them (VatStanding.unfiledSpan). Absent: not read.
   */
  vatUnfiled?: { count: number; oldestEnd: string; span?: { periodType: 'monthly' | 'quarterly' | 'yearly'; start: string; end: string } | null } | null
  /** A read-only member is shown the work but hands nothing over. */
  canWrite: boolean
  /** Today in Stockholm, YYYY-MM-DD. */
  today: string
}

export interface NextThing {
  kind: NextThingKind
  who: NextThingWho
  /** How many it is about (rows, proposals, receipts); null when the sentence names none. */
  count: number | null
  /** Where the person does it, or looks at it, in the app. */
  href: string
  /** For the AI: the get_task kind its prompt starts. Null when the person does it. */
  task: string | null
  /** A date the sentence names: a deadline, the last day of the year to close. */
  date: string | null
  /** The deadline's own title, as the deadlines page shows it. */
  title: string | null
  /** For the year to close: its period. */
  periodId: string | null
  /** Where the person can do it without their AI, when the thing is to connect one. */
  byHand: string | null
  /** For a deadline the person does: which one (deadlines.id), so it can be marked done where it is shown. */
  deadlineId?: string | null
  /** For a deadline done outside the app: the authority's e-service. */
  doneAt?: string | null
}

const n = (facts: NextThingFacts, ...categories: WorklistCategory[]): number =>
  categories.reduce((sum, category) => sum + Math.max(0, facts.counts[category] ?? 0), 0)

const daysBetween = (fromIso: string, toIso: string): number =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000)

const dayAfter = (iso: string): string => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/** The books' bank stops more than BANK_BEHIND_DAYS back and no bank sends its rows by itself. */
function bankBehind(facts: NextThingFacts): boolean {
  const through = facts.setup.bankThrough
  return !!through && facts.setup.bankLive !== true && daysBetween(through, facts.today) > BANK_BEHIND_DAYS
}

const deadlineWhere = (deadline: DeadlineWhere): Pick<NextThing, 'deadlineId' | 'doneAt'> => ({ deadlineId: deadline.id ?? null, doneAt: deadline.doneAt ?? null })

function thing(kind: NextThingKind, who: NextThingWho, href: string, rest: Partial<NextThing> = {}): NextThing {
  return { kind, who, href, count: null, task: null, date: null, title: null, periodId: null, byHand: null, ...rest }
}

/**
 * Everything that applies now, in order. The first is the thing to do; the
 * rest is what follows, for the AI to be told and for the bar.
 */
export function listNextThings(facts: NextThingFacts): NextThing[] {
  const out: NextThing[] = []
  // Work the AI does goes to the person instead when no AI can take it.
  const aiCan = facts.ai.connected && facts.canWrite
  const byAi = (kind: NextThingKind, href: string, task: string, rest: Partial<NextThing> = {}): NextThing =>
    aiCan ? thing(kind, 'ai', href, { task, ...rest }) : thing(kind, 'you', href, rest)

  const paymentProblems = n(facts, 'payment_failed', 'payment_paid_twice')
  if (paymentProblems > 0) out.push(thing('payment_problem', 'you', '/payments', { count: paymentProblems }))

  const toSign = n(facts, 'payments_to_sign', 'documents_to_sign', 'return_to_sign', 'supplier_payee_change')
  if (toSign > 0) {
    const href =
      n(facts, 'payments_to_sign') > 0 ? '/payments'
        : n(facts, 'documents_to_sign') > 0 ? '/signering'
          : n(facts, 'return_to_sign') > 0 ? '/deadlines'
            : '/supplier-invoices'
    out.push(thing('sign', 'you', href, { count: toSign }))
  }

  // The app's own questions ("Ska Uber bokföras av sig själv?") wait on the same page as the AI's proposals.
  const proposals = n(facts, 'pending_operations') + Math.max(0, facts.appQuestions ?? 0, n(facts, 'suggestion'))
  if (proposals > 0) out.push(thing('approve', 'you', '/pending', { count: proposals }))

  if (facts.openQuestions > 0) out.push(thing('answer', 'you', '/questions', { count: facts.openQuestions }))

  const toBook = n(facts, 'book_transaction', 'book_skattekonto', 'inbox_document')
  const receipts = Math.max(0, n(facts, 'verifikat_missing_document') - Math.max(0, facts.receiptsWaiting ?? 0))
  // Connecting the AI comes first: the rest of the work is the AI's.
  if (!facts.ai.connected && !facts.ai.skipped && facts.canWrite) {
    // byHand: where the work the AI would do can be done without one.
    out.push(thing('connect_ai', 'you', '/connect-ai', { byHand: toBook > 0 ? '/att-bokfora' : receipts > 0 ? RECEIPTS_HREF : null }))
  }

  // Moving the old books is offered while Kom igång is open: closing it is the person's answer (no old books, or later).
  if (facts.setup.open && !facts.setup.booksIn && !facts.setup.fresh) out.push(thing('move_books', 'you', '/import?mode=sie'))
  if (!facts.setup.bankIn) out.push(thing('bank_file', 'you', '/import?mode=bank'))
  else if (bankBehind(facts)) {
    // Only the person has what the bank did since: nothing after it can be booked or checked against the bank.
    out.push(thing('bank_file', 'you', '/import?mode=bank', { date: dayAfter(facts.setup.bankThrough as string) }))
  }

  // Salaries on time come before the booking backlog.
  if (facts.payroll && facts.payroll.employees > 0) {
    out.push(byAi('payroll', '/salary', 'payroll', { count: facts.payroll.employees, date: facts.payroll.payday }))
  }

  // An annual report past its last day comes before the booking backlog too: Bolagsverket's late fee grows with time.
  const filing = facts.yearToFile
  const annualReport = filing
    ? // The annual report's own skill: the year-end skill is for closing the year, which is done.
      byAi('annual_report', `/bookkeeping/year-end/arsredovisning?period=${encodeURIComponent(filing.periodId)}`, 'skill:arsredovisning', { date: filing.due, periodId: filing.periodId })
    : null
  const annualLate = !!filing && isPastDue(filing.due, facts.today)
  if (annualReport && annualLate) out.push(annualReport)

  // A deadline already past its day (an AGI, a tax return), before the backlog too. An annual report one is
  // left to the year to file or to close above and below, which name it.
  const lateDeadline = facts.overdueDeadline
  if (lateDeadline && !(lateDeadline.annualReport && (facts.yearToFile || facts.yearToClose))) {
    out.push(thing('deadline', 'you', '/deadlines', { date: lateDeadline.dueDate, title: lateDeadline.title, ...deadlineWhere(lateDeadline) }))
  }

  if (toBook > 0) out.push(byAi('book', '/att-bokfora', 'bookkeep', { count: toBook }))
  if (receipts > 0) out.push(byAi('receipts', RECEIPTS_HREF, 'agent:kvittojakten', { count: receipts }))

  const toPay = n(facts, ...PAY_PAGES.map(([category]) => category))
  if (toPay > 0) {
    // The page of the first kind that waits, in PAY_PAGES' order: the invoices to pay list neither an utlägg nor the tax account.
    const waiting = PAY_PAGES.filter(([category]) => n(facts, category) > 0)
    out.push(thing('pay', 'you', waiting[0][1], { count: toPay }))
  }

  const overdue = n(facts, 'overdue_invoice')
  if (overdue > 0) out.push(thing('overdue_invoices', 'you', '/invoices?status=overdue', { count: overdue }))

  // VAT periods that are over with no return filed here: filed elsewhere (to be marked) or still to file.
  if (facts.vatUnfiled && facts.vatUnfiled.count > 0) {
    out.push(byAi('deadline', '/reports/vat-declaration', 'vat', { count: facts.vatUnfiled.count, date: facts.vatUnfiled.oldestEnd }))
  }

  const deadline = facts.nextDeadline
  // A VAT return falls due after its period has ended, so the unfiled periods above already name it: never one period twice.
  const vatNamed = !!facts.vatUnfiled && facts.vatUnfiled.count > 0
  // Nor the annual report's own deadline, while the year to file names it below with its last day.
  const annualNamed = !!facts.yearToFile && !!deadline && facts.yearToFile.due === deadline.dueDate
  if (deadline && !(deadline.vat && vatNamed) && !(deadline.annualReport && annualNamed) && daysBetween(facts.today, deadline.dueDate) <= DEADLINE_SOON_DAYS) {
    const rest = { date: deadline.dueDate, title: deadline.title }
    out.push(deadline.vat ? byAi('deadline', '/reports/vat-declaration', 'vat', rest) : thing('deadline', 'you', '/deadlines', { ...rest, ...deadlineWhere(deadline) }))
  }

  const reconcile = n(facts, 'reconciliation_due')
  if (reconcile > 0) out.push(byAi('reconcile', '/reconciliation', 'month-close', { count: reconcile }))

  const year = facts.yearToClose
  if (year) {
    out.push(byAi('year_end', `/bookkeeping/year-end?period=${encodeURIComponent(year.periodId)}`, 'year-end', { date: year.end, periodId: year.periodId }))
  }

  // After the year-end, its annual report while its day is still ahead: the AI prepares it, the person signs and hands it in.
  if (annualReport && !annualLate) out.push(annualReport)

  return out
}

/** The one thing to do now: the first that applies, else done (or not read, when a count failed). */
export function pickNextThing(facts: NextThingFacts): NextThing {
  const first = listNextThings(facts)[0]
  if (first) return first
  if (facts.incomplete) return thing('not_read', 'you', HEM_ALL_HREF)
  const deadline = facts.nextDeadline
  return thing('done', 'you', '/deadlines', deadline ? { date: deadline.dueDate, title: deadline.title } : {})
}
