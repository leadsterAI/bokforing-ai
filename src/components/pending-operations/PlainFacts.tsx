'use client'

import { useContext, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronRightIcon } from '@/components/icons'
import { cn, formatCurrency, formatKronor } from '@/lib/utils'
import { isLedgerCurrency } from '@/lib/bookkeeping/currency-utils'
import type { PendingOperation } from '@/types'
import { AccountNamesContext } from './OperationPreview'
import { plainFactsOf, spokenDate, titleName, type PlainAccountKind, type PlainMoney, type PlainSubject } from './plain-facts'
import { spokenMonth, spokenPeriod } from '@/lib/dates/spoken'
import { useProposalTitle } from './proposal-title'
import { operationLabel } from './vocabulary'

/** A proposal's who, what, when and how much, as words. */
export interface PlainFactsText {
  /** Who it concerns; else the proposal's title, whole. */
  head: string
  /** Whether `head` is a who (a name), not the title. */
  named: boolean
  /** Whether `head` says what a proposal that names no one is about ("Momsen för juli–september"), not its title. */
  subject: boolean
  /** What and when, as one line: "Programvara · 12 mars". */
  line: string
  /** What alone ("Programvara"), and when alone ("12 mars"); null where the proposal says none. */
  what: string | null
  when: string | null
  /** What was paid or is asked ("46 kr"), or null. */
  amount: string | null
  /** The same in the receipt's or the bank row's own currency ("4,00 €"), or null. */
  foreign: string | null
}

/** Whether the catalogue has the key; a translator without the check (a test's) is taken at its word. */
function hasKey(translate: { has?: (key: string) => boolean }, key: string): boolean {
  return typeof translate.has === 'function' ? translate.has(key) : true
}

/** An amount as every row says it: kronor with öre only when there are öre, another currency with its sign. */
export function plainMoney(money: PlainMoney): string {
  return isLedgerCurrency(money.currency) ? formatKronor(money.value) : formatCurrency(money.value, money.currency)
}

// The kinds whose own name reads as a bookkeeper's word: the row says what it is instead.
const PLAIN_WHAT_TYPES = new Set([
  'categorize_transaction',
  'bulk_book_transactions',
  'create_voucher',
  'post_draft_entry',
  'match_transaction_invoice',
  'link_supplier_invoice_voucher',
  'attach_document_to_transaction',
  'link_document_to_voucher',
  'link_documents_to_vouchers',
  'reconciliation_match',
  'approve_supplier_invoice',
  'book_vat_settlement',
  'book_salary_run',
  'generate_agi',
  'ignore_transaction',
  'book_skattekonto_row',
])

/**
 * Who, what, when and how much a proposal is about, in the viewer's words
 * (plain-facts.ts): the Att godkänna row and the head of its review read
 * these. The what is the cost or income the proposal books ("Programvara"),
 * else what kind of proposal it is in plain words. `names` is the chart
 * (account number to name) where the caller holds it itself; else the
 * AccountNamesContext around the caller.
 */
type SubjectTranslator = (key: string, values?: Record<string, string | number>) => string

/** An account the books gave no name, by whose it is: "Skattekontot", "Bankkontot", else "Kontot". */
function accountWords(kind: PlainAccountKind, t: SubjectTranslator): string {
  if (kind === 'tax') return t('plain_subject.tax_account')
  return kind === 'bank' ? t('plain_subject.bank_account') : t('plain_subject.the_account')
}

