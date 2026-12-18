import { describe, expect, it } from 'vitest'
import { bankFileBrand } from '../bank-file-brand'
import { suffixId } from '../pain001-format'
import { salaryPaymentMessageId } from '@/lib/salary/payment/build-payment-file'

describe('bankFileBrand', () => {
  it('keeps only A-Z and 0-9, with å, ä and ö as their plain letters, at most nine', () => {
    expect(bankFileBrand('Bokföring.ai')).toBe('BOKFORING')
    expect(bankFileBrand('Kassabok')).toBe('KASSABOK')
    expect(bankFileBrand('Åre Ekonomi & Lön')).toBe('AREEKONOM')
  })

  it('falls back to a plain word when nothing is left', () => {
    expect(bankFileBrand('···')).toBe('PAY')
  })

  it('the app default is plain', () => {
    expect(bankFileBrand()).toMatch(/^[A-Z0-9]{1,9}$/)
  })

  it('leaves a salary payment its month and counter in every id, so two months never share one', () => {
    const july = salaryPaymentMessageId(bankFileBrand(), '5591000038', '2027-07', 1)
    const august = salaryPaymentMessageId(bankFileBrand(), '5591000038', '2027-08', 1)
    expect(suffixId(july, '-TX0001')).toBe(`${bankFileBrand()}-5591000038-2027-07-TX0001`)
    expect(suffixId(july, '-TX0001')).not.toBe(suffixId(august, '-TX0001'))
    expect(suffixId(july, '-TX0001').length).toBeLessThanOrEqual(35)
  })
})
