import { NextResponse } from 'next/server'
import { SHORT_MCP_PATH, buildProtectedResourceMetadata } from '@/lib/auth/protected-resource-metadata'

/**
 * bokföring.ai: the endpoint-appended RFC 9728 discovery for the short MCP
 * address (/mcp/.well-known/oauth-protected-resource), which a connector
 * dialog may try beside the path-based form: the same document, naming /mcp.
 */
export async function GET(request: Request): Promise<Response> {
  return NextResponse.json(await buildProtectedResourceMetadata(request, SHORT_MCP_PATH))
}
