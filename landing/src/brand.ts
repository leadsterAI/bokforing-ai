import { API_HOST, MCP_URL, COMPANY } from './brand-core'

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

// The hosted app is not reachable yet, so every link into it opens a stand-in on this site: Logga in
// signs straight into a demo company (/app), Kom igång opens a short sign-up and the app's files for
// agents are served as files here. VITE_APP_LIVE=1 at build time sends every link to the app again.
export const APP_LIVE = import.meta.env.VITE_APP_LIVE === '1'
// Logga in opens the app's sign-in page. Only the app's preview copy (next dev on a local database)
// has the one-click demo sign-in, /api/auth/demo-login, which answers 404 on every real deployment.
// VITE_APP_DEMO_LOGIN=1 is for that preview only: the demo here gets a quiet link into the real app,
// signed in to the preview's demo company (REAL_APP_DEMO), and with VITE_APP_LIVE=1 as well every way
// into the app (Logga in, Kom igång, a page of the app) goes there instead of the demo here.
const DEMO_LOGIN = import.meta.env.VITE_APP_DEMO_LOGIN === '1'
/** The real app's preview, signed in to its demo company in one click; '' outside the preview build. */
export const REAL_APP_DEMO = DEMO_LOGIN ? `${(import.meta.env.VITE_APP_URL as string | undefined) ?? ''}/api/auth/demo-login` : ''
// The app's own domain (API_HOST: the API, its OpenAPI spec and the MCP server) answers only on the
// launch build. The preview runs on a hidden host of its own, so the docs keep the site's copy of the
// spec and Anslut till Claude keeps the stand-in's page until then.
export const API_LIVE = APP_LIVE && !DEMO_LOGIN
const STAND_IN_PAGES: Record<string, string> = {
  '/login': '/app',
  '/register': '/app/kom-igang',
  '/starta-bolag': '/app/kom-igang',
}
// The legal documents are pages here, also once the app is live: the app's own name another company,
// so the app forwards its /terms, /privacy, /dpa and /subprocessors here too (src/lib/legal/on-site.ts
// in the app). When the app has documents of its own, both lists change together.
const LEGAL_PAGES: Record<string, string> = {
  '/privacy': '/integritetspolicy',
  '/terms': '/villkor',
  '/dpa': '/dpa',
}
const STAND_IN_FILES: Record<string, string> = {
  '/llms.txt': 'llms.txt',
  '/llms-full.txt': 'llms-full.txt',
  '/.well-known/skills/index.json': '.well-known/skills/index.json',
}

/** A link into the app, or its stand-in here while the app is not live. */
export const appLink = (path: string) => {
  if (LEGAL_PAGES[path]) return sitePath(LEGAL_PAGES[path])
  if (APP_LIVE && DEMO_LOGIN && !STAND_IN_FILES[path]) {
    // One click, signed in: Logga in and Kom igång land on the demo company's Hem, any other page of
    // the app opens signed in (the sign-in route sends the browser on to ?next=).
    const page = path === '/login' || path === '/register' ? '/' : path
    return `${BRAND.appUrl}/api/auth/demo-login${page === '/' ? '' : `?next=${encodeURIComponent(page)}`}`
  }
  if (APP_LIVE) return `${BRAND.appUrl}${path}`
  if (STAND_IN_FILES[path]) return siteFile(STAND_IN_FILES[path])
  // The app's instructions (/skills/...) live under Kontext in the stand-in. Any other page of the
  // app opens the same page there (an unknown one opens Hem).
  if (path.startsWith('/skills')) return sitePath('/app/wiki')
  return sitePath(STAND_IN_PAGES[path] ?? `/app${path}`)
}

/** A real booking page (a Cal.com or Calendly event), set with VITE_BOOKING_URL at build time. Without it,
 *  /boka's time picker is a stand-in that stays in the browser (LAUNCH.md). */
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
/** The OpenAPI spec: the app's own once it is live, until then a copy this site serves. */
export const OPENAPI_URL = API_LIVE ? `${API_HOST}/api/v1/openapi.json` : siteFile('api/v1/openapi.json')

// The link that opens Claude's add-connector dialog with the MCP server filled in.
// Until the app is live its MCP server does not answer, so the button opens the stand-in's
// Koppla en agent page instead of a connector Claude cannot reach.
export const CLAUDE_ADD = API_LIVE
  ? `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(
      BRAND.name,
    )}&connectorUrl=${encodeURIComponent(`${MCP_URL}&client=claude-connector&auth=required`)}`
  : sitePath('/app/settings/api')
