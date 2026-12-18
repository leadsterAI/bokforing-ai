import { describe, expect, it } from 'vitest'
import { summaLabel } from '../summa-label'

describe('summaLabel', () => {
  it('lowers only the first letter of the section title', () => {
    expect(summaLabel('Försäljning tjänster utanför Sverige')).toBe('Summa försäljning tjänster utanför Sverige')
    expect(summaLabel('Rörelseintäkter')).toBe('Summa rörelseintäkter')
  })

  it('keeps a title that opens with an abbreviation as written', () => {
    expect(summaLabel('EU-försäljning')).toBe('Summa EU-försäljning')
  })
})
