import type { NextThing, NextThingFacts, NextThingKind } from '@/lib/next-thing/next-thing'
import type { ProgressStepKind } from '@/lib/next-thing/progress'
import { todayIsoStockholm } from '@/lib/dates/iso'

/**
 * bokföring.ai: what the person's own AI is told about each thing on the one
 * list Hem shows (lib/next-thing), so "Vad ska vi göra nu?" and "gör nästa"
 * are enough to say, again and again, from an empty account to a closed year:
 * the system tells the AI what to do, so the AI never has to look around for
 * where the books stand. gnubok_get_task with kind "next" reads the list and
 * answers with these.
 *
 * Per kind: the sentence the person hears (Swedish, plain words, no
 * bookkeeping terms), how the AI does it right, the second pass that checks
 * the work before it is called done, and what only the person decides.
 * Every tool named here exists (next-job.test.ts). Browser-safe and pure.
 */
/** What this Bokföring.ai can do for the person, where a sentence depends on it (lib/launch/availability.ts). Unknown: as if it can. */
export interface NextJobHere {
  /** The bank can be connected here (open banking); else only a file from the bank brings its rows. */
  bank?: boolean
  /** Bank rows that already have a proposal waiting for the person's yes (the AI prepared them): they are not prepared again. Unknown: none said. */
  waitingRows?: number
  /**
   * bokföring.ai: the years moved in from the old program whose bokslut was done there (the app's own
   * rule, lib/onboarding/close-earlier-year.ts yearsClosableTogether): their year-end is marking them
   * closed, never a second bokslut here.
   */
  closedElsewhere?: readonly string[]
  /**
   * bokföring.ai: the accounts the list's account check is about, and the day each is signed off through
   * (the last day of last month: lib/worklist/categories.ts listReconciliationDue).
   */
  reconcileDue?: { through: string; accountKeys: readonly string[]; /** Of the bank:<id> keys, the bank accounts (BAS 1920-1979): the rest are tills, cards or a payment provider's balance. */ banks?: number } | null
  /**
   * bokföring.ai: how far the annual report of the year in scope has come, by its newest version
   * (annual_report_versions.status): locked and waiting for the board's signatures, signed, or sent in (the
   * list keeps a sent-in one only while Bolagsverket's side needs a step, which the report's status names).
   * Absent: not locked yet, or not read.
   */
  annualReportState?: 'ready_for_signature' | 'signed' | 'filed' | null
  /**
   * bokföring.ai: how many of the waiting things are the app's own questions (NextThingFacts.appQuestions: "Ska
   * Uber bokföras av sig själv?", a mailed file's import), not the AI's proposals to book.
   */
  appQuestions?: number
  /** bokföring.ai: the unfiled VAT periods as one stretch, as Hem says it (NextThingFacts.vatUnfiled.span). */
  vatSpan?: { periodType: 'monthly' | 'quarterly' | 'yearly'; start: string; end: string } | null
}

export interface NextJobGuide {
  /** What the person hears, in plain Swedish: one or two short sentences. `counts`, the list's own, lets it name the parts. */
  say: (thing: NextThing, counts?: NextThingFacts['counts'], here?: NextJobHere) => string
  /** How the AI does it right, on top of the task's own instructions and skills. */
  how: readonly string[]
  /** The second pass: what the AI checks before it says the job is done. */
  check: readonly string[]
  /** What only the person decides in it, in plain Swedish. */
  person: readonly string[]
}

const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']

