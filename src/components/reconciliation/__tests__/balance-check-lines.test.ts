import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderInLocale, visibleText } from '@/tests/i18n-render'
import { TooltipProvider } from '@/components/ui/tooltip-provider'
import { BalanceCheckLines } from '../BalanceCheckLines'
import type { BankBalanceCheck } from '@/lib/reconciliation/bank-balance-check'

/**
 * Stäm av's bank balance against the books, as rows: one fact a line with
 * its amount, a bank file's balance named as the statement's, and the parts
 * under Skillnad that add up to it.
 */
function check(overrides: Partial<BankBalanceCheck> = {}): BankBalanceCheck {
  return {
    as_of: '2026-12-14',
    fetched_at: null,
    balance_type: null,
    bank_source: 'statement',
    bank_balance: 152434,
    booked_balance: -1919,
    difference: 154353,
    unbooked: { count: 4, total: 54353 },
    before_history: { history_start: '2026-12-01', bank_balance: 100000, booked_balance: 0, difference: 100000 },
    ignored: { count: 0, total: 0 },
    rest: 0,
    ...overrides,
  }
}

/** The rows as [label, amount], each read whole (a date sits in its own span). */
function rows(c: BankBalanceCheck, locale: 'sv' | 'en' = 'sv'): Array<[string, string]> {
  const html = renderInLocale(
    createElement(TooltipProvider, null, createElement(BalanceCheckLines, { check: c, accountNumber: '1930', currency: 'SEK' })),
    locale,
  )
  const text = (fragment: string) => visibleText(fragment).join(' ').replace(/\u00a0/g, ' ')
  return [...html.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt><dd[^>]*>([\s\S]*?)<\/dd>/g)].map((m) => [text(m[1]), text(m[2])])
}
const labels = (c: BankBalanceCheck, locale: 'sv' | 'en' = 'sv') => rows(c, locale).map(([label]) => label)

describe('BalanceCheckLines', () => {
  it('reads a statement against the books one fact a line, the parts after Skillnad', () => {
    expect(rows(check())).toEqual([
      ['Saldo enligt kontoutdraget 2026-12-14', '152 434 kr'],
      ['I bokföringen samma dag', '−1 919 kr'],
      // The help icon beside Skillnad is named for a screen reader.
      ['Skillnad Mer information', '154 353 kr'],
      ['4 bankrader är inte bokförda', '54 353 kr'],
      ['Skillnad redan före första bankraden 2026-12-01', '100 000 kr'],
    ])
  })

  it('names the bank where the bank reported the balance, and says so in one green line when they agree', () => {
    expect(labels(check({ bank_source: 'bank' }))[0]).toBe('Saldo hos banken 2026-12-14')
    const ok = rows(check({ booked_balance: 152434, difference: 0, unbooked: { count: 0, total: 0 }, before_history: null }))
    expect(ok).toEqual([['Saldot stämmer med kontoutdraget 2026-12-14', '152 434 kr']])
  })

  it('has a line for the rest and says one bank row in the singular, in English too', () => {
    const one = check({ unbooked: { count: 1, total: 125 }, before_history: null, difference: 375, rest: 250 })
    expect(labels(one)).toEqual(['Saldo enligt kontoutdraget 2026-12-14', 'I bokföringen samma dag', 'Skillnad Mer information', '1 bankrad är inte bokförd', 'Bokfört utan bankrad eller med annat belopp'])
    expect(labels(one, 'en')).toContain('Balance on the bank statement of 2026-12-14')
    expect(labels(one, 'en')).toContain('1 bank row is not booked')
  })
})
