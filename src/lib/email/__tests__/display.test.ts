import { describe, expect, it } from 'vitest'
import { domainToUnicode as nodeDomainToUnicode } from 'node:url'
import { decodePunycodeLabel, displayEmail, displayEmailsIn, domainToUnicode } from '../display'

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
