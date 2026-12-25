import { getConnectorConfig } from '@/lib/connect/instance/config'
import { hasOwnEnableBankingCredentials } from '@/lib/entitlements/own-credentials'
import { skatteverketHere } from './skatteverket-here'
import { isSelfHosted } from '@/lib/env/public-flags'
import { getAiStatus } from '@/lib/ai/config'
import { isGoogleOAuthConfigured } from '@/extensions/general/cloud-backup/lib/google-oauth'
import { isDropboxOAuthConfigured } from '@/extensions/general/cloud-backup/lib/dropbox-oauth'
import { partyRegisterConfigured } from '@/lib/parties/register-client'
import { registerConfigured } from '@/lib/register/provider'
import type { LaunchAvailability } from './types'

type Env = Record<string, string | undefined>

/**
 * Whether outbound mail is set up, by the rules the email extension picks
 * its provider with (extensions/general/email/lib/email-provider.ts:
 * EMAIL_PROVIDER, else Resend when RESEND_API_KEY is set, else SMTP when
 * SMTP_HOST is) and the test each provider's isConfigured() makes. Read
 * from the environment rather than getEmailService(), which waits for the
 * extensions to load: the dashboard layout reads this on every page, and
 * Hem must never wait for init (scripts/checks/static-init-import).
 */
function mailConfigured(env: Env): boolean {
  const explicit = (env.EMAIL_PROVIDER ?? '').trim().toLowerCase()
  const provider = explicit === 'resend' || explicit === 'smtp' ? explicit : env.RESEND_API_KEY ? 'resend' : env.SMTP_HOST ? 'smtp' : 'resend'
  if (provider === 'smtp') return Boolean(env.SMTP_HOST?.trim() && env.SMTP_FROM_EMAIL?.trim())
  return Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL && env.RESEND_FROM_EMAIL !== 'noreply@localhost')
}

/**
 * The same tests the services themselves make before they call out: the
 * credentials they need, or a connector key on a self-host (hosted never
 * routes through the connector). See lib/launch/types.ts.
 */
export async function launchAvailability(env: Env = process.env): Promise<LaunchAvailability> {
  const connector = isSelfHosted() && getConnectorConfig() !== null
  // Peppol from the settings the transport registry reads, without waiting
  // for the extensions to load: the dashboard layout reads this on every
  // page, and Hem must never wait for init (scripts/checks/static-init-import;
  // getPeppolTransportAvailability awaits whenInitialized). A named provider
  // registers its transport, and a self-host with a connector key has the
  // connector's own.
  const peppol = { available: Boolean(env.PEPPOL_TRANSPORT_PROVIDER?.trim()) || connector }
  const mail = mailConfigured(env)
  return {
    bank: hasOwnEnableBankingCredentials() || connector,
    skatteverket: skatteverketHere(env),
    peppol: peppol.available,
    companyLookup: !!env.TIC_API_PROXY_URL,
    // SCB's client or our own register; it reads only its keys from the environment it is given.
    partyLookup: partyRegisterConfigured(env as NodeJS.ProcessEnv),
    companyRegister: registerConfigured(env as NodeJS.ProcessEnv),
    migration: {
      fortnox: !!env.FORTNOX_CLIENT_ID,
      visma: !!env.VISMA_CLIENT_ID,
      bjornlunden: !!(env.BJORN_LUNDEN_CLIENT_ID && env.BJORN_LUNDEN_CLIENT_SECRET),
      bokio: true,
      briox: true,
    },
    mail,
    inboxMail: !!env.RESEND_INBOUND_DOMAIN,
    documentReading: getAiStatus().configured,
    // The same tests the channels make before they call out (whatsapp-inbox
    // whatsAppConfigured, mail isGoogleMailConfigured).
    whatsapp: !!(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
    gmail: !!(env.GOOGLE_MAIL_CLIENT_ID && env.GOOGLE_MAIL_CLIENT_SECRET),
    stripe: !!(env.STRIPE_SECRET_KEY && env.STRIPE_CONNECT_CLIENT_ID),
    zettle: !!(env.ZETTLE_CLIENT_ID && env.ZETTLE_CLIENT_SECRET && env.ZETTLE_CREDENTIALS_ENCRYPTION_KEY),
    // The same tests the shops make (shopify/woocommerce/nyehandel lib/credentials.ts isConfigured).
    webshops: !!(env.SHOPIFY_CREDENTIALS_ENCRYPTION_KEY || env.WOOCOMMERCE_CREDENTIALS_ENCRYPTION_KEY || env.NYEHANDEL_CREDENTIALS_ENCRYPTION_KEY),
    // The same test the POS service answers with (isPosConnectConfigured).
    pos: getConnectorConfig() !== null,
    // The same test the spend service answers with (isSpendConnectConfigured).
    spend: getConnectorConfig() !== null,
    // The same tests the backup's providers answer with (CloudStorageProvider.isConfigured).
    cloudBackup: isGoogleOAuthConfigured() || isDropboxOAuthConfigured(),
  }
}
