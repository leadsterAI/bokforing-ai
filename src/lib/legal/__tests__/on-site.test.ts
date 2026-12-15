import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import nextConfig from '../../../../next.config'
import { LEGAL_DOCUMENTS } from '../documents'
import { LEGAL_PAGES_ON_SITE, SITE_WHILE_DOMAIN_PENDING } from '../on-site'

const SITE = 'https://xn--bokfring-q4a.ai/'

/** Whether a Next.js source pattern with plain :params matches a path. */
const matches = (source: string, pathname: string) =>
  new RegExp(`^${source.replace(/:[a-z]+/gi, '[^/]+')}$`).test(pathname)

// The legal pages in app/(public) name the original publisher's company and
// hosting. Until the app has its own, each one forwards to the website's page.
describe('legal pages on the website', () => {
  it('forwards each listed address to the site page, temporarily', async () => {
    const rules = (await nextConfig.redirects!()).filter((rule) =>
      LEGAL_PAGES_ON_SITE.some(([source]) => source === rule.source),
    )
    const plain = rules.filter((rule) => !('has' in rule && rule.has))
    expect(plain).toHaveLength(LEGAL_PAGES_ON_SITE.length)
    for (const [source, page] of LEGAL_PAGES_ON_SITE) {
      const rule = plain.find((r) => r.source === source)
      expect(rule).toMatchObject({ destination: SITE + page, permanent: false })
    }
  })

  it('sends the preview host to where the website runs while the domain is pending, before the plain rule', async () => {
    const all = await nextConfig.redirects!()
    const host = new RegExp(`^${SITE_WHILE_DOMAIN_PENDING.host}$`)
    expect(host.test('app-bsxekktc.116-203-5-206.sslip.io')).toBe(true)
    expect(host.test('app.xn--bokfring-q4a.ai')).toBe(false)
    for (const [source, page] of LEGAL_PAGES_ON_SITE) {
      const first = all.find((r) => r.source === source)
      expect(first).toMatchObject({
        has: [{ type: 'host', value: SITE_WHILE_DOMAIN_PENDING.host }],
        destination: `${SITE_WHILE_DOMAIN_PENDING.origin}/${page}`,
        permanent: false,
      })
    }
  })

  it('leaves no legal document at an address of its own', () => {
    const paths = Object.values(LEGAL_DOCUMENTS).flatMap((doc) => [doc.path, ...(doc.previousVersionPaths ?? [])])
    for (const p of paths) {
      expect(LEGAL_PAGES_ON_SITE.some(([source]) => matches(source, p)), p).toBe(true)
    }
  })

  it('points at pages the website has', () => {
    const routes = readFileSync(path.join(__dirname, '../../../../landing/src/App.tsx'), 'utf8')
    for (const [, page] of LEGAL_PAGES_ON_SITE) {
      expect(routes).toContain(`['/${page}', `)
    }
  })
})
