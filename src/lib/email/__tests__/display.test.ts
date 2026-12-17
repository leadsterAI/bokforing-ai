import { describe, expect, it } from 'vitest'
import { domainToUnicode as nodeDomainToUnicode } from 'node:url'
import { asciiEmail, decodePunycodeLabel, displayEmail, displayEmailsIn, domainToUnicode, sameEmail } from '../display'

// The auth server keeps addresses in ASCII: test@xn--bokfring-q4a.ai is
// what a person typed as test@bokföring.ai, and the sidebar showed the former.
describe('displayEmail', () => {
  it('shows an internationalised domain in Unicode', () => {
    expect(displayEmail('test-4@xn--bokfring-q4a.ai')).toBe('test-4@bokföring.ai')
    expect(displayEmail('rasmus@xn--rksmrgs-5wao1o.se')).toBe('rasmus@räksmörgås.se')
  })

  it('leaves plain addresses, empty values and the local part alone', () => {
    expect(displayEmail('anna@example.se')).toBe('anna@example.se')
    expect(displayEmail('xn--abc@example.se')).toBe('xn--abc@example.se')
    expect(displayEmail(null)).toBeNull()
    expect(displayEmail('')).toBe('')
  })

  it('agrees with Node on every label it decodes, and keeps what is not punycode', () => {
    for (const domain of ['xn--bokfring-q4a.ai', 'mail.xn--rksmrgs-5wao1o.se', 'xn--mnchen-3ya.de', 'xn--fiqs8s.cn']) {
      expect(domainToUnicode(domain)).toBe(nodeDomainToUnicode(domain))
    }
    expect(domainToUnicode('xn--!!!.se')).toBe('xn--!!!.se')
    expect(() => decodePunycodeLabel('ä')).toThrow()
  })
})

describe('displayEmailsIn', () => {
  it('shows every address inside a sentence with its domain as typed', () => {
    expect(displayEmailsIn('Claude åt test-4@xn--bokfring-q4a.ai')).toBe('Claude åt test-4@bokföring.ai')
    expect(displayEmailsIn('test-4@xn--bokfring-q4a.ai (borttagen), anna@example.se')).toBe('test-4@bokföring.ai (borttagen), anna@example.se')
  })

  it('leaves text without an internationalised domain alone', () => {
    expect(displayEmailsIn('SIE-import')).toBe('SIE-import')
    expect(displayEmailsIn('anna@example.se')).toBe('anna@example.se')
    expect(displayEmailsIn(null)).toBeNull()
  })
})

describe('asciiEmail', () => {
  it('writes a domain with å, ä or ö in punycode, as the auth server keeps it', () => {
    expect(asciiEmail('rasmus@bokföring.ai')).toBe('rasmus@xn--bokfring-q4a.ai')
    // A round trip: what the form shows comes back as what is stored.
    expect(asciiEmail(displayEmail('test-4@xn--bokfring-q4a.ai'))).toBe('test-4@xn--bokfring-q4a.ai')
  })

  it('leaves an ASCII address and a non-address alone', () => {
    expect(asciiEmail('anna@example.se')).toBe('anna@example.se')
    expect(asciiEmail('test-4@xn--bokfring-q4a.ai')).toBe('test-4@xn--bokfring-q4a.ai')
    expect(asciiEmail('not an address')).toBe('not an address')
  })
})

describe('sameEmail', () => {
  it('matches an address typed as shown with the one stored', () => {
    expect(sameEmail('test-30@bokföring.ai', 'test-30@xn--bokfring-q4a.ai')).toBe(true)
    expect(sameEmail(' Test-30@Bokföring.ai ', 'test-30@xn--bokfring-q4a.ai')).toBe(true)
    expect(sameEmail('test-30@xn--bokfring-q4a.ai', 'test-30@xn--bokfring-q4a.ai')).toBe(true)
    expect(sameEmail('anna@example.se', 'Anna@Example.se')).toBe(true)
  })

  it('refuses another address', () => {
    expect(sameEmail('test-31@bokföring.ai', 'test-30@xn--bokfring-q4a.ai')).toBe(false)
    expect(sameEmail('test-30@bokforing.ai', 'test-30@xn--bokfring-q4a.ai')).toBe(false)
    expect(sameEmail('', 'test-30@xn--bokfring-q4a.ai')).toBe(false)
  })
})
