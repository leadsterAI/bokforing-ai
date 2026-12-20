import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { buildCustomRoute } from 'next/dist/lib/build-custom-route'
import nextConfig from '../../../../next.config'
import { SITE_WHILE_DOMAIN_PENDING } from '../../legal/on-site'
import { DOCS_RENAMED_ON_SITE } from '../site-pages'

const LANDING = path.join(__dirname, '../../../../landing/src')
const PREVIEW = 'app-bsxekktc.116-203-5-206.sslip.io'

type Rule = Awaited<ReturnType<NonNullable<typeof nextConfig.redirects>>>[number]

/** The first redirect Next.js applies to a path, on the preview host or on any other host. */
async function firstRedirect(pathname: string, host: 'preview' | 'other'): Promise<Rule | undefined> {
  const rules = await nextConfig.redirects!()
  return rules.find((rule) => {
    const hostRule = 'has' in rule && rule.has?.find((h) => h.type === 'host')
    if (host === 'other' && 'has' in rule && rule.has) return false
    if (host === 'preview' && hostRule && !new RegExp(`^${hostRule.value}$`).test(PREVIEW)) return false
    if ('has' in rule && rule.has?.some((h) => h.type !== 'host')) return false
    return new RegExp(buildCustomRoute('redirect', rule, ['/_next']).regex, 'i').test(pathname)
  })
}

describe('the app docs addresses on the website', () => {
  it('points each renamed address at a page the website has', () => {
    const routes = readFileSync(path.join(LANDING, 'App.tsx'), 'utf8')
    for (const [, sitePath] of DOCS_RENAMED_ON_SITE) {
      const guide = sitePath.match(/^\/docs\/api\/guider\/([a-z0-9-]+)$/)
      if (guide) expect(existsSync(path.join(LANDING, 'pages/guides', `${guide[1]}.tsx`)), sitePath).toBe(true)
      else expect(routes, sitePath).toContain(`['${sitePath}', `)
    }
  })

  it.each(DOCS_RENAMED_ON_SITE.map(([app, site]) => [app, site]))(
    'forwards %s to %s on the website',
    async (appPath, sitePath) => {
      expect(await firstRedirect(appPath, 'preview')).toMatchObject({
        destination: `${SITE_WHILE_DOMAIN_PENDING.origin}${sitePath}`,
        permanent: false,
      })
      expect(await firstRedirect(appPath, 'other')).toMatchObject({
        destination: `https://xn--bokfring-q4a.ai${sitePath}`,
        permanent: true,
      })
    },
  )

  it('sends the preview host where the website runs today, path for path and only temporarily', async () => {
    expect(await firstRedirect('/docs/api', 'preview')).toMatchObject({
      destination: `${SITE_WHILE_DOMAIN_PENDING.origin}/docs/api`,
      permanent: false,
    })
    expect(await firstRedirect('/docs/api/reference/webshop-orders', 'preview')).toMatchObject({
      destination: `${SITE_WHILE_DOMAIN_PENDING.origin}/docs/api/:path`,
      permanent: false,
    })
  })

  it('lets an old per-code error address through to its route on the preview host too', async () => {
    expect(await firstRedirect('/docs/api/errors/PERIOD_LOCKED', 'preview')).toBeUndefined()
  })
})
