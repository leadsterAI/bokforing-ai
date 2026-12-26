/**
 * What a row of Inkorg shows before it is opened, in Inkommande's row
 * anatomy: who it is with (for the mark), its name, and under it the ask:
 * what the opened row's main button does, where the list already knows it,
 * else the plain question the row puts. Nothing here is worked out a second
 * time: the stage the row opens on (stageOf) decides the ask, a document
 * asks the Inkorg's own question for it (focusDecision, the question that
 * placed it in its group), a bank row's match is the one Att bokföra has,
 * and a proposal's amount is the one its review names (headlineAmount). An
 * account the list has not read is never named: the row then says the ask.
 *
 * Pure: no client, no I/O, no React. The list translates the ask.
 */
import { TRANSACTION_FALLBACK_DESCRIPTION, type PendingOperation } from '@/types'
import type { ToBookSuggestion } from '@/lib/bookkeeping/to-book'
import { namesSkatteverket } from '@/lib/bookkeeping/skatteverket-payment'
import { withoutCardToken } from '@/lib/documents/bank-match/card-token'
import { focusDecision, type DecisionQuestion } from '@/lib/inkorg/decision'
import { itemHeadline, type InkorgItem } from '@/lib/inkorg/items'
import type { AppQuestion } from '@/lib/questions/app-answer'
import type { EvidenceLine } from '@/lib/questions/evidence-lines'
import { stageOf } from '@/lib/worklist/decision-inbox'
import type { NextStepFigure, NextStepRow } from '@/lib/worklist/next-step-list'
import { headlineAmount } from '@/components/pending-operations/review-model'
import { plainFactsOf, titleName } from '@/components/pending-operations/plain-facts'

/** What the opened row asks, or the main button it opens on does. */
export type RowAsk =
  /** Words the row already holds: an open question, or why it is asked. */
  | { kind: 'text'; text: string }
  /** The Inkorg's question for a document (inkorg.q_*), with the day a bank row looks to have paid it. */
  | { kind: 'document'; question: DecisionQuestion; paidOn: string | null }
  /** A purchase addressed to another company (FocusDecision.addressedElsewhere): said before its own question. */
  | { kind: 'other_company' }
  /** Koppla to the match the product has for a bank row; null names no verifikat of its own. */
  | { kind: 'match'; suggestion: ToBookSuggestion | null }
  /** A supplier invoice whose payment a posted verifikat books: Koppla to it. */
  | { kind: 'link_paid'; voucher: string }
  | { kind: 'book_payment' }
  | { kind: 'book_salary'; period: string }
  | { kind: 'skattekonto' }
  | { kind: 'missing' }
  | { kind: 'pay'; dueDate: string; overdue: boolean }
  | { kind: 'approve'; amount: { value: number; currency: string | null } | null }
  | { kind: 'task' }
  | { kind: 'reading' }
  | { kind: 'expected' }
  /** A feed's rows, booked together: how many, since the oldest of them. */
  | { kind: 'fold_feed'; count: number; since: string | null }
  /** Purchases whose invoices wait in one portal: how many. */
  | { kind: 'fold_portal'; count: number }
  /** Bank rows the previous system already booked: how many, up to the day its books end. */
  | { kind: 'fold_previous'; count: number; cutoff: string }

export interface RowFace {
  /** The row's name; null when it has none (the list names it as Att bokföra does). */
  title: string | null
  /**
   * The title is the document's file name: shown, but never put in an
   * attribute (a label a session replay records unmasked), since a file name
   * can carry a personnummer.
   */
  titleIsFile?: boolean
  /**
   * Who the row is with, for its mark; null when it names nobody (a question
   * about nothing, a proposal with no party). Skatteverket wears its own mark.
   */
  counterpart: { name: string; logoUrl: string | null; skatteverket: boolean } | null
  ask: RowAsk | null
  /**
   * The day the ask leaves out because the date column says it ("Utrustning"
   * beside 2026-12-26): said after the ask where that column is hidden (a phone).
   */
  askWhen?: string
  /** The amount the opened row heads with, where the row carries none of its own (a question's bank row). */
  figure: NextStepFigure
}

export interface RowFaceSources {
  /** The Inkorg's items as read, by id. */
  items: ReadonlyMap<string, InkorgItem>
  /** The open questions as read, by id. */
  questions: ReadonlyMap<string, AppQuestion>
  /** The proposals as read, by id. */
  proposals: ReadonlyMap<string, Pick<PendingOperation, 'operation_type' | 'preview_data' | 'params'>>
  /** The Stockholm calendar day (yyyy-MM-dd) a due date is judged against. */
  today: string
}

