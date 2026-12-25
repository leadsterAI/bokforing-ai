'use client'

import { useLocale, useTranslations } from 'next-intl'
import { formatKronor } from '@/lib/utils'
import { spokenDate } from '@/lib/dates/spoken'
import { Fact, FactList } from './preview-parts'

type Data = Record<string, unknown>

function finite(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

function day(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null
}

/** Who keeps the other side of the account: the bank, Skatteverket, or a statement on paper. */
function outsideOf(accountKey: unknown): 'bank' | 'tax' | 'paper' {
  if (typeof accountKey !== 'string') return 'paper'
  if (accountKey.startsWith('bank:')) return 'bank'
  return accountKey === 'skattekonto' ? 'tax' : 'paper'
}

/**
 * reconciliation_signoff: an account marked as matching through a day, said
 * the way a person checks it: what the bank (or Skatteverket, or the
 * statement) shows, what the bookkeeping shows, the difference where there is
 * one, the day, and how far it was checked before. Reads the staged preview
 * only; what the approval marks does not change.
 */
export function CheckedAccountPreview({ data }: { data: Data }) {
  const t = useTranslations('pending.checked_account')
  const locale = useLocale()
  const outside = finite(data.external_balance)
  const books = finite(data.ledger_balance)
  const difference = finite(data.unexplained_difference) ?? 0
  const through = day(data.through_date)
  const previous = day(data.previous_through_date)
  return (
    <FactList>
      {outside !== null && (
        <Fact label={t(outsideOf(data.account_key))} numeric>
          {formatKronor(outside)}
        </Fact>
      )}
      {books !== null && (
        <Fact label={t('books')} numeric>
          {formatKronor(books)}
        </Fact>
      )}
      {Math.abs(difference) >= 0.005 && (
        <Fact label={t('difference')} numeric strong>
          {formatKronor(difference)}
        </Fact>
      )}
      {through && <Fact label={t('through')}>{spokenDate(through, locale)}</Fact>}
      <Fact label={t('previous')}>{previous ? spokenDate(previous, locale) : t('first_time')}</Fact>
    </FactList>
  )
}
