/**
 * The open proposal of an account checked through a day (our own design):
 * what the bank, Skatteverket or the statement shows beside the bookkeeping,
 * the difference only where there is one, the day, and how far it was checked
 * before. Never "Förslaget har ingen detaljerad förhandsvisning". Amounts are
 * made up.
 */
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { formatKronor } from '@/lib/utils'

// The real Swedish strings, so a missing key shows as its raw name.
vi.mock('next-intl', async () => {
  const sv = (await import('@/messages/sv.json')).default as { pending: Record<string, unknown> }
  const lookup = (namespace: string | undefined, key: string): unknown =>
    [...(namespace ? namespace.split('.').slice(1) : []), ...key.split('.')].reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      sv.pending,
    )
  return {
    useLocale: () => 'sv',
    useTranslations: (namespace?: string) => {
      const t = (key: string, values?: Record<string, unknown>) => {
        const text = lookup(namespace, key)
        return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name])) : key
      }
      return Object.assign(t, { has: (key: string) => typeof lookup(namespace, key) === 'string' })
    },
  }
})

const { OperationPreview } = await import('../OperationPreview')
const { NEVER_ON_A_RECEIPT } = await import('../review-model')

const render = (preview_data: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(OperationPreview, { op: { operation_type: 'reconciliation_signoff', preview_data } }))

describe('an account checked through a day', () => {
  it('the bank beside the bookkeeping, the day, and the first time it is checked', () => {
    const html = render({
      account_key: 'bank:11111111-1111-4111-8111-111111111111',
      external_balance: 12345.6,
      ledger_balance: 12345.6,
      unexplained_difference: 0,
      through_date: '2025-11-30',
      previous_through_date: null,
    })
    expect(html).toContain('Banken visar')
    expect(html).toContain('Bokföringen visar')
    expect(html).toContain(formatKronor(12345.6))
    expect(html).toContain('Första gången')
    expect(html).not.toContain('Skillnad')
    expect(html).not.toContain('ingen detaljerad')
  })

  it('a difference stands by itself; Skatteverket and a statement are named for what they are', () => {
    const tax = render({ account_key: 'skattekonto', external_balance: 500, ledger_balance: 400, unexplained_difference: 100, through_date: '2025-12-31', previous_through_date: '2025-06-30' })
    expect(tax).toContain('Skatteverket visar')
    expect(tax).toContain('Skillnad')
    expect(tax).toContain('Senast kontrollerat')
    expect(render({ account_key: 'manual:2081', external_balance: 25000, ledger_balance: 25000, through_date: '2025-12-31' })).toContain('Beskedet visar')
  })

  it('no receipt ever belongs to it, nor to the VAT, the year-end or a new customer', () => {
    for (const type of ['reconciliation_signoff', 'book_vat_settlement', 'run_year_end', 'generate_agi', 'create_customer']) {
      expect(NEVER_ON_A_RECEIPT.has(type)).toBe(true)
    }
    for (const type of ['categorize_transaction', 'create_voucher', 'create_supplier_invoice_from_inbox', 'book_salary_run']) {
      expect(NEVER_ON_A_RECEIPT.has(type)).toBe(false)
    }
  })
})
