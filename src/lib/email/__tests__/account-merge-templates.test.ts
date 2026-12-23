import { describe, it, expect } from 'vitest'
import {
  generateAccountMergeEmailHtml,
  generateAccountMergeEmailSubject,
  generateAccountMergeEmailText,
} from '../account-merge-templates'
import { ACCOUNT_MERGE_LINK_TTL_HOURS } from '@/lib/auth/account-merge'

const data = {
  intoEmail: 'kim@byra.example',
  fromEmail: 'kim<script>@ny.example',
  mergeUrl: 'https://app.example/account/merge/tok"en',
}

describe('account merge mail', () => {
  it('names both logins and the link, and states how long it works', () => {
    const text = generateAccountMergeEmailText(data)
    expect(text).toContain('kim@byra.example')
    expect(text).toContain('kim<script>@ny.example')
    expect(text).toContain(data.mergeUrl)
    expect(text).toContain(`${ACCOUNT_MERGE_LINK_TTL_HOURS} timmar`)
    expect(generateAccountMergeEmailSubject({ ...data, appName: 'Byråns App' })).toBe('Slå ihop ditt konto i Byråns App')
  })

  it('escapes what it puts in the HTML', () => {
    const html = generateAccountMergeEmailHtml(data)
    expect(html).not.toContain('<script>')
    expect(html).toContain('kim&lt;script&gt;@ny.example')
    expect(html).toContain('href="https://app.example/account/merge/tok&quot;en"')
  })

  // bokföring.ai: an internationalised domain is named as a person reads it.
  it('names an xn-- address in Unicode', () => {
    const idn = { ...data, intoEmail: 'test-4@xn--bokfring-q4a.ai', fromEmail: 'kim@xn--bokfring-q4a.ai' }
    const text = generateAccountMergeEmailText(idn)
    expect(text).toContain('test-4@bokföring.ai')
    expect(text).toContain('kim@bokföring.ai')
    expect(text).not.toContain('xn--')
    expect(generateAccountMergeEmailHtml(idn)).toContain('test-4@bokföring.ai')
  })
})