/** A proposal that names no one, said by what it is about: its head and its line (plain-facts.ts PlainSubject). */
function saySubject(subject: PlainSubject, t: SubjectTranslator, locale: string): { head: string; line: string } {
  const day = (date: string) => spokenDate(date, locale)
  switch (subject.kind) {
    case 'account_checked':
      return {
        head: subject.account ?? accountWords(subject.accountKind, t),
        line:
          Math.abs(subject.difference) >= 0.005
            ? t('plain_subject.account_differs', { difference: formatKronor(Math.abs(subject.difference)), date: day(subject.through) })
            : t('plain_subject.account_checked', { date: day(subject.through) }),
      }
    case 'vat':
      return {
        head: t('plain_subject.vat', { period: spokenPeriod(subject.start, subject.end, locale) }),
        line: subject.net === null ? '' : subject.net > 0 ? t('plain_subject.vat_to_pay') : subject.net < 0 ? t('plain_subject.vat_to_get') : t('plain_subject.vat_none'),
      }
    case 'year_end': {
      const period = subject.start ? spokenPeriod(subject.start, subject.end, locale) : subject.end.slice(0, 4)
      const result =
        subject.result === null || subject.result === 0
          ? null
          : t(subject.result > 0 ? 'plain_subject.year_end_profit' : 'plain_subject.year_end_loss', { amount: formatKronor(Math.abs(subject.result)) })
      return { head: t('plain_subject.year_end', { period }), line: [t('plain_subject.year_end_closes'), result].filter(Boolean).join(' · ') }
    }
    case 'salary':
      return {
        head: t('plain_subject.salary', { period: spokenMonth(subject.month, locale) }),
        line:
          subject.employees !== null && subject.paidOn
            ? t('plain_subject.salary_line', { count: subject.employees, date: day(subject.paidOn) })
            : subject.paidOn
              ? day(subject.paidOn)
              : '',
      }
    case 'agi':
      return { head: t('plain_subject.agi', { period: spokenMonth(subject.month, locale) }), line: subject.paidOn ? t('plain_subject.agi_line', { date: day(subject.paidOn) }) : '' }
    case 'vat_filed':
      return {
        head: t('plain_subject.vat_filed', { period: spokenPeriod(subject.start, subject.end, locale) }),
        line: subject.filedOn ? t('plain_subject.vat_filed_line', { date: day(subject.filedOn) }) : '',
      }
    case 'tax_rows':
      return { head: t('plain_subject.tax_account'), line: t('plain_subject.tax_rows_line', { count: subject.count }) }
    case 'rows_matched':
      return { head: subject.account ?? accountWords(subject.accountKind, t), line: t('plain_subject.rows_matched_line', { count: subject.count }) }
    case 'no_receipt':
      return { head: t('plain_subject.no_receipt', { count: subject.count }), line: subject.reason ?? '' }
    case 'depreciation': {
      const period = subject.start && subject.end ? spokenPeriod(subject.start, subject.end, locale) : (subject.year ?? '')
      return {
        head: t('plain_subject.depreciation', { period }),
        line: subject.count !== null ? t('plain_subject.depreciation_line', { count: subject.count }) : '',
      }
    }
  }
}

export function usePlainFacts(names?: Readonly<Record<string, string>>): (op: PendingOperation) => PlainFactsText {
  const t = useTranslations('pending')
  const tCategory = useTranslations('tx_categories')
  const locale = useLocale()
  const titleOf = useProposalTitle()
  // The chart's names: the caller's own where it holds them above the context it provides.
  const fromContext = useContext(AccountNamesContext)
  const accountNames = names ?? fromContext
  return (op) => {
    const title = titleOf(op)
    const facts = plainFactsOf(op, title)
    const kind = PLAIN_WHAT_TYPES.has(op.operation_type) ? t(`plain_what.${op.operation_type}`) : operationLabel(op.operation_type, t, op.params)
    const what =
      facts.what.kind === 'category' && hasKey(tCategory, facts.what.category)
        ? tCategory(facts.what.category)
        : facts.what.kind === 'account'
          ? (accountNames[facts.what.number] ?? kind)
          : kind
    const when = facts.date ? spokenDate(facts.date, locale) : null
    const amount = facts.paid ? plainMoney(facts.paid) : null
    const foreign = facts.foreign ? plainMoney(facts.foreign) : null
    // A proposal that names no one, said by what it is about ("Momsen för juli–september"). Never grouped by seller.
    if (facts.who === null && facts.subject) {
      const said = saySubject(facts.subject, t as unknown as SubjectTranslator, locale)
      return { head: said.head, named: false, subject: true, line: said.line, what: null, when, amount, foreign }
    }
    const named = facts.who !== null
    return {
      head: facts.who ?? title,
      named,
      subject: false,
      // With no name the title says the kind itself: the line then says when only.
      line: (named ? [what, when] : [when]).filter(Boolean).join(' · '),
      what: named ? what : null,
      when,
      amount,
      foreign,
    }
  }
}

/** The proposal's title without its leading kind, for places that already say the kind. */
export function useProposalName(): (op: PendingOperation) => string {
  const titleOf = useProposalTitle()
  return (op) => titleName(titleOf(op))
}

/**
 * The bookkeeping of a proposal, closed until asked for: the accounts, debit
 * and credit, the moms rows and any account added to the chart. For the one
 * who wants to see them; what is booked does not change.
 */
export function ShowBookkeeping({
  children,
  open,
  onOpenChange,
  label,
}: {
  children: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The button's words; "Visa bokföringen" by default. */
  label?: string
}) {
  const t = useTranslations('pending')
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex min-h-8 w-fit items-center gap-1 rounded-md text-[13px] text-muted-foreground underline-offset-[3px] transition-colors duration-150 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:min-h-10"
      >
        {open ? t('plain_hide_bookkeeping') : (label ?? t('plain_show_bookkeeping'))}
        <ChevronRightIcon className={cn('h-3.5 w-3.5 transition-transform duration-150', open && 'rotate-90')} aria-hidden />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  )
}
