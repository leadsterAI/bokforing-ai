import { describe, it, expect } from 'vitest'
import { INVITE_TTL_HOURS } from '@/lib/auth/invite-ttl'
import {
  generateInviteEmailHtml,
  generateInviteEmailText,
  generateTeamInviteEmailHtml,
  generateTeamInviteEmailText,
} from '../invite-templates'

/**
 * The invitation mails tell the invitee how long the link works. That
 * sentence used to carry its own number ("7 dagar") in five places, so the
 * mail could promise more than `expires_at` granted. It now prints the
 * invitation lifetime itself.
 */
describe('invitation mails state the real link lifetime', () => {
  const company = {
    companyName: 'Kund AB',
    inviterEmail: 'sara@siffra.se',
    inviteUrl: 'https://app.example.test/invite/tok-1',
  }
  const team = {
    inviterEmail: 'sara@siffra.se',
    inviteUrl: 'https://app.example.test/invite/tok-1',
  }

  const mails: Array<[string, string]> = [
    ['company invite, html', generateInviteEmailHtml(company)],
    ['company invite, text', generateInviteEmailText(company)],
    ['team invite, html', generateTeamInviteEmailHtml(team)],
    ['team invite, text', generateTeamInviteEmailText(team)],
    ['branded team invite, html', generateTeamInviteEmailHtml({ ...team, appName: 'Siffra' })],
    ['branded team invite, text', generateTeamInviteEmailText({ ...team, appName: 'Siffra' })],
  ]

  it.each(mails)('%s', (_name, body) => {
    expect(body).toContain(`Länken är giltig i ${INVITE_TTL_HOURS} timmar.`)
    expect(body).not.toMatch(/giltig i \d+ dagar/)
  })

  it('says 24 timmar today', () => {
    expect(generateInviteEmailText(company)).toContain('Länken är giltig i 24 timmar.')
  })
})

// bokföring.ai: the company's name and the byrå's are their owners' own text, sent
// from our mail domain to an address the inviter picks: escaped in the HTML, so
// markup arrives as text. Addresses read in Unicode, as everywhere else.
describe('invitation mails escape what people typed and name addresses in Unicode', () => {
  const company = {
    companyName: 'Kund AB <a href="https://evil.example">Logga in här</a>',
    inviterEmail: 'sara@xn--bokfring-q4a.ai',
    inviteUrl: 'https://app.example.test/invite/tok-1',
  }

  it('the company invite', () => {
    const html = generateInviteEmailHtml(company)
    expect(html).not.toContain('<a href="https://evil.example">')
    expect(html).toContain('Kund AB &lt;a href=&quot;https://evil.example&quot;&gt;Logga in här&lt;/a&gt;')
    expect(html).toContain('sara@bokföring.ai')
    expect(html).not.toContain('xn--')
    expect(generateInviteEmailText(company)).toContain('av sara@bokföring.ai.')
  })

  it('the byrå team invite', () => {
    const team = { inviterEmail: 'sara@xn--bokfring-q4a.ai', inviteUrl: 'https://app.example.test/invite/tok-1', appName: 'Byrå <b>Ett</b>' }
    const html = generateTeamInviteEmailHtml(team)
    expect(html).not.toContain('<b>Ett</b>')
    expect(html).toContain('Byrå &lt;b&gt;Ett&lt;/b&gt;')
    expect(html).toContain('sara@bokföring.ai')
    expect(generateTeamInviteEmailText(team)).toContain('sara@bokföring.ai')
  })

  it("the byrå's name in capitals over the mail is escaped after it is upper-cased, never &AMP;", () => {
    const html = generateTeamInviteEmailHtml({ inviterEmail: 'sara@example.se', inviteUrl: 'https://app.example.test/invite/tok-2', appName: 'Svensson & Partner' })
    expect(html).toContain('SVENSSON &amp; PARTNER')
    expect(html).not.toContain('&AMP;')
  })
})
