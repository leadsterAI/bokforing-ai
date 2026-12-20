import { describe, expect, it } from 'vitest'
import { categorizeTitleShown } from '../categorize-title'

/** A categorisation's title rendered from its message, with the amount written the Swedish way (staged-title.ts writeAmounts). */
describe('categorizeTitleShown on a rendered title', () => {
  it('drops the written amount and its currency', () => {
    expect(categorizeTitleShown('Kategorisera: Kontorsvaruhuset −245 kr')).toBe('Kategorisera: Kontorsvaruhuset')
    expect(categorizeTitleShown('Kategorisera: Systembolaget K3667 −2 255,40 kr')).toBe('Kategorisera: Systembolaget K3667')
    expect(categorizeTitleShown('Categorize: Molntjänst Inc −12,50 EUR')).toBe('Categorize: Molntjänst Inc')
  })

  it('keeps numbers inside the name, and strips only one ending', () => {
    expect(categorizeTitleShown('Kategorisera: Butik 1234 Centrum −59 kr')).toBe('Kategorisera: Butik 1234 Centrum')
    expect(categorizeTitleShown('Kategorisera: Hyra 12 kr -500 SEK')).toBe('Kategorisera: Hyra 12 kr')
  })
})
