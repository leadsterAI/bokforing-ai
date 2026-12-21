import { getConnectorConfig } from '@/lib/connect/instance/config'
import { hasOwnEnableBankingCredentials } from '@/lib/entitlements/own-credentials'
import { skatteverketHere } from './skatteverket-here'
import { isSelfHosted } from '@/lib/env/public-flags'
import { getPeppolTransportAvailability } from '@/lib/invoices/peppol-transport'
import { getEmailService } from '@/lib/email/service'
import { getAiStatus } from '@/lib/ai/config'
import { isGoogleOAuthConfigured } from '@/extensions/general/cloud-backup/lib/google-oauth'
import { isDropboxOAuthConfigured } from '@/extensions/general/cloud-backup/lib/dropbox-oauth'
import { partyRegisterConfigured } from '@/lib/parties/register-client'
import { registerConfigured } from '@/lib/register/provider'
import type { LaunchAvailability } from './types'

type Env = Record<string, string | undefined>

/**
 * The same tests the services themselves make before they call out: the
 * credentials they need, or a connector key on a self-host (hosted never
 * routes through the connector). See lib/launch/types.ts.
 */
export async function launchAvailability(env: Env = process.env): Promise<LaunchAvailability> {
  const connector = isSelfHosted() && getConnectorConfig() !== null
  const peppol = await getPeppolTransportAvailability().catch(() => ({ available: false }))
  const mail = await getEmailService().then((svc) => svc.isConfigured()).catch(() => false) // unreadable mail settings: mail counts as not here, so nothing promises a sent mail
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
    // The same test the POS service answers with (isPosConnectConfigured).
    pos: getConnectorConfig() !== null,
    // The same test the spend service answers with (isSpendConnectConfigured).
    spend: getConnectorConfig() !== null,
    // The same tests the backup's providers answer with (CloudStorageProvider.isConfigured).
    cloudBackup: isGoogleOAuthConfigured() || isDropboxOAuthConfigured(),
  }
}
