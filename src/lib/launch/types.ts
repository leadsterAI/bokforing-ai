/**
 * What this installation can really run of the services that go through an
 * outside party (docs/SELF-HOSTING.md, "Connector subscription"): bank sync,
 * Skatteverket, Peppol, company lookup and the direct moves from other
 * programs, and whether it has a mail provider at all. Read on the server (lib/launch/availability.ts), handed to the
 * browser by GET /api/launch/availability and useLaunchAvailability().
 *
 * Bokföring.ai's preview runs without those credentials, and a dev server
 * opens every capability, so without this the buttons led into errors. A
 * place that offers one of them asks here first and shows a short note
 * instead (LaunchNote) when it cannot run.
 */
export type MigrationProvider = 'fortnox' | 'visma' | 'bjornlunden' | 'bokio' | 'briox'

export interface LaunchAvailability {
  /** Reading bank accounts (Enable Banking on own credentials, or the connector on a self-host). */
  bank: boolean
  /** Skatteverket: BankID login, filing moms and AGI, the skattekonto feed. */
  skatteverket: boolean
  /** Sending and receiving e-invoices through an access point. */
  peppol: boolean
  /** Looking a company up by its organisationsnummer (TIC). */
  companyLookup: boolean
  /**
   * Filling a new customer or supplier from the register by its
   * organisationsnummer: SCB's own client, or our register (LEADSTER_API_KEY).
   */
  partyLookup: boolean
  /**
   * The company's own register lookup (lib/register): the way in, and
   * refreshing Bolagsuppgifter where the original's profile service (TIC)
   * is not set up. Our register (LEADSTER_API_KEY) or SCB's certificate.
   */
  companyRegister: boolean
  /** The direct move from each program. Bokio and Briox use the customer's own token. */
  migration: Record<MigrationProvider, boolean>
  /**
   * Sending e-mail: invoices, reminders, payslips, confirmations and the
   * sign-in mails (password reset). The app's own mail service (Resend or
   * SMTP); the auth server sends through the same provider, directly or
   * through /api/auth/email-hook, so one answer covers both.
   */
  mail: boolean
  /**
   * Receiving underlag by e-mail at the company's own address (Mejla in
   * underlag): an inbound mail domain, RESEND_INBOUND_DOMAIN.
   */
  inboxMail: boolean
  /**
   * Reading underlag automatically (amount, supplier, VAT off a receipt or an
   * invoice): an AI provider (lib/ai/config, ANTHROPIC_API_KEY, Bedrock or an
   * OpenAI-compatible endpoint). Without one, uploads are kept unread.
   */
  documentReading: boolean
  /**
   * Sending underlag over WhatsApp: a WhatsApp Business number on the Cloud
   * API (WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID).
   */
  whatsapp: boolean
  /** Reading a Gmail mailbox for underlag: a Google OAuth client (GOOGLE_MAIL_CLIENT_ID and _SECRET). */
  gmail: boolean
  /**
   * Stripe for the company's own sales (payouts, payment links): the
   * platform's Connect keys (STRIPE_SECRET_KEY and STRIPE_CONNECT_CLIENT_ID,
   * extensions/general/stripe/lib/connect.ts).
   */
  stripe: boolean
  /** Zettle card sales: an OAuth client and its credential key (extensions/general/zettle/lib/credentials.ts). */
  zettle: boolean
  /**
   * bokföring.ai: the webshops a company connects with its own shop's keys
   * (Shopify, WooCommerce): the deployment's key for storing them, the test
   * their isShopifyConfigured / isWooCommerceConfigured make. Optional: read
   * where a page names what the paid plan runs here (lib/launch/plan-services.ts).
   */
  webshops?: boolean
  /**
   * Kassasystem: the POS connections run through the connector service
   * (lib/pos-sales/connect-client.ts isPosConnectConfigured), so they need its config.
   */
  pos: boolean
  /**
   * Kortköp (spend platforms): the same connector service
   * (lib/spend/connect-client.ts isSpendConnectConfigured); without it
   * GET /api/spend/providers answers 503 SPEND_CONNECT_UNCONFIGURED.
   */
  spend: boolean
  /**
   * Cloud backup to Google Drive or Dropbox: an OAuth app for either
   * (extensions/general/cloud-backup/lib/google-oauth.ts, dropbox-oauth.ts).
   */
  cloudBackup: boolean
}
