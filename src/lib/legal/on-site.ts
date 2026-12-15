/**
 * Where bokföring.ai's legal documents live until the app has its own.
 *
 * The pages in app/(public) (terms, privacy, dpa, subprocessors) are the
 * original publisher's: they name its company, organisation number and
 * address, and describe its hosting. None of that is ours, so next.config.ts
 * forwards each app address below to the website's page beside it, which says
 * what is true today. Remove an entry once the app's page names our company
 * (LEGAL_PROVIDER in ./documents.ts) and describes our own service.
 */
export const LEGAL_PAGES_ON_SITE: ReadonlyArray<readonly [appPath: string, sitePage: string]> = [
  ['/terms', 'villkor'],
  // An earlier wording at its own address (LEGAL_DOCUMENTS.terms.previousVersionPaths).
  ['/terms/:version', 'villkor'],
  ['/privacy', 'integritetspolicy'],
  ['/dpa', 'dpa'],
  // A part of the DPA: the site's DPA page says which sub-processors we use.
  ['/subprocessors', 'dpa'],
]

/** The website on its own domain, where the forwards above lead. */
export const SITE_ORIGIN = 'https://xn--bokfring-q4a.ai'

/**
 * bokföring.ai has no address yet (DNS pending), so a link to it leads
 * nowhere. Until it answers, the preview app (served on an sslip.io host)
 * sends the legal pages to where the website runs today. Drop this once
 * bokföring.ai answers: every host then goes to SITE_ORIGIN.
 */
export const SITE_WHILE_DOMAIN_PENDING = {
  /** The preview app's host, as the `has` host matcher of a Next.js redirect reads it. */
  host: '(?:.+\\.)?sslip\\.io',
  origin: 'https://aisetups.ai/bokf%C3%B6ring.ai',
} as const
