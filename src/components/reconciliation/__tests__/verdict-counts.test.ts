import { describe, expect, it } from 'vitest'
import { createTranslator } from 'next-intl'
import sv from '@/messages/sv.json'
import en from '@/messages/en.json'

/**
 * The verdict's counted lines (AccountOverview countedLine): the count and
 * its words agree, so one unmatched row never reads "1 omatchade banktransaktioner".
 */
describe('the reconciliation verdict counts in its own grammar', () => {
  const sv_ = createTranslator({ locale: 'sv', messages: sv, namespace: 'reconciliation' })
  const en_ = createTranslator({ locale: 'en', messages: en, namespace: 'reconciliation' })
  // The count is held to its word by a no-break space; compared as read.
  const plain = (text: string) => text.replace(/\u00a0/g, ' ')
  const tSv = (key: Parameters<typeof sv_>[0], values: { count: number; account: string }) => plain(sv_(key, values))
  const tEn = (key: Parameters<typeof en_>[0], values: { count: number; account: string }) => plain(en_(key, values))

  it('never breaks a line between a count and its word', () => {
    expect(sv_('verdict_count_bank_ledger', { count: 1, account: '1930' })).toMatch(/^1\u00a0verifikat /)
    expect(en_('verdict_count_bank_unmatched', { count: 12, account: '1930' })).toMatch(/^12\u00a0unmatched /)
  })

  it('writes one as one and more as more, in Swedish', () => {
    expect(tSv('verdict_count_bank_ledger', { count: 1, account: '1930' })).toBe('1 verifikat på 1930 utan banktransaktion')
    expect(tSv('verdict_count_bank_ledger', { count: 2, account: '1930' })).toBe('2 verifikat på 1930 utan banktransaktion')
    expect(tSv('verdict_count_bank_unmatched', { count: 1, account: '1930' })).toBe('1 omatchad banktransaktion')
    expect(tSv('verdict_count_bank_unmatched', { count: 5, account: '1930' })).toBe('5 omatchade banktransaktioner')
    expect(tSv('verdict_count_bank_settled', { count: 1, account: '1930' })).toBe('1 verifikat på 1930 kopplat mot verifikat utanför perioden')
    expect(tSv('verdict_count_bank_settled', { count: 2, account: '1930' })).toBe('2 verifikat på 1930 kopplade mot verifikat utanför perioden')
    expect(tSv('verdict_count_bank_ignored', { count: 1, account: '1930' })).toBe('1 ignorerad transaktion')
    expect(tSv('verdict_count_skv_unmatched', { count: 1, account: '1630' })).toBe('1 händelse som saknas i bokföringen')
    expect(tSv('verdict_count_skv_ledger', { count: 3, account: '1630' })).toBe('3 rader på 1630 utan händelse hos Skatteverket')
    expect(tSv('verdict_count_skv_ignored', { count: 1, account: '1630' })).toBe('1 ignorerad händelse')
  })

  it('and in English', () => {
    expect(tEn('verdict_count_bank_ledger', { count: 1, account: '1930' })).toBe('1 voucher on 1930 without a bank transaction')
    expect(tEn('verdict_count_bank_unmatched', { count: 2, account: '1930' })).toBe('2 unmatched bank transactions')
    expect(tEn('verdict_count_skv_ledger', { count: 1, account: '1630' })).toBe('1 line on 1630 without a Skatteverket event')
  })
})
