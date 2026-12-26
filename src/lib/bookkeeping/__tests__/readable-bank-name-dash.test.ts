import { describe, expect, it } from 'vitest'
import { readableBankName } from '../readable-bank-name'

/*
 * bokföring.ai: Nordea's file writes a row as "Namn - Rubrik"
 * (bank-file/formats/nordea-business.ts). The rule question and the approve
 * page said "SJ AB - Kortköp SJ AB" and "Skatteverket -".
 */
describe('readableBankName: a name and a heading after a dash', () => {
  it('names who was paid when the heading after the dash names no one else', () => {
    expect(readableBankName('SJ AB - Kortköp SJ AB')).toBe('SJ AB')
    expect(readableBankName('KJELL & COMPANY - Kortköp KJELL & COMPANY')).toBe('Kjell & Company')
    expect(readableBankName('Skatteverket - 165599911384')).toBe('Skatteverket')
    expect(readableBankName('KUSTBYGGARNA I VÄST AB - BG KUNDBETALNING')).toBe('Kustbyggarna i Väst AB')
    expect(readableBankName('Hallands Konsult AB - Insättning')).toBe('Hallands Konsult AB')
    expect(readableBankName('Telia Sverige AB - Telia företag')).toBe('Telia Sverige AB')
    expect(readableBankName('GOOGLE*WORKSPACE - Kortköp GOOGLE*WORKSPACE')).toBe('Google')
  })

  it('names the part after the dash when the part before names no one', () => {
    expect(readableBankName('Kortköp - 241212 ICA SUPERMARKET')).toBe('ICA Supermarket')
    expect(readableBankName('BG 5050-1055 - Telia Sverige AB')).toBe('Telia Sverige AB')
  })

  it('reads two different names as before, and a text without a dash as before', () => {
    // Neither part is dropped where they name two different things.
    expect(readableBankName('Express Checkout - Spotify AB')).toContain('Spotify AB')
    expect(readableBankName('Express Checkout - Spotify AB')).toContain('Express Checkout')
    expect(readableBankName('Kortköp 241220 CLAS OHLSON 112')).toBe('Clas Ohlson')
    expect(readableBankName('Avgift Företagspaket')).toBe('Avgift Företagspaket')
  })
})
