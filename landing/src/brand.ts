import { API_HOST, MCP_URL, COMPANY, LAUNCH_API_HOST } from './brand-core'

// One place for our name and links. Change the name here and it changes everywhere.
export const BRAND = {
  name: 'bokföring.ai',
  displayName: 'bokföring.ai',
  // Set by vite.config.ts from the app's .local/state.json, so it follows the app's port.
  appUrl: (import.meta.env.VITE_APP_URL as string | undefined) ?? 'http://localhost:3000',
  // bokföring.ai is the domain. bokforing.ai without the ö belongs to someone
  // else, so nothing may point there. Mail links use the domain's ASCII form.
  domain: 'bokföring.ai',
  email: 'hej@bokföring.ai',
  emailHref: 'hej@xn--bokfring-q4a.ai',
}

/** A page on this site as a full path: the site lives under a base path (/bokf%C3%B6ring.ai). */
export const sitePath = (p: string) => (import.meta.env.VITE_PAGE_BASE as string).replace(/\/$/, '') + p
/** A file this site serves itself (llms.txt, the OpenAPI spec), from where the build's files are served. */
export const siteFile = (p: string) => import.meta.env.BASE_URL + p.replace(/^\//, '')

// Every way into the app goes to the app itself, as theirs go to app.accounted.se: Logga in to its
// /login, Kom igång to its /register, a page of the app to that page. The address is VITE_APP_URL,
// set once in vite.config.ts.
// The app's own domain (app.bokföring.ai: the API, its OpenAPI spec and the MCP server) answers only
// once bokföring.ai is launched, with VITE_API_LIVE=1 in that build. Until then API_HOST and MCP_URL
// are the app's address today (src/brand-core.ts), and the docs keep this site's copy of the spec and
// of the app's files for agents.
export const API_LIVE = import.meta.env.VITE_API_LIVE === '1'
// The legal documents are pages here, also once the app is live: the app's own name another company,
// so the app forwards its /terms, /privacy, /dpa and /subprocessors here too (src/lib/legal/on-site.ts
// in the app). When the app has documents of its own, both lists change together.
const LEGAL_PAGES: Record<string, string> = {
  '/privacy': '/integritetspolicy',
  '/terms': '/villkor',
  '/dpa': '/dpa',
}
const SITE_COPIES: Record<string, string> = {
  '/llms.txt': 'llms.txt',
  '/llms-full.txt': 'llms-full.txt',
  '/.well-known/skills/index.json': '.well-known/skills/index.json',
}

/** A link into the app (legal pages and, before launch, the agents' files stay on this site). */
export const appLink = (path: string) => {
  if (LEGAL_PAGES[path]) return sitePath(LEGAL_PAGES[path])
  if (!API_LIVE && SITE_COPIES[path]) return siteFile(SITE_COPIES[path])
  return `${BRAND.appUrl}${path}`
}

/** A real booking page (a Cal.com or Calendly event), set with VITE_BOOKING_URL at build time. Without it,
 *  /boka sends the chosen time as a request, the way the forms send (LEAD_URL, else a mail), and says we
 *  confirm it (LAUNCH.md). */
export const BOOKING_URL = (import.meta.env.VITE_BOOKING_URL as string | undefined) || ''

/**
 * Where the site's forms send what a visitor writes to us (a form service such as Formspree, or an
 * endpoint of our own), set with VITE_LEAD_URL at build time. It gets a JSON POST with email, message,
 * source, page and _subject, and the form says Skickar… and then Mottaget in place, as theirs. Without
 * it a form opens the visitor's mail program with the message filled in.
 */
export const LEAD_URL = (import.meta.env.VITE_LEAD_URL as string | undefined) || ''

// The app's public address for the API and the MCP server, as the docs show it.
export { API_HOST, MCP_URL, COMPANY }
/** A text written with the launch address (an article's code sample, a registry page, an address to
 *  copy) as it works today: app.bokföring.ai becomes the address the app answers at, until launch. */
export const withApiHost = (t: string) => (API_HOST === LAUNCH_API_HOST ? t : t.replaceAll(LAUNCH_API_HOST, API_HOST))
/** The OpenAPI spec: the app's own once it is live, until then a copy this site serves. */
export const OPENAPI_URL = API_LIVE ? `${API_HOST}/api/v1/openapi.json` : siteFile('api/v1/openapi.json')

// The link that opens Claude's add-connector dialog with the MCP server filled in: the address that
// answers today (MCP_URL), as the app's own "Öppna Claude" hands out.
export const CLAUDE_ADD = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(
  BRAND.name,
)}&connectorUrl=${encodeURIComponent(`${MCP_URL}&client=claude-connector&auth=required`)}`
