// One entry of the API's changelog (/docs/api/changelog), in Swedish. Written from the app's own
// changelog (src/lib/docs/content/changelog.ts), shorter, with the same facts.
export type Change = {
  /** The entry's anchor on the page: lower case a-z, 0-9 and dashes, unique on the page. */
  id: string
  /** The month the change came, 'YYYY-MM'. The first release's parts are '2026-05'. */
  month: string
  /** The area in Swedish, as a reader looks for it: 'Fakturor', 'Leverantörsfakturor', 'Webhooks'. */
  area: string
  /** A short Swedish heading, without the area or the month. */
  title: string
  /** ny: something added. andrad: a change in how something already there behaves. rattad: a fix. */
  kind: 'ny' | 'andrad' | 'rattad'
  /** One to four points in Swedish. Inside a point only `code` and **bold**. */
  points: string[]
}
