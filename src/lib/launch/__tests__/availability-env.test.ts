import { describe, expect, it } from 'vitest'
import { launchAvailability } from '../availability'

/**
 * Mail and Peppol are read from the environment, by the rules their own
 * services use, so the dashboard layout never waits for the extensions to
 * load (scripts/checks/static-init-import).
 */
describe('launchAvailability reads mail and Peppol without waiting for init', () => {
  it('has no mail and no Peppol with nothing set', async () => {
    const a = await launchAvailability({})
    expect(a.mail).toBe(false)
    expect(a.peppol).toBe(false)
  })

  it('takes Resend with a key and a real sender, SMTP with a host and a sender', async () => {
    expect((await launchAvailability({ RESEND_API_KEY: 're_x', RESEND_FROM_EMAIL: 'hej@example.se' })).mail).toBe(true)
    expect((await launchAvailability({ RESEND_API_KEY: 're_x', RESEND_FROM_EMAIL: 'noreply@localhost' })).mail).toBe(false)
    expect((await launchAvailability({ RESEND_API_KEY: 're_x' })).mail).toBe(false)
    expect((await launchAvailability({ SMTP_HOST: 'smtp.example.se', SMTP_FROM_EMAIL: 'hej@example.se' })).mail).toBe(true)
    expect((await launchAvailability({ SMTP_HOST: 'smtp.example.se' })).mail).toBe(false)
    // EMAIL_PROVIDER wins: SMTP named without its host is no mail, whatever Resend has.
    expect((await launchAvailability({ EMAIL_PROVIDER: 'smtp', RESEND_API_KEY: 're_x', RESEND_FROM_EMAIL: 'hej@example.se' })).mail).toBe(false)
  })

  it('has Peppol where a transport provider is named', async () => {
    expect((await launchAvailability({ PEPPOL_TRANSPORT_PROVIDER: 'storecove' })).peppol).toBe(true)
    expect((await launchAvailability({ PEPPOL_TRANSPORT_PROVIDER: '  ' })).peppol).toBe(false)
  })
})
