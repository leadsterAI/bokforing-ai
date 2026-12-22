import { describe, expect, it } from 'vitest'
import { formFromNumber, formsForNumber, looksLikeNumber, mayGrowLonger, numberText, withoutVatShape } from '../quick-input'

// Synthetic numbers: made-up 559100-06xx and Skatteverket's test personnummer 900101-2385.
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
    expect(mayGrowLonger('1990010123')).toBe(true)
    expect(mayGrowLonger('199001012385')).toBe(false)
    expect(mayGrowLonger('5591000624')).toBe(false)
    expect(mayGrowLonger('200101-1235')).toBe(false)
  })

  it('reads a number pasted with an en dash or a minus as a number, and leaves a name its dashes', () => {
    expect(looksLikeNumber('559100\u20130624')).toBe(true)
    expect(looksLikeNumber('900101\u22122385')).toBe(true)
    expect(numberText(' 559100\u20130624 ')).toBe('559100-0624')
    expect(numberText('SE5591000624\u201301')).toBe('5591000624')
    expect(looksLikeNumber('Bygg \u2013 Exempel AB')).toBe(false)
  })

  it('knows the forms a number allows', () => {
    expect(formsForNumber('9001012385')).toEqual(['enskild_firma'])
    expect(formsForNumber('5591000624')).toEqual(['aktiebolag'])
    expect(formsForNumber(null)).toBeNull()
    // A förening's number: none of the forms open here (the förening switches are off in tests).
    expect(formsForNumber('7696390000')).not.toContain('aktiebolag')
    expect(formsForNumber('7696390000')).not.toContain('enskild_firma')
  })

  it('settles the form a number names', () => {
    expect(formFromNumber('9001012385')).toBe('enskild_firma')
    expect(formFromNumber('5591000624')).toBe('aktiebolag')
    expect(formFromNumber('7696390000')).toBeNull()
  })
})
