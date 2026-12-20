// The parts of brand.ts that do not depend on the build's settings, so files the build itself reads
// (seo.ts, the registry's entries) can use them too. brand.ts re-exports them.
export const NAME = 'bokföring.ai'
// The site's own address on its domain, as canonical links and search engines name it.
export const SITE_ORIGIN = 'https://xn--bokfring-q4a.ai' // bokföring.ai
// The app's public address for the API and the MCP server once bokföring.ai answers (a build with
// VITE_API_LIVE=1). Until then they answer where the app runs today, so the docs, the copy buttons and
// the install lines hand out an address that works: vite.config.ts sets __BF_API_HOST__ to the app's
// address in the pages. Files the build itself reads (vite.config.ts, seo.ts) see the launch address.
export const LAUNCH_API_HOST = 'https://app.bokföring.ai'
declare const __BF_API_HOST__: string | undefined
export const API_HOST: string = typeof __BF_API_HOST__ === 'string' ? __BF_API_HOST__ : LAUNCH_API_HOST
// The app's MCP server (the same path as the app's own connect dialog).
// tool_namespace=bokforing gives the tools our names (bokforing_*); the app hands out the same.
export const MCP_URL = `${API_HOST}/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing`
// Our public source (AGPL), published from the code that runs after every deploy. As theirs, the
// header, the footer and the docs link it with GitHub's mark.
export const SOURCE_REPO = 'https://github.com/leadsterAI/bokforing-ai'

// The company behind the site. A Swedish site that sells a service must say who runs it: name,
// organisation number, address and e-mail (lagen om elektronisk handel, 8 §), and the privacy policy
// must name who is responsible for the data. Fill this in before launch (LAUNCH.md): the footer's
// Kontakt, the privacy policy, the terms and the structured data then name the company. While it is
// null they name only the e-mail address, as today. Never put an invented company here.
export type Company = {
  /** The registered name, as Bolagsverket has it ("Exempel AB"). */
  name: string
  /** Organisationsnummer, 556677-8899. */
  orgNr: string
  /** Momsregistreringsnummer, SE556677889901, once the company is registered for VAT. */
  vatNr?: string
  street: string
  postalCode: string
  city: string
  /** Styrelsens säte: the municipality the articles of association name. */
  seat: string
}
export const COMPANY: Company | null = null
