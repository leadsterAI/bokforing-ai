import { describe, expect, it } from 'vitest'
import { bankFileBrand } from '../bank-file-brand'

describe('bankFileBrand', () => {
  it('keeps only A-Z and 0-9, with å, ä and ö as their plain letters', () => {
    expect(bankFileBrand('Bokföring.ai')).toBe('BOKFORINGAI')
    expect(bankFileBrand('Kassabok')).toBe('KASSABOK')
    expect(bankFileBrand('Åre Ekonomi & Lön')).toBe('AREEKONOMILON')
  })

  it('falls back to a plain word when nothing is left', () => {
    expect(bankFileBrand('···')).toBe('PAY')
  })

  it('the app default is plain', () => {
    expect(bankFileBrand()).toMatch(/^[A-Z0-9]+$/)
  })
})
