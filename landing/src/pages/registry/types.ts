// The long part of one registry entry's page (/community/registry/<slug>). Each entry's text is
// its own small file in ./bodies, fetched only when its page opens; the card data is in ./entries.ts.

export interface EntryBody {
  /** The TL;DR box: one to three sentences in plain words. */
  tldr: string
  /**
   * The body as Markdown: ## headings, paragraphs, - lists, 1. lists, `code`, ```fenced blocks```,
   * **bold** and [links](/path) to pages on this site (or https:// for an outside site).
   */
  md: string
  /** OAuth scopes the entry needs, as the app names them (reports:read). */
  scopes?: string[]
  /** The app's MCP tools it calls, with our prefix (bokforing_get_vat_report). */
  tools?: string[]
  /** Vanliga frågor: three to five. */
  faq: { q: string; a: string }[]
}
