import { NextResponse } from 'next/server'
import { ERROR_CODE_SEGMENT, docsUrlFor } from '@/lib/api/v1/error-docs'
import { SITE_WHILE_DOMAIN_PENDING } from '@/lib/legal/on-site'

/**
 * `/docs/api/errors/<CODE>`: the per-code address the v1 error envelope's
 * `docs_url` carried until 2026-11. The docs site has no page per code, so a
 * stored link is forwarded to the code's anchor in the error catalogue.
 * next.config.ts keeps this path out of its /docs/api/* forward so the
 * request reaches this route.
 */
const CODE = new RegExp(`^${ERROR_CODE_SEGMENT}$`)
const PENDING_HOST = new RegExp(`^${SITE_WHILE_DOMAIN_PENDING.host}$`, 'i')

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params
  if (!CODE.test(code)) return new NextResponse(null, { status: 404 })
  // While bokföring.ai has no address yet, the preview host goes where the
  // website runs today, temporarily (the same rule as next.config.ts).
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host).split(':')[0]
  if (PENDING_HOST.test(host)) {
    return NextResponse.redirect(`${SITE_WHILE_DOMAIN_PENDING.origin}/docs/api/errors#${code.toLowerCase()}`, 307)
  }
  return NextResponse.redirect(docsUrlFor(code), 308)
}