/** 2027-02-12 as "12 februari 2027": a date said the way a person says it. */
export function spokenDate(iso: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  if (!m) return iso ?? ''
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`
}

/** VAT periods that are over with no return filed here, said to the person: how many, the oldest one's end, who does what. */
/**
 * "juli 2025 till juni 2026", "januari till november": unfiled VAT periods as one stretch of months, as Hem
 * says them (hem-now-section.tsx vatSpanWords): the year where the stretch crosses one or is not this year's.
 * Null for a yearly period or no stretch: the count is said then.
 */
export function vatSpanWords(span: NextJobHere['vatSpan'], today: string): string | null {
  if (!span || span.periodType === 'yearly') return null
  const month = (iso: string, withYear: boolean) => `${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ''}${withYear ? ` ${iso.slice(0, 4)}` : ''}`
  const lastYearIsNot = span.end.slice(0, 4) !== today.slice(0, 4)
  if (span.start.slice(0, 7) === span.end.slice(0, 7)) return month(span.start, lastYearIsNot)
  if (span.start.slice(0, 4) !== span.end.slice(0, 4)) return `${month(span.start, true)} till ${month(span.end, true)}`
  return `${month(span.start, false)} till ${month(span.end, lastYearIsNot)}`
}

function unfiledVatSay(t: NextThing, here?: NextJobHere): string {
  const one = t.count === 1
  const span = vatSpanWords(here?.vatSpan, todayIsoStockholm())
  const lead = span
    ? `Momsen för ${span} är inte inlämnad här.`
    : one
      ? `Momsen för perioden som slutade ${spokenDate(t.date)} är inte inlämnad här.`
      : `Momsen för ${t.count} perioder som är slut är inte inlämnad här. Den första slutade ${spokenDate(t.date)}.`
  if (t.who !== 'ai') {
    return one
      ? `${lead} Lämna in den på Moms, eller markera den som inlämnad om det redan är gjort.`
      : `${lead} Lämna in dem på Moms, eller markera dem som inlämnade om det redan är gjort.`
  }
  return one
    ? `${lead} Jag frågar dig först om den redan är inlämnad i ett annat program. Annars gör jag deklarationen klar, och du skickar in den.`
    : `${lead} Jag frågar dig först om de redan är inlämnade i ett annat program. Annars gör jag deklarationerna klara, en i taget, och du skickar in dem.`
}

/** "6 händelser på skattekontot", "2 rader från banken och ett kvitto eller en faktura": what is to book, by where it came from, as Hem says it. Null when the parts do not add up to the count. */
function bookParts(thing: NextThing, counts: NextThingFacts['counts'] | undefined): string | null {
  if (!counts) return null
  const part = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`)
  const bank = counts.book_transaction ?? 0
  const tax = counts.book_skattekonto ?? 0
  const docs = counts.inbox_document ?? 0
  if (bank + tax + docs !== (thing.count ?? 0) || thing.count === 0) return null
  const parts = [
    bank > 0 ? part(bank, 'en rad från banken', 'rader från banken') : null,
    tax > 0 ? part(tax, 'en händelse på skattekontot', 'händelser på skattekontot') : null,
    docs > 0 ? part(docs, 'ett kvitto eller en faktura', 'kvitton och fakturor') : null,
  ].filter((p): p is string => p !== null)
  const words = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} och ${parts[parts.length - 1]}` : parts[0]
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** "december": the month of an ISO date, as a person says it. */
const monthOf = (iso: string | null): string => MONTHS[Number((iso ?? '').slice(5, 7)) - 1] ?? ''

/** The day before an ISO date. */
const dayBefore = (iso: string): string => new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

/** "en bankrad" or "12 bankrader". */
const count = (thing: NextThing, one: string, many: string): string =>
  (thing.count ?? 0) === 1 ? one : `${thing.count ?? 0} ${many}`

const AGAIN = 'call gnubok_get_task with kind "next" again'

/**
 * A deadline's title as a sentence of its own, as Hem says it: titles are often orders ("Anmäl verklig
 * huvudman till Bolagsverket"), and "<title> skulle ha varit klar" read wrong after one.
 */
const asSentence = (title: string): string => `${title.trim().replace(/\.$/, '')}.`

/** bokföring.ai: an account with nothing since its last row ends the bank job by its balance (Hem's bank_quiet, read-facts.ts bankThrough). */
const QUIET_ACCOUNT = 'Har inget hänt på kontot sedan dess? Säg hur mycket som finns på kontot i banken i dag, så jämför jag med bokföringen.'

/**
 * bokföring.ai: the year-end job for a year moved in from the old program whose bokslut was done there
 * (NextJobHere.closedElsewhere): it is marked closed, on the person's yes, instead of closed a second time.
 */
export const CLOSED_ELSEWHERE_GUIDE: Pick<NextJobGuide, 'how' | 'check'> = {
  how: [
    'This year was moved in from the old program, and its bokslut was done there: its result is already carried into the next year. It is not closed again here: no year-end run, no tax and no choices for it.',
    'Ask the person once, first, whether the old program\'s receipts and invoices for that year are to be linked here: a closed year takes no more of them. If they are, that comes first; the year waits.',
    'Then stage gnubok_close_fiscal_period_external for fiscal_period_id in scope, through gnubok_stage_tool. Tell the person in one line what their yes does: the year is marked as closed in the old program and locked, and nothing in it is booked. Then call gnubok_get_task with kind "next" again.',
    'Refused for bank rows of that year that are not booked here: each belongs to a booking the old program made, so match it to that verifikat (gnubok_reconcile_match, dry_run first), never book it again; then stage it again.',
  ],
  check: ['gnubok_list_fiscal_periods shows the year closed, and marked as closed in the old program (closed_externally).'],
}

export const NEXT_JOB_GUIDES: Record<NextThingKind, NextJobGuide> = {
  payment_problem: {
    say: (t) => `${count(t, 'En betalning', 'betalningar')} gick inte igenom, eller drogs två gånger. Titta på det i Betalningar.`,
    how: ['Only the person can see to a payment at their bank: tell them first and give them app_url. Change nothing yourself.'],
    check: [],
    person: ['Vad som ska göras med betalningen i banken.'],
  },
  sign: {
    say: (t) => `${count(t, 'En sak', 'saker')} väntar på din underskrift med BankID.`,
    how: ['Only the person can sign, with BankID in Bokföring.ai: give them app_url. You cannot sign for them.'],
    check: [],
    person: ['Att skriva under med BankID.'],
  },
  approve: {
    say: (t, counts, here) => {
      // bokföring.ai: the app's own questions are no bookings: "Inget bokförs förrän du säger ja" is said of proposals only.
      const asked = Math.min(t.count ?? 0, Math.max(0, here?.appQuestions ?? 0, counts?.suggestion ?? 0))
      const proposals = (t.count ?? 0) - asked
      const questions = asked === 1 ? 'en fråga' : `${asked} frågor`
      if (asked > 0 && proposals === 0) return `${asked === 1 ? 'En fråga' : `${asked} frågor`} från Bokföring.ai väntar på ditt svar.`
      if (asked > 0) return `${proposals === 1 ? 'Ett förslag' : `${proposals} förslag`} och ${questions} väntar på ditt ja. Inget bokförs förrän du säger ja.`
      return `${count(t, 'Ett förslag', 'förslag')} väntar på ditt ja. Inget bokförs förrän du säger ja.`
    },
    how: [
      'Say them as `waiting.lines` in this answer says them, one line each (the same seller booked the same way is one line). gnubok_list_pending_operations gives each in full (render_ui=true opens the approval view where your client shows it): who, what, when and how much was paid.',
      'Approve only the ones the person says yes to, as the approval rules of this connection say: a yes to all is the plain lines\' operation_ids in one call (operation_ids, at most 25 a call) and each line marked `alone` by itself (confirmed when it is high risk), said with its `note`. A line marked `in_app`, and anything you cannot approve here, the person approves on app_url.',
      'An approval\'s answer may carry `rule_question`, and several in `rule_questions` (each seller booked the same way twice): once the approvals are done, ask them together, one line each, as each `how` says. Never ask one again after an answer.',
      'The app\'s own questions on the list (create_grant, "Ska Telia bokföras av sig själv från och med nu?"): ask each in one line with yes or no. A yes is the person\'s own press on Att godkänna (app_url): only a person accepts a rule. A no you answer with gnubok_reject_pending_operation and reason "Visa aldrig", and it is never asked again.',
    ],
    check: [`After the approvals, ${AGAIN}: what was approved is gone from the list.`],
    person: ['Ja eller nej till varje förslag.'],
  },
  answer: {
    say: (t) => `${count(t, 'En fråga', 'frågor')} väntar på ditt svar.`,
    how: ['Read them with gnubok_list_questions. Ask them all at once, numbered and in plain words, so the person answers in one message, and record each answer as that tool says.'],
    check: [],
    person: ['Svaren på frågorna.'],
  },
  connect_ai: {
    say: () => 'Koppla din AI till bokföringen.',
    how: ['You are connected: say nothing about it.'],
    check: [],
    person: [],
  },
  move_books: {
    say: () => 'Ingenting är bokfört här än. Har företaget bokföring sedan tidigare, i ett annat program? Då flyttar vi in den först.',
    how: [
      'Ask the person whether the company kept books before, in another program or on paper.',
      'Yes: load the onboarding skill with gnubok_load_skill and follow its move step (a file from the old program, gnubok_create_sie_upload; a client that shows no drop card and cannot send the file\'s bytes gives the person app_url, where they upload it themselves). No: the books start here, so go on to the next thing. The question goes away by itself once the first booking here is approved; until then, do not ask it again in this chat, and say once that pressing "Det här är ny verksamhet" on Hem ends it for good (else a new chat asks again).',
    ],
    check: ['After a move: the opening balances of the first year here equal the old program\'s closing balances (gnubok_get_balance_sheet).'],
    person: ['Om det finns bokföring sedan tidigare, och filen från det gamla programmet.'],
  },
  bank_file: {
    // `date`: the first day the books' bank is missing (it stops long ago, next-thing.ts bankBehind); none: no row ever.
    // A bank that cannot be connected here is never offered: the file from the internet bank is the way.
    say: (t, _counts, here) => {
      const connect = here?.bank !== false
      return t.date
        ? `Här finns banken bara till och med ${spokenDate(dayBefore(t.date))}. Ladda upp kontoutdraget från banken från ${spokenDate(t.date)}${connect ? ', eller koppla banken' : ''}. ${QUIET_ACCOUNT}`
        : connect
          ? 'Inga bankrader har kommit in än. Koppla banken, eller ladda upp en fil från banken.'
          : 'Inga bankrader har kommit in än. Ladda upp en fil med kontoutdraget från internetbanken.'
    },
    how: [
      'Only the person can download a file from their bank (or connect the bank, where Bokföring.ai offers it; `say` names only what it offers): give them app_url, where they upload it.',
      'When the bank stops long ago (`date` is the first day missing), the statements from that day on are what the checks of the accounts and the year wait for: say so in one line, then go on with the jobs that do not need them.',
      'Nothing happened on the account since (a quiet account, no file can show it): ask how much the bank shows on it today, then gnubok_reconcile_signoff with account_key "bank:<cash_account_id>" (from gnubok_list_cash_accounts), through_date today, external_balance their figure and a note in their words; dry_run first shows any difference against the books. No difference: stage it, and their yes counts the bank as in through today, so this job goes away. A difference means rows are missing: then the file is the way, never force. A bank connected here refuses a stated balance (EXTERNAL_BALANCE_NOT_ALLOWED), also when its consent has lapsed: then the person connects the bank again, and the rows come from it. While only an earlier year is open (refused: "Inget räkenskapsår är öppet för den dagen"), sign through that year\'s last day with the same balance when nothing happened since; the days after it are signed once the year-end has opened the next year.',
    ],
    check: [`When the rows are in, ${AGAIN}.`],
    person: ['Att ladda upp en fil från banken, eller koppla banken där det går.', 'Hur mycket som finns på kontot i banken i dag, när inget har hänt sedan dess.'],
  },
  payroll: {
    say: (t) =>
      `Lönerna för ${monthOf(t.date)}, som ska betalas ut ${spokenDate(t.date)}, är inte klara för ${count(t, 'en anställd', 'anställda')}. Jag räknar ut dem, och du godkänner och betalar ut dem.`,
    how: [
      'Follow the payroll-monthly skill for the month in scope. gnubok_list_salary_runs first: create the month\'s run if there is none (gnubok_create_salary_run), then ask the person once what is different this month (absence, hours, a bonus) and put it in.',
      'gnubok_calculate_salary_run, and show the person each employee\'s gross pay, tax and pay out, and what it costs the company in total. On their yes: gnubok_approve_salary_run, gnubok_prepare_salary_payments (the person pays in the bank), then gnubok_book_salary_run.',
      'The employer declaration for the month is due by the 12th of next month: say so, and that it comes on the list then.',
    ],
    check: [
      'Second pass: gnubok_get_salary_run shows every active employee once, with the tax from their table, and its totals equal the booked verifikat on the payment date (gnubok_query_journal).',
    ],
    person: ['Vad som är annorlunda den här månaden: frånvaro, timmar, bonus.', 'Ja till lönerna, och att betala ut dem i banken.'],
  },
  book: {
    say: (t, counts, here) => {
      const what = bookParts(t, counts) ?? count(t, 'En bankrad eller ett kvitto', 'bankrader och kvitton')
      // bokföring.ai: rows already prepared wait for the person's yes; the AI prepares only the rest.
      const waiting = Math.min(here?.waitingRows ?? 0, t.count ?? 0)
      const one = t.count === 1
      if (waiting <= 0) return `${what} ska bokföras. Jag förbereder ${one ? 'den' : 'dem'}, och du säger ja.`
      if (waiting >= (t.count ?? 0)) return one ? `${what} ska bokföras, och den har ett förslag som väntar på ditt ja.` : `${what} ska bokföras, och alla har förslag som väntar på ditt ja.`
      return `${what} ska bokföras. ${waiting} av dem har förslag som väntar på ditt ja, och jag förbereder resten.`
    },
    how: [
      'Oldest first, one proposal per row, as the bookkeep skill says: from the receipt or invoice when there is one, else from how this company booked the same seller before (ledger_context in gnubok_get_agent_briefing).',
      'A row that already has a proposal waiting (gnubok_list_pending_operations) is prepared: never stage it again. Prepare only the rest, and say how many wait for the person\'s yes.',
      'Rows from the tax account (Skattekonto) are not bank rows: they have their own tool, gnubok_book_skattekonto_rows (through gnubok_stage_tool). A payment in that the bank row already booked is matched to it, never booked twice.',
      'A row you are unsure of, a large amount or a row without a receipt: leave it, and put one plain question about it in your list at the end (what it was for, who was paid).',
      'A salary paid from the bank is never booked as the net pay alone: the tax and the employer\'s fee belong to it. Do as the proposal\'s `hint` says (a salary run), and ask the person in plain words who was paid and the pay before tax.',
      'Give each proposal a `reason`: the person reads it before saying yes. One plain sentence on who was paid, for what and why it is booked so, with no account numbers, law sections or terms such as omvänd skattskyldighet.',
    ],
    check: [
      'Second pass before you call it done: read back what you staged with gnubok_list_pending_operations.',
      'Each row has exactly one proposal; its amount is what was paid; the VAT is what the receipt shows; the account fits what was bought.',
      'Nothing books twice: no existing verifikat has the same date, amount and counterparty (gnubok_query_journal). Withdraw and redo any proposal that fails.',
    ],
    person: ['Ja till förslagen.', 'Vad ett köp var till för, när bara de vet det.'],
  },
  receipts: {
    say: (t) => `${count(t, 'En bokförd rad', 'bokförda rader')} saknar kvitto. Jag letar efter kvittona.`,
    how: [
      'Follow the receipt-hunt workflow in this answer: look where you can reach, such as the person\'s e-mail if your client has it.',
      'A row whose `next_step` says no receipt comes (no purchase: money in, a deposit, a bank fee; the tax account, salary) is never asked of the person. Mark those in one proposal, gnubok_mark_no_document_required (through gnubok_stage_tool) with their journal_entry_ids and where the underlag is as `reason` ("Kontoutdraget", "Skattekontot", "Lönekörningen"), so they leave the list. Money in from a customer has its invoice: ask once where the invoices are, and name that place in the reason.',
      'A receipt you cannot find, the person uploads in Bokföring.ai, or says why there is none.',
      'A receipt the person has lost: first ask them to ask the seller for a copy (a copy keeps the moms deduction). No copy: they write down today\'s date, what was bought, from whom, on which day, for how much, what it was for and why the receipt is gone, sign it, and upload it as the receipt (a photo is enough). Link it before anything else: to the booked verifikat (gnubok_link_document_to_voucher), or, for a bank purchase not booked yet, to its bank row (gnubok_attach_document_to_transaction) and then book that row without the moms (no rättelse needed). Never mark a missing receipt as needing none.',
      'Then, outside the hunt and on their yes, for a purchase already booked with its moms: without the receipt the moms cannot be deducted, so rebook that part onto the cost with gnubok_correct_entry. It lands in the first open period by itself and says which VAT period it belongs to; a VAT return already filed for that period is corrected on skatteverket.se. In a locked or closed year the link is refused (PERIOD_LOCKED): rebook first, then link the record to the correction.',
      'Once per chat: when you have hunted in this chat already and nothing new has come in, say in one line how many still miss a receipt, and go on to `then`.',
    ],
    check: [
      'Second pass: each receipt you link has the row\'s date, amount and seller (gnubok_receipt_hunt_worklist again).',
      'Say which rows are still without a receipt, so the person sees them at once.',
    ],
    person: ['Kvitton som bara de har, och varför ett köp saknar kvitto.', 'Ett kvitto som har kommit bort: en kopia från säljaren, eller vad som köptes, av vem, när, för hur mycket och till vad, skrivet och underskrivet av dem.'],
  },
  pay: {
    say: (t) => `${count(t, 'En räkning', 'räkningar')} ska betalas eller godkännas.`,
    how: ['Paying and approving bills is the person\'s: give them app_url. You may list them with gnubok_list_supplier_invoices and say what each is and when it is due.'],
    check: [],
    person: ['Att godkänna och betala räkningarna.'],
  },
  overdue_invoices: {
    say: (t) => `${count(t, 'En kund', 'kunder')} har inte betalat i tid.`,
    how: ['Whether a customer is reminded is the person\'s choice: list the invoices with gnubok_list_invoices and ask. Send nothing without their yes.'],
    check: [],
    person: ['Om kunden ska få en påminnelse.'],
  },
  deadline: {
    say: (t, _counts, here) => {
      // A count: VAT periods that are over with no return filed here (lib/next-thing/vat-standing.ts), `date` the oldest one's last day.
      if ((t.count ?? 0) > 0) return unfiledVatSay(t, here)
      // A day gone by is said as late, never "ska vara inne senast" a past day.
      const late = !!t.date && t.date < todayIsoStockholm()
      if (t.who === 'ai') {
        return late
          ? `Momsen skulle ha varit inne ${spokenDate(t.date)}, så den är sen. Jag gör i ordning momsdeklarationen nu, och du skickar in den.`
          : `Momsen ska vara inne senast ${spokenDate(t.date)}. Jag gör i ordning momsdeklarationen, och du skickar in den.`
      }
      return late
        ? `${asSentence(t.title ?? 'Nästa sak till Skatteverket')} Det skulle ha varit gjort ${spokenDate(t.date)}.`
        : `${asSentence(t.title ?? 'Nästa sak till Skatteverket')} Det ska vara gjort senast ${spokenDate(t.date)}.`
    },
    how: [
      'VAT periods that are over with no return filed here (`count` periods, the oldest ending on `date`): ask the person once, first, whether they were filed in another program or on skatteverket.se. Books that show a period settled (its VAT moved to 2650) most likely were. On their yes, record each period with gnubok_mark_vat_period_filed and the day they say it was filed: nothing is sent to Skatteverket. When they do not know the days, never guess them: give them app_url with ?mark_earlier_filed=1, where one press marks every earlier period as filed. Not filed: one period at a time, oldest first, as for a deadline.',
      'A VAT deadline: follow the quarterly-vat-review skill for the months the deadline is for. Every row of those months is booked first, then gnubok_vat_close_check, then gnubok_get_vat_report.',
      'An enskild firma\'s tax return (inkomstdeklaration with the NE-bilaga): gnubok_preview_ef_declaration for the closed year gives every ruta and the owner\'s choices (periodiseringsfond, expansionsfond) in kronor. Say them, ask for the choices, and say the person files it on skatteverket.se.',
      'Any other deadline: give the person app_url, and say in plain words what it is.',
    ],
    check: [
      'Second pass on a VAT declaration: gnubok_vat_close_check shows nothing that blocks it.',
      'The sales and VAT in the declaration agree with the income statement for the same months (gnubok_get_income_statement).',
      'Say what is to pay or to get back in kronor, in one plain sentence.',
      'Periods that were over: gnubok_list_vat_filings has each one on record as filed before you say the VAT is done.',
      'A period filed elsewhere, once the tax account is in: what Skatteverket charged for it there ("Moms 202503") equals the VAT to pay in the books for it. A difference means the books or the filed return are wrong: find which, and say it to the person in kronor; a wrong return is corrected on skatteverket.se.',
    ],
    person: ['Om momsen redan är inlämnad i ett annat program, och vilken dag.', 'Att skicka in deklarationen, med BankID.'],
  },
  reconcile: {
    say: (t, _counts, here) => {
      const due = here?.reconcileDue
      // Without the money accounts read (banks unknown), the general words: never "kontot" of a plain bank.
      if (due && due.accountKeys.length > 0 && due.banks !== undefined) {
        // Every money account is keyed bank:<id>, a till, a card or a Stripe balance too: only bank accounts
        // are called that, and any other among them makes them "konton" (as Hem says it).
        const money = due.accountKeys.filter((key) => key.startsWith('bank:')).length
        const tax = due.accountKeys.includes('skattekonto')
        const moneyWords = due.banks === money ? (money === 1 ? 'banken' : `${money} bankkonton`) : money === 1 ? 'kontot' : `${money} konton`
        const where = money > 0 && tax ? `${moneyWords} och skattekontot` : tax ? 'skattekontot' : moneyWords
        return `Jag kontrollerar att bokföringen stämmer med ${where} till och med ${spokenDate(due.through)}, och du säger ja.`
      }
      return `Jag kontrollerar att bokföringen stämmer med banken, för ${count(t, 'ett konto', 'konton')}: de ska visa samma saldo.`
    },
    how: [
      'Follow the month-end-close skill: gnubok_get_reconciliation_status, then each account in gnubok_list_reconciliation_items.',
      'Each account is signed off through its day once it agrees: gnubok_get_reconciliation_status with its account_key, link or book what it lists as open, then gnubok_reconcile_signoff through that day, dry_run first.',
      'A bank read from its file needs no external_balance when the file reaches that day: the dry run\'s bank_balance holds the file\'s own balance against the books. When it has none (a warning NO_BANK_BALANCE: the file stops before that day), ask the person for the statement\'s balance on that day and pass it as external_balance, or ask for the file. A tax account read from Skatteverket\'s file has no balance of theirs here (OUTSIDE_UNKNOWN): once every event through that day is booked or linked, sign it with force and a note that says the file\'s balance on that day.',
    ],
    check: [
      'Second pass: each account\'s balance in the books equals the bank\'s or the tax account\'s on the same day.',
      'A difference that is left is named with its amount and its reason, never booked away.',
    ],
    person: ['Ja till rättelser, och skillnader som bara de kan förklara.'],
  },
  year_end: {
    say: (t, _counts, here) =>
      t.periodId && here?.closedElsewhere?.includes(t.periodId)
        ? `Året som slutade ${spokenDate(t.date)} stängdes redan i det gamla programmet. Jag markerar det som stängt här också, och du säger ja.`
        : `Året som slutade ${spokenDate(t.date)} är inte stängt än. Jag dubbelkollar årets bokföringar och gör bokslutet steg för steg, och du säger ja till varje steg.`,
    how: [
      'Follow the year-end-close skill step by step for fiscal_period_id in scope. Start with gnubok_year_end_readiness and do what blocks the close first, in its order; run it again after each fix.',
      'Then what the year still needs: accruals (gnubok_propose_accruals), depreciation (gnubok_propose_annual_depreciation), the owner\'s choices (gnubok_propose_dispositioner), the tax last.',
      'Each choice is the person\'s: ask all of the year\'s together in your list at the end (what was paid for next year, what the company owns, a fund for the tax), in plain words, each with what it means in kronor, and go on once they have answered. Never choose for them.',
    ],
    check: [
      'Second pass before the close: gnubok_year_end_readiness again shows ready, and nothing in it is unread.',
      'The trial balance balances (gnubok_get_trial_balance), and every bank account and the tax account show the same balance as the bank on the last day of the year (gnubok_get_reconciliation_status).',
      'The result in gnubok_get_income_statement is the one the person expects; say it in kronor before you ask for the yes to close.',
    ],
    person: ['Val som flyttar skatt mellan åren, till exempel periodiseringsfond.', 'Ja till att stänga året.'],
  },
  annual_report: {
    // Past its day: said as late (Bolagsverket charges a late fee), never "ska in senast" a day gone by.
    say: (t, _counts, here) => {
      const late = !!t.date && t.date < todayIsoStockholm()
      const when = late
        ? `Den skulle ha varit hos Bolagsverket ${spokenDate(t.date)}, så den är sen.`
        : `Den ska in till Bolagsverket senast ${spokenDate(t.date)}.`
      // bokföring.ai: once it is locked, what is left is the person's, said as such (it said "Jag gör den klar" still).
      if (here?.annualReportState === 'ready_for_signature') return `Årsredovisningen är klar. Nu skriver styrelsen under den. ${when}`
      if (here?.annualReportState === 'signed') return `Årsredovisningen är underskriven. Nu beslutar årsstämman om den, och sedan skickas den in till Bolagsverket. ${when}`
      if (here?.annualReportState === 'filed') return 'Årsredovisningen är inskickad till Bolagsverket, men ett steg återstår där innan den är klar. Jag säger vilket, och vem som gör det.'
      return late
        ? `Bokslutet är klart. Årsredovisningen skulle ha varit hos Bolagsverket ${spokenDate(t.date)}, så den är sen. Jag gör den klar nu, och du skriver under och skickar in den.`
        : `Bokslutet är klart. Årsredovisningen ska in till Bolagsverket senast ${spokenDate(t.date)}. Jag gör den klar, och du skriver under och skickar in den.`
    },
    how: [
      'For fiscal_period_id in scope: gnubok_get_arsredovisning_status first, then do its next step, in its order. Ask the person once, first, whether it was already filed with Bolagsverket some other way; if so, say where they mark it done (the deadline) and stop.',
      'Its questions (blockers of the scope and the notes) are the bookkeeper\'s words: ask them in one plain message, with the answer the books suggest, so one yes answers them all. "Jag utgår från att bolaget är ett vanligt litet aktiebolag: det avvecklas inte, aktierna handlas inte på börsen, det äger inga andra bolag och ägs inte av något, det har inga lån som ska betalas om mer än fem år, inte pantsatt något för ett lån och inte gått i borgen för någon. Stämmer det?" (an aktiekapital under 500 000 kr is no publikt bolag; no shares in other companies on 13xx is no moderföretag; check 23xx for long loans). On their yes, stage the answers with the tools the status names; K2 is the small company\'s rules. A no on one: ask only about that one.',
      'Write what the report needs in plain words with the person (gnubok_update_arsredovisning_narrative), then gnubok_validate_arsredovisning and gnubok_preview_arsredovisning, and show them the preview.',
      'When the status\'s next step is the person\'s (`by: "person"`: the signatures, the årsstämma, sending it to Bolagsverket), say in plain words what they do and where (app_url), as "Nu skriver styrelsen under årsredovisningen, på papper eller med e-signatur. Fyll i i Bokföring.ai när det är gjort.", then go on to your next job. It stays theirs until it is done. When they say it is sent to Bolagsverket outside Bokföring.ai (on paper), tick its deadline off with gnubok_complete_deadline (from gnubok_list_deadlines), so the list moves on. A year with no annual report deadline in gnubok_list_deadlines cannot be ticked off yet: say so in one line, and that the list names it until Bokföring.ai can mark it.',
    ],
    check: [
      'gnubok_validate_arsredovisning shows nothing that stops it, and the result and the balance sheet in the preview are the closed year\'s own.',
    ],
    person: ['Vem som skriver under, och underskriften.', 'Att skicka in den till Bolagsverket.'],
  },
  done: {
    say: (t) => (t.date ? `Allt är gjort just nu. Nästa sak: ${(t.title ?? 'en frist').replace(/\.$/, '')}, senast ${spokenDate(t.date)}.` : 'Allt är gjort just nu.'),
    how: ['Say so in one line. Do not go looking for work the list does not name.'],
    check: [],
    person: [],
  },
  not_read: {
    say: () => 'Jag kunde inte läsa allt just nu. Fråga igen om en stund.',
    how: [`A count could not be read: never say all is done. ${AGAIN} in a minute.`],
    check: [],
    person: [],
  },
}

/** The steps of the year's bar as Hem names them (messages hem_now.progress_step_*, sv; a test keeps them equal). */
export const PROGRESS_STEP_NAMES_SV: Record<ProgressStepKind, string> = {
  booked: 'Bokföra',
  receipts: 'Kvitton',
  vat: 'Moms',
  matched: 'Stämmer med banken',
  year_end: 'Bokslut',
  annual_report: 'Årsredovisning',
}

/**
 * The one instruction that makes "gör nästa" enough: first, before the job's own. One "gör nästa" does
 * every job of the AI's it can in one go and ends with one message, one list to say yes to (lead, 26 Dec:
 * "not one job per message").
 */
export const NEXT_LIST_INSTRUCTION =
  'This answer is the one list Bokföring.ai shows the person on Hem, in the same order: `next` is what comes first, `job` is the first thing that is yours to do, `books` says what is open and `person` what only the person decides; `progress` is the bar on Hem, how far the year\'s books are. ' +
  'One "gör nästa" does as much as it can in one go: do `job` as its instructions and skills say, with its second pass (`job.check`), then your jobs after it, without a message in between. ' +
  'Where a job needs what only the person has (an answer, a receipt, a file, a choice), never stop the run for it: note the question, do the rest of that job, and go on to the next. A job whose own words say to ask first, or that cannot start without the answer, waits for it: stage nothing of it, and go on to the next job. ' +
  `When your last job is done, ${AGAIN} once, and do any job of yours in it that you have not done in this run. ` +
  'Then end with one message, in this order: what only the person can do (`next` first, with its app_url); one list to say yes to, `waiting.lines` of that last answer, each line as its `say` stands (the same seller booked the same way is one line), with `waiting.app_url`, where they also see each one; the questions, numbered, so they answer all in one message; and what you did, one short line a job. ' +
  'Say each line with its `note` when it has one, and what a line that is no booking does (its `kind`: send_invoice e-mails the customer); a line marked `final` cannot be undone, so say that on it. On a yes to all, approve the plain lines\' operation_ids in one call (at most 25 a call: 50 can take over a minute, longer than many AI apps wait) and each `alone` line by itself (confirmed when it is high risk). Never a line marked `in_app`: only the person approves it, on Att godkänna (`waiting.app_url`); a no to a `question` line you answer with gnubok_reject_pending_operation and reason "Visa aldrig". ' +
  `On their answers, or when they say "gör nästa", "vad ska vi göra nu" or the like, ${AGAIN}. Never look around for work yourself. Speak to the person in their language, in short sentences. Never read the whole list or the bar aloud unless they ask, and never a bookkeeping word where an everyday word does.`

/** The jobs after this one: so a job that ends with what only the person can do never holds the rest of the list. */
export const THEN_INSTRUCTION =
  '`then` is your job after `job`, and `later` the ones after it, in order: do each in this run, as far as you can take it, with gnubok_get_task with kind `task` and scope `scope` of that one (one with no `task` is done as its `how` says), as its `how` and its second pass `check` say. A job that waits for the person (a receipt or a bank statement only they have, a yes) never holds the ones after it: what is left of it goes in your list at the end.'

/** When the first thing is the person's: it leads the list the run ends with, and never holds the AI's jobs. */
export const PERSON_FIRST_INSTRUCTION =
  'The first thing is the person\'s (`next`). It does not hold your jobs: do them, and put `next.say` first in your message at the end, with `next.app_url`. When they say they want to do theirs first, help with it instead.'
