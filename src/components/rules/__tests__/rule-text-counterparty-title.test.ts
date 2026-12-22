import { describe, expect, it } from 'vitest'
import { counterpartyTitle } from '../rule-text'

describe('counterpartyTitle', () => {
  it('reads short words as acronyms but never a joining word', () => {
    expect(counterpartyTitle('aws emea')).toBe('AWS Emea')
    expect(counterpartyTitle('berg och söner ab')).toBe('Berg och Söner AB')
  })

  it('leaves out how the money moved, which the stored name keeps from the bank text', () => {
    // "BG-BET.VIA INTERNET 5566-7786 FASTIGHETSAKTIEBOLAGET KVARNEN I VÄSTRA GÖTALAND"
    expect(counterpartyTitle('betvia internet fastighetsaktiebolaget kvarnen i västra götaland')).toBe(
      'Fastighetsaktiebolaget Kvarnen i Västra Götaland',
    )
    expect(counterpartyTitle('bet via internet telia sverige')).toBe('Telia Sverige')
    expect(counterpartyTitle('betalning bg fortum')).toBe('Fortum')
    expect(counterpartyTitle('inb nordljus media')).toBe('Nordljus Media')
    expect(counterpartyTitle('internetbank överföring svea')).toBe('Svea')
    expect(counterpartyTitle('efaktura telia')).toBe('Telia')
    expect(counterpartyTitle('telia sverige avtalsnummer')).toBe('Telia Sverige')
    expect(counterpartyTitle('clas ohlson 112')).toBe('Clas Ohlson')
  })

  it('keeps a name that only starts like a method word, and never leaves nothing', () => {
    expect(counterpartyTitle('betalningsservice nord')).toBe('Betalningsservice Nord')
    expect(counterpartyTitle('betalning')).toBe('Betalning')
    expect(counterpartyTitle('överföring via internet')).toBe('Överföring VIA Internet')
  })
})