/** The record a question is about, in the order its opened sheet prefers them. */
export function questionAbout(question: Pick<AppQuestion, 'evidence'>): { document: EvidenceLine | null; record: EvidenceLine | null } {
  const found = question.evidence.filter((line) => line.found)
  const document = found.find((line) => line.kind === 'document') ?? null
  const record = found.find((line) => line.kind === 'transaction') ?? found[0] ?? null
  return { document, record }
}

/** The party a proposal names in its preview, when it names one. */
function proposalParty(op: Pick<PendingOperation, 'preview_data'> | undefined): string | null {
  const data = (op?.preview_data ?? null) as Record<string, unknown> | null
  for (const key of ['supplier_name', 'customer_name'] as const) {
    const value = data?.[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

/**
 * A named party with its mark: Skatteverket's own, else the icon stored for
 * the document's sender. The bank's "Okänd transaktion" names nobody: the row
 * keeps it as its title and wears its group's icon, never a made-up mark.
 */
function party(name: string | null | undefined, item: InkorgItem | null): RowFace['counterpart'] {
  const trimmed = name?.trim()
  if (!trimmed || trimmed === TRANSACTION_FALLBACK_DESCRIPTION) return null
  return { name: trimmed, logoUrl: item?.logo_url ?? null, skatteverket: namesSkatteverket(trimmed) }
}

/**
 * A row's name as the list shows it: without the card token every purchase on
 * the card repeats ("KONTORSBUTIKEN K4821" -> "KONTORSBUTIKEN").
 * bokföring.ai: in the bank's own letters, as on every screen that shows a
 * bank's text (order F item 15). Set in title case only where it was all
 * capitals, the same row read two ways ("Bg-Bet.via Internet … Kvarnen I
 * Västra Götaland" here, "BG-BET.VIA INTERNET …" on the booking screen).
 */
export function shownTitle(name: string | null | undefined): string | null {
  const trimmed = name?.trim()
  return trimmed ? withoutCardToken(trimmed) : null
}

/**
 * What a row is, for the word the list shows where it has no name of its own
 * (no supplier, subject, sender, bank text or file): a bank row, a document,
 * a supplier invoice, a letter. Every row says what it is, never "Utan namn".
 */
export type RowKindWord = 'task' | 'supplier_invoice' | 'bank' | 'document' | 'other'

export function rowKindWord(row: NextStepRow): RowKindWord {
  const subject = row.subject
  if (subject.kind === 'task') return 'task'
  if (subject.kind === 'supplier_invoice') return 'supplier_invoice'
  if (subject.kind === 'reading') return 'document'
  if (subject.kind === 'to_book' && (subject.row.kind === 'bank' || subject.row.kind === 'document')) return subject.row.kind
  return 'other'
}

/**
 * The inbox item a row stands for, where it stands for one: a document to
 * book, one being read, a task. A bank row's found receipt is not the row: it
 * never names it.
 */
function itemOfRow(row: NextStepRow, items: RowFaceSources['items']): InkorgItem | null {
  const subject = row.subject
  const id =
    subject.kind === 'reading' || subject.kind === 'task'
      ? subject.inboxItemId
      : subject.kind === 'to_book' && subject.row.kind === 'document'
        ? subject.row.inboxItemId
        : null
  return id ? (items.get(id) ?? null) : null
}

export function rowFace(row: NextStepRow, sources: RowFaceSources): RowFace {
  // A document nothing names (an upload no reading reached) is named by its file: a title, never a counterpart.
  const item = shownTitle(row.name) ? null : itemOfRow(row, sources.items)
  const fileName = item ? itemHeadline(item).fileName : null
  const title = shownTitle(row.name) ?? fileName
  const plain: RowFace = { title, titleIsFile: title !== null && title === fileName, counterpart: party(row.name, null), ask: null, figure: row.figure }
  const subject = row.subject

  // Nothing waits for the person: what it waits for instead.
  if (row.place === 'pa_vag') {
    const item = subject.kind === 'reading' ? (sources.items.get(subject.inboxItemId) ?? null) : null
    return { ...plain, counterpart: party(row.name, item), ask: subject.kind === 'reading' ? { kind: 'reading' } : { kind: 'expected' } }
  }

  if (subject.kind === 'question') {
    const question = sources.questions.get(subject.questionId)
    if (!question) return plain
    const { document, record } = questionAbout(question)
    const about = record?.label ?? document?.label ?? null
    const figure =
      row.figure.amount == null && record?.amount != null
        ? { kind: record.kind === 'transaction' ? ('bank' as const) : ('document' as const), amount: record.amount, currency: record.currency ?? 'SEK' }
        : row.figure
    // Named for what it is about, as its opened sheet is; the question under it. With nothing to name, the question leads.
    if (about) return { title: shownTitle(about), counterpart: party(about, null), ask: { kind: 'text', text: question.question }, figure }
    return { title: question.question, counterpart: null, ask: question.why ? { kind: 'text', text: question.why } : null, figure }
  }

  if (subject.kind === 'proposal') {
    const op = sources.proposals.get(subject.operationId)
    // Who it concerns in plain words, as Att godkänna's row says it (plain-facts.ts):
    // "Clas Ohlson", never the proposal's kind ("Kategorisera: Kortköp 221220 CLAS OHLSON …").
    const who = op ? plainFactsOf(op, row.name ?? '').who : null
    const name = row.takenIn.length === 1 ? row.takenIn[0].name : (who ?? proposalParty(op))
    const amount = op ? headlineAmount(op) : null
    // The amount its review heads with, where the row took in no bank row or document of its own.
    const figure = row.figure.amount == null && amount ? { kind: 'document' as const, amount: amount.value, currency: amount.currency } : row.figure
    const title = who ?? (row.name ? titleName(row.name) : plain.title)
    return { ...plain, title, counterpart: party(name, null), ask: { kind: 'approve', amount }, figure }
  }

  if (subject.kind === 'task') {
    const item = sources.items.get(subject.inboxItemId) ?? null
    return { ...plain, counterpart: party(row.name, item), ask: { kind: 'task' } }
  }

  if (subject.kind === 'supplier_invoice') {
    const booked = subject.bookedVerifikat
    return {
      ...plain,
      ask: booked ? { kind: 'link_paid', voucher: booked.voucher } : row.date ? { kind: 'pay', dueDate: row.date, overdue: row.overdue } : null,
    }
  }

  if (subject.kind === 'fold') {
    const { fold } = subject
    if (fold.kind === 'portal') return { ...plain, ask: { kind: 'fold_portal', count: fold.members.length } }
    if (fold.kind === 'previous') return { ...plain, ask: { kind: 'fold_previous', count: fold.members.length, cutoff: fold.cutoff } }
    const since = fold.members.reduce<string | null>((oldest, m) => (m.date && (!oldest || m.date < oldest) ? m.date : oldest), null)
    return { ...plain, ask: { kind: 'fold_feed', count: fold.members.length, since } }
  }

  if (subject.kind === 'reading') {
    return { ...plain, counterpart: party(row.name, sources.items.get(subject.inboxItemId) ?? null), ask: { kind: 'reading' } }
  }

  const stage = stageOf(row)
  const found = subject.row.inboxItemId ? (sources.items.get(subject.row.inboxItemId) ?? null) : null
  // A skattekonto event is Skatteverket's own record, whatever its text says.
  const counterpart = subject.row.kind === 'skattekonto' ? { name: 'Skatteverket', logoUrl: null, skatteverket: true } : party(row.name, found)
  const face: RowFace = { ...plain, counterpart }
  switch (stage?.kind) {
    case 'document': {
      if (!found) return face
      // An unpaid invoice under Betala says when it falls due, as the supplier invoices beside it do.
      if (row.place === 'betala' && row.date) return { ...face, ask: { kind: 'pay', dueDate: row.date, overdue: row.overdue } }
      const decision = focusDecision(found, { bankMatch: found.bank_match ?? null, today: sources.today })
      if (decision.addressedElsewhere) return { ...face, ask: { kind: 'other_company' } }
      const paidOn = decision.evidence?.kind === 'bank_match' ? decision.evidence.date : null
      return { ...face, ask: { kind: 'document', question: decision.question, paidOn } }
    }
    case 'missing':
      return { ...face, ask: { kind: 'missing' } }
    case 'skattekonto':
      return { ...face, ask: { kind: 'skattekonto' } }
    case 'bank': {
      if (stage.door === 'screen' && !row.exact) return { ...face, ask: { kind: 'book_payment' } }
      if (stage.door === 'salary_run' && stage.row.suggestion?.kind === 'salary_to_book') {
        return { ...face, ask: { kind: 'book_salary', period: stage.row.suggestion.period } }
      }
      return { ...face, ask: { kind: 'match', suggestion: stage.row.suggestion } }
    }
    default:
      return face
  }
}

/**
 * The ask a shown group's rows have in common, said once over them instead of
 * on every row: only when every row that asks something asks the same, and
 * two or more do. Lifted from half of the rows, it read as the whole group's
 * question over rows that ask something else ("Vilken faktura krediterar
 * den?" over a tax event). Null when no ask is shared by all.
 */
export function sharedAsk(asks: readonly (string | null)[]): string | null {
  const said = asks.filter((ask): ask is string => Boolean(ask))
  if (said.length < 2) return null
  return said.every((ask) => ask === said[0]) ? said[0] : null
}
