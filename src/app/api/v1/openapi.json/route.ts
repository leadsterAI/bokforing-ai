/**
 * GET /api/v1/openapi.json: public OpenAPI 3.1 spec for the v1 surface.
 *
 * Generated from the Zod schema registry at request time. Cached for 5
 * minutes in shared caches.
 */

import { NextResponse } from 'next/server'
import { generateOpenApiSpec } from '@/lib/api/v1/registry'
import { withPublicSecurityHeaders } from '@/lib/api/v1/security-headers'
import { getCanonicalBaseUrl } from '@/lib/api/v1/base-url'
import { publicToolNames } from '@/lib/docs/public-tool-names'
import '@/lib/api/v1/load-routes'

export async function GET(_request: Request) {
  const spec = generateOpenApiSpec(getCanonicalBaseUrl())

  // The MCP tools its descriptions name, by the names a connection from this
  // app sees (bokforing_*). Only identifiers inside strings change, so the
  // JSON stays the same document.
  return new NextResponse(publicToolNames(JSON.stringify(spec)), {
    status: 200,
    headers: withPublicSecurityHeaders({
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    }),
  })
}
