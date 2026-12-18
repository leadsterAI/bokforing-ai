import { describe, expect, it } from 'vitest'
import { swedishSyllables } from '../hyphenation'

describe('swedishSyllables', () => {
  it('breaks Swedish words at Swedish syllables, not English ones', () => {
    // react-pdf's default English patterns printed "försäljn-ing".
    expect(swedishSyllables('försäljning')).toEqual(['för', 'sälj', 'ning'])
    expect(swedishSyllables('anläggningstillgångar')).toEqual(['an', 'lägg', 'nings', 'till', 'gångar'])
  })

  it('leaves at least three letters after a break', () => {
    expect(swedishSyllables('Kundfordringar:')).toEqual(['Kund', 'ford', 'ringar:'])
  })

  it('keeps short words, amounts, numbers and dates whole', () => {
    expect(swedishSyllables('utanför')).toEqual(['utanför'])
    expect(swedishSyllables('SE559100003801')).toEqual(['SE559100003801'])
    expect(swedishSyllables('2026-12-18')).toEqual(['2026-12-18'])
  })

  it('keeps the soft hyphens a text already carries as its only breaks', () => {
    const shy = String.fromCharCode(0xad)
    expect(swedishSyllables(`Förvalt${shy}nings${shy}berättelse`)).toEqual(['Förvalt', 'nings', 'berättelse'])
  })
})
