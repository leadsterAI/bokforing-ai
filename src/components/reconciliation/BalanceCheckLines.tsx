'use client'

import { Fragment, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { InfoTooltip } from '@/components/ui/info-tooltip'
import { KeepDates } from '@/components/ui/keep-dates'
import { WaitText } from '@/components/ui/wait-line'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { BankBalanceCheck } from '@/lib/reconciliation/bank-balance-check'

/**
 * What the rows read: the page's balance check, or the sign-off preview's
 * comparison on its day (SignoffBankBalance with every figure known).
 */
export type BalanceLinesInput = Pick<BankBalanceCheck, 'as_of' | 'bank_balance' | 'booked_balance' | 'difference' | 'unbooked' | 'rest'> & {
  bank_source?: BankBalanceCheck['bank_source']
  before_history: { history_start: string; difference: number } | null
}

/** At or above this, a difference or a part of it is shown (as the page's verdict reads it). */
const ORE = 0.005

/**
 * The bank's balance against the books on Stäm av, one fact a line with its
 * amount at the end (bokföring.ai, 21 Dec: two dense grey sentences were
 * hard to read for a person who is not an accountant):
 *
 *   Saldo enligt kontoutdraget 2026-12-14     152 434 kr
 *   I bokföringen samma dag                    −1 919 kr
 *   Skillnad (?)                              154 353 kr
 *     4 bankrader är inte bokförda             54 353 kr
 *     Skillnad redan före första bankraden …  100 000 kr
 *
 * or one green line when they agree (the page under its verdict, and the
 * sign-off dialog for its day). A bank file's balance (bank_source
 * 'statement', where no bank sync reports one) is named as the statement's,
 * so a week-old figure never reads as what the bank shows today. The parts
 * under Skillnad add up to it (bank-balance-check.ts). A label that wraps on
 * a phone has its amount on its last line; ISO dates never split.
 *
 * waiting: the same lines as bars in their shape (WaitText), for the place
 * of a check still on its way that is expected to read like `check` (the
 * sign-off dialog while it checks its day): nothing moves when it comes.
 */
export function BalanceCheckLines({
  check,
  accountNumber,
  currency,
  waiting = false,
}: {
  check: BalanceLinesInput
  accountNumber: string
  currency: string
  waiting?: boolean
}) {
  const t = useTranslations('reconciliation')
  const shown = (node: ReactNode) => (waiting ? <WaitText>{node}</WaitText> : node)
  const statement = check.bank_source === 'statement'
  const date = formatDate(check.as_of)
  const differs = Math.abs(check.difference) >= ORE
  const parts: Array<{ key: string; label: string; amount: number }> = []
  if (differs) {
    if (check.unbooked.count > 0) {
      parts.push({ key: 'unbooked', label: t('balance_lines_unbooked', { count: check.unbooked.count }), amount: check.unbooked.total })
    }
    if (check.before_history && Math.abs(check.before_history.difference) >= ORE) {
      parts.push({
        key: 'before',
        label: t('balance_lines_before', { date: formatDate(check.before_history.history_start) }),
        amount: check.before_history.difference,
      })
    }
    if (Math.abs(check.rest) >= ORE) parts.push({ key: 'rest', label: t('balance_lines_rest'), amount: check.rest })
  }

  return (
    <dl
      className="grid max-w-md grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-[13px] leading-5 [&_dd]:self-end [&_dd]:whitespace-nowrap [&_dd]:text-right [&_dd]:tabular-nums [&_dt]:text-muted-foreground"
      aria-hidden={waiting || undefined}
      data-ph-mask
    >
      {differs ? (
        <>
          <dt>
            {shown(<KeepDates text={statement ? t('balance_lines_statement', { date }) : t('balance_lines_bank', { date })} />)}
          </dt>
          <dd>{shown(formatCurrency(check.bank_balance, currency))}</dd>
          <dt>{shown(t('balance_lines_booked', { account: accountNumber }))}</dt>
          <dd>{shown(formatCurrency(check.booked_balance, currency))}</dd>
          <dt className="flex items-center gap-1 font-medium !text-foreground">
            {shown(t('balance_lines_difference'))}
            {parts.length > 0 && !waiting && (
              <InfoTooltip content={t('balance_lines_help', { account: accountNumber })} iconClassName="h-3 w-3" />
            )}
          </dt>
          <dd className="font-medium">{shown(formatCurrency(check.difference, currency))}</dd>
          {parts.map((part) => (
            <Fragment key={part.key}>
              <dt className="pl-3">
                {shown(<KeepDates text={part.label} />)}
              </dt>
              <dd>{shown(formatCurrency(part.amount, currency))}</dd>
            </Fragment>
          ))}
        </>
      ) : (
        <>
          <dt className="!text-success">
            {shown(<KeepDates text={statement ? t('balance_lines_ok_statement', { date }) : t('balance_lines_ok_bank', { date })} />)}
          </dt>
          <dd>{shown(formatCurrency(check.bank_balance, currency))}</dd>
        </>
      )}
    </dl>
  )
}
