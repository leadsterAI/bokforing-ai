import { describe, expect, it } from 'vitest'
import { formFromNumber, looksLikeNumber, mayGrowLonger, withoutVatShape } from '../quick-input'

// Synthetic numbers: made-up 559100-06xx and the suite's personnummer 800101-1231.
describe('the way in\'s field', () => {
  it('tells a number from a name', () => {
    expect(looksLikeNumber('559100-0624')).toBe(true)
    expect(looksLikeNumber(' 5591 0006 24 ')).toBe(true)
    expect(looksLikeNumber('SE559100062401')).toBe(true)
    expect(looksLikeNumber('Exempelbolaget AB')).toBe(false)
    expect(looksLikeNumber('3M Svenska AB')).toBe(false)
    expect(looksLikeNumber('-')).toBe(false)
  })

  it('reads a pasted momsregistreringsnummer as its number', () => {
    expect(withoutVatShape('SE559100062401')).toBe('5591000624')
    expect(withoutVatShape('se 5591000624 01')).toBe('5591000624')
    expect(withoutVatShape('559100-0624')).toBe('559100-0624')
    expect(withoutVatShape('SE559100062402')).toBe('SE559100062402')
  })

  it('waits while a 12-digit personnummer is still being typed', () => {
    expect(mayGrowLonger('1980010112')).toBe(true)
    expect(mayGrowLonger('198001011231')).toBe(false)
    expect(mayGrowLonger('5591000624')).toBe(false)
    expect(mayGrowLonger('200101-1234')).toBe(false)
  })

  it('settles the form a number names', () => {
    expect(formFromNumber('8001011231')).toBe('enskild_firma')
    expect(formFromNumber('5591000624')).toBe('aktiebolag')
    expect(formFromNumber('7696390000')).toBeNull()
  })
})
