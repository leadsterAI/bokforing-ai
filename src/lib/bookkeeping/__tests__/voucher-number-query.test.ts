import { describe, expect, it } from 'vitest'
import { formDefaultSeries, voucherNumberQuery } from '../voucher-number-query'
import { bookingScreenNavRow } from '../booking-screen'

describe('voucherNumberQuery', () => {
  it('asks by series once the series is the form’s own', () => {
    expect(
      voucherNumberQuery({ date: '2026-12-25', seriesResolved: true, series: 'B', sourceType: 'manual', cashAccountId: 'x', receiptUnderlagKey: 'd1', receiptRowId: 't1' }),
    ).toBe('date=2026-12-25&series=B')
  })

  it('asks a bank row by source type and bank account', () => {
    expect(
      voucherNumberQuery({ date: '2026-12-22', seriesResolved: false, series: 'A', sourceType: 'bank_transaction', cashAccountId: 'acc', receiptUnderlagKey: null, receiptRowId: 't1' }),
    ).toBe('date=2026-12-22&source_type=bank_transaction&cash_account_id=acc')
  })

  it('names the row and its underlag only while the receipts series can apply', () => {
    expect(
      voucherNumberQuery({ date: '2026-12-22', seriesResolved: false, series: 'A', sourceType: 'bank_transaction', cashAccountId: 'acc', receiptUnderlagKey: '', receiptRowId: 't1' }),
    ).toBe('date=2026-12-22&source_type=bank_transaction&cash_account_id=acc&transaction_id=t1')
    expect(
      voucherNumberQuery({ date: '2026-12-22', seriesResolved: false, series: 'A', sourceType: 'bank_transaction', cashAccountId: null, receiptUnderlagKey: 'd1,d2', receiptRowId: null }),
    ).toBe('date=2026-12-22&source_type=bank_transaction&document_ids=d1%2Cd2')
  })
})

describe('formDefaultSeries', () => {
  it('takes the series for the source type, else the default series, else A', () => {
    expect(formDefaultSeries({ default_voucher_series_per_source_type: { manual: 'M' }, default_voucher_series: 'B' }, 'manual')).toBe('M')
    expect(formDefaultSeries({ default_voucher_series_per_source_type: { supplier_invoice: 'L' }, default_voucher_series: 'B' }, 'manual')).toBe('B')
    expect(formDefaultSeries({ default_voucher_series_per_source_type: null, default_voucher_series: null }, 'manual')).toBe('A')
    expect(formDefaultSeries(null, 'manual')).toBe('A')
  })
})

describe('bookingScreenNavRow', () => {
  const params = (q: string) => new URLSearchParams(q)
  it('lights the row the screen claims, read off its address', () => {
    expect(bookingScreenNavRow('/bokfor', params(''))).toBe('/bookkeeping')
    expect(bookingScreenNavRow('/bokfor', params('transaktion=0a335c2a-eccd-4ac0-9c44-f7c962749f5e'))).toBe('/transactions')
    expect(bookingScreenNavRow('/bokfor', params('transaktion=0a335c2a-eccd-4ac0-9c44-f7c962749f5e&tillbaka=%2Fatt-bokfora%3Fvy%3Dkvitton'))).toBe('/att-bokfora')
    expect(bookingScreenNavRow('/bokfor', params('tillbaka=%2F'))).toBe('/')
  })

  it('claims nothing off the screen, and ignores a return address it may not follow', () => {
    expect(bookingScreenNavRow('/bookkeeping', params('transaktion=0a335c2a-eccd-4ac0-9c44-f7c962749f5e'))).toBeNull()
    expect(bookingScreenNavRow('/bokfor', params('transaktion=nope&tillbaka=https%3A%2F%2Fevil.example'))).toBe('/bookkeeping')
  })
})
