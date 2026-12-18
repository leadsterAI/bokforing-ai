import { describe, expect, it } from 'vitest'
import { initialsFor } from '../BrandMark'

describe('initialsFor', () => {
  it('takes a name\'s first two words, or a one-word name\'s first two letters', () => {
    expect(initialsFor('Kodverket AB')).toBe('KA')
    expect(initialsFor('Nordljus Media AB')).toBe('NM')
    expect(initialsFor('Telia')).toBe('TE')
  })

  it('reads the counterpart out of a bank text, past the payment words and numbers', () => {
    expect(initialsFor('BG 5402-7719 TRYGGHETSPENSION')).toBe('TR')
    expect(initialsFor('Swish 0701234567 Anna Lind')).toBe('AL')
    expect(initialsFor('Kortköp ICA Maxi Göteborg')).toBe('IM')
    expect(initialsFor('Bankgiro 5050-1055 Skatteverket')).toBe('SK')
  })

  it('keeps what there is when nothing else is left', () => {
    expect(initialsFor('5402-7719')).toBe('57')
    expect(initialsFor('Swish')).toBe('SW')
    expect(initialsFor('')).toBe('?')
    expect(initialsFor('---')).toBe('?')
  })
})
