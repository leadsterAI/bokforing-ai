/**
 * The app's old docs addresses whose page has another address on the website.
 *
 * The docs live on the website (bokföring.ai/docs/api); next.config.ts
 * forwards every /docs/api path of the app there, path for path. These pages
 * kept the app's English or older names, so a forward path for path would
 * land on the website's "page not found": each goes to its page instead.
 *
 * next.config.ts imports this file, so it imports nothing.
 */
export const DOCS_RENAMED_ON_SITE: ReadonlyArray<readonly [appPath: string, sitePath: string]> = [
  // The Claude guide in Swedish had its own address; the website has one guide.
  ['/docs/api/anslut-claude', '/docs/api/connect-claude'],
  ['/docs/api/versioning', '/docs/api/versionering'],
  // The cookbook is the website's guides, under Swedish names.
  ['/docs/api/cookbook/quickstart', '/docs/api/guider/forsta-fakturan'],
  ['/docs/api/cookbook/send-first-invoice', '/docs/api/guider/forsta-fakturan'],
  ['/docs/api/cookbook/webhooks', '/docs/api/guider/webhooks'],
  ['/docs/api/cookbook/set-up-webhooks-and-verify-signatures', '/docs/api/guider/webhooks'],
  ['/docs/api/cookbook/ingest-bank-transactions', '/docs/api/guider/banktransaktioner'],
  ['/docs/api/cookbook/file-vat-declaration', '/docs/api/guider/moms'],
  ['/docs/api/cookbook/run-payroll-and-agi', '/docs/api/guider/lon-och-agi'],
  ['/docs/api/cookbook/onboard-payroll-customer', '/docs/api/guider/lonekund'],
  ['/docs/api/cookbook/year-end-closing', '/docs/api/guider/bokslut'],
]
