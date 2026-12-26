import { describe, expect, it } from 'vitest'
import { formatCounterpartyKey, formatCounterpartyName } from '../counterparty-template-format'

describe('formatCounterpartyName', () => {
  it('capitalizes words and upper-cases company suffixes', () => {
    expect(formatCounterpartyName('telia sverige ab')).toBe('Telia Sverige AB')
    expect(formatCounterpartyName('serverhall europa gmbh')).toBe('Serverhall Europa GmbH')
    // Only where it ends the name: inside one it is a word.
    expect(formatCounterpartyName('ag bygg ab')).toBe('Ag Bygg AB')
  })

  it('keeps joining words lower case inside the name', () => {
    expect(formatCounterpartyName('webbutik skärm och tillbehör')).toBe('Webbutik Skärm och Tillbehör')
    expect(formatCounterpartyName('taxi resa till kundmöte')).toBe('Taxi Resa till Kundmöte')
    expect(formatCounterpartyName('bröderna berg & söner hb')).toBe('Bröderna Berg & Söner HB')
  })

  it('still capitalizes a joining word that starts the name', () => {
    expect(formatCounterpartyName('i love coffee ab')).toBe('I Love Coffee AB')
  })

  it('leaves out how the money moved, which the stored name keeps from the bank text', () => {
    // "BG-BET.VIA INTERNET 5566-7786 FASTIGHETSAKTIEBOLAGET KVARNEN I VÄSTRA GÖTALAND"
    expect(formatCounterpartyName('betvia internet fastighetsaktiebolaget kvarnen i västra götaland')).toBe(
      'Fastighetsaktiebolaget Kvarnen i Västra Götaland',
    )
    expect(formatCounterpartyName('betalning telia sverige ab')).toBe('Telia Sverige AB')
    expect(formatCounterpartyName('betalningsservice nord ab')).toBe('Betalningsservice Nord AB')
    expect(formatCounterpartyName('betalning')).toBe('Betalning')
  })

  it('leaves out a reference and a shop number at the end (order F item 19)', () => {
    // "Autogiro TELIA SVERIGE AB AVTALSNUMMER 88123456789"
    expect(formatCounterpartyName('telia sverige avtalsnummer')).toBe('Telia Sverige')
    // "Insättning NORDLJUS MEDIA AKTIEBOLAG REF 1234567890123456"
    expect(formatCounterpartyName('insättning nordljus media aktiebolag ref')).toBe('Nordljus Media Aktiebolag')
    // "Kortköp 221220 CLAS OHLSON 112 GÖTEBORG": the shop, not the company
    expect(formatCounterpartyName('clas ohlson 112')).toBe('Clas Ohlson')
    expect(formatCounterpartyName('clas ohlson 112 göteborg kungsgatan')).toBe('Clas Ohlson')
    expect(formatCounterpartyName('7 eleven')).toBe('7 Eleven')
  })

  it('keeps a number that is part of a one-word name, and the rename form keeps everything', () => {
    expect(formatCounterpartyName('lager 157')).toBe('Lager 157')
    expect(formatCounterpartyName('kanal 5')).toBe('Kanal 5')
    expect(formatCounterpartyKey('clas ohlson 112')).toBe('Clas Ohlson 112')
    expect(formatCounterpartyKey('betvia internet telia')).toBe('Betvia Internet Telia')
  })
})
