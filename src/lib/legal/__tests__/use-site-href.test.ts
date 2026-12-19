import { describe, expect, it } from 'vitest'
import { siteHref } from '../use-site-href'

describe('siteHref', () => {
  it('leads to the website on bokföring.ai by default and from any other host', () => {
    expect(siteHref('/boka')).toBe('https://xn--bokfring-q4a.ai/boka')
    expect(siteHref('/boka', 'app.xn--bokfring-q4a.ai')).toBe('https://xn--bokfring-q4a.ai/boka')
  })

  it('leads to where the website runs today from the preview host, while bokföring.ai has no address', () => {
    expect(siteHref('/boka', 'app-bsxekktc.116-203-5-206.sslip.io')).toBe('https://aisetups.ai/bokf%C3%B6ring.ai/boka')
  })

  it('does not take a host that only contains the preview domain', () => {
    expect(siteHref('/boka', 'sslip.io.example.com')).toBe('https://xn--bokfring-q4a.ai/boka')
  })
})
