import { describe, expect, it } from 'vitest'
import { rankHitsByName } from '../rank'

// The register's answer to "Strecket" on 21 Dec 2026, by revenue (names only).
const strecket = [
  { name: 'TaktStrecket i Perserud AB' },
  { name: 'Strecket Produktion AB' },
  { name: 'Bostadsrättsföreningen Klädstrecket 24' },
  { name: 'HSB bostadsrättsförening Bråkstrecket i Motala' },
  { name: 'BOSTADSRÄTTSFÖRENINGEN KLÄDSTRECKET 15' },
]

describe('rankHitsByName', () => {
  it('puts a name that starts with what was typed first', () => {
    expect(rankHitsByName('Strecket', strecket).map((h) => h.name)).toEqual([
      'Strecket Produktion AB',
      'TaktStrecket i Perserud AB',
      'Bostadsrättsföreningen Klädstrecket 24',
      'HSB bostadsrättsförening Bråkstrecket i Motala',
      'BOSTADSRÄTTSFÖRENINGEN KLÄDSTRECKET 15',
    ])
  })

  it('puts a word that starts with it next, in the register order', () => {
    const hits = [{ name: 'Nya Bageriet i Lund AB' }, { name: 'Lundbageriet AB' }, { name: 'Bageriet Lund AB' }, { name: 'Café Bageriet AB' }]
    expect(rankHitsByName('bageriet', hits).map((h) => h.name)).toEqual([
      'Bageriet Lund AB',
      'Nya Bageriet i Lund AB',
      'Café Bageriet AB',
      'Lundbageriet AB',
    ])
  })

  it('reads case, å ä ö and a dotted A.B. as a person does', () => {
    const hits = [{ name: 'Ärlig Städ AB' }, { name: 'ÖSTRA ÄRLIG BYGG A.B.' }, { name: 'Arlig AB' }]
    expect(rankHitsByName('ärlig', hits).map((h) => h.name)).toEqual(['Ärlig Städ AB', 'ÖSTRA ÄRLIG BYGG A.B.', 'Arlig AB'])
    expect(rankHitsByName('östra ärlig bygg ab', hits)[0].name).toBe('ÖSTRA ÄRLIG BYGG A.B.')
  })

  it('keeps the order for an empty query and never drops a row', () => {
    expect(rankHitsByName('  ', strecket)).toEqual(strecket)
    expect(rankHitsByName('zzz', strecket)).toEqual(strecket)
  })
})
