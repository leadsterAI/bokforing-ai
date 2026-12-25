import {
  authorizationServerForDiscoveryBase,
  resolveDiscoveryBaseUrl,
} from '@/lib/api/v1/base-url'
import { SHORT_MCP_PATH } from '@/lib/mcp/short-address'

/** Path of the one protected resource this server advertises: the MCP endpoint. */
export const MCP_RESOURCE_PATH = '/api/extensions/ext/mcp-server/mcp'

/**
 * bokföring.ai: the same endpoint's short address (lib/mcp/short-address.ts),
 * the one the app hands out. Its discovery names it as the resource.
 */
export { SHORT_MCP_PATH }

/**
 * The tool namespaces an MCP URL may name with `tool_namespace` (served by
 * extensions/general/mcp-server/tool-namespace.ts, which keeps the same list).
 */
const REFLECTABLE_TOOL_NAMESPACES = ['bokforing', 'accounted', 'gnubok'] as const

/**
 * RFC 9728 Protected Resource Metadata for the MCP endpoint.
 *
 * Served from three URLs, because clients derive the location differently:
 *   - `/.well-known/oauth-protected-resource` (root): what our 401
 *     `WWW-Authenticate: resource_metadata=` header points at; Claude Code
 *     and the stdio bridges follow that hint.
 *   - `/.well-known/oauth-protected-resource/api/extensions/ext/mcp-server/mcp`
 *     (RFC 9728 §3.1 path-based form): Claude.ai's connector setup derives
 *     this from the server URL and fetches it BEFORE any 401, so a 404 here
 *     reads as "Authorization failed" in the connector dialog.
 *   - `/api/extensions/ext/mcp-server/mcp/.well-known/oauth-protected-resource`
 *     (endpoint-appended form, tried by the same client as a fallback).
 *
 * The resource/AS URLs reflect the request host when this deployment serves
 * it (see resolveDiscoveryBaseUrl): MCP clients validate the advertised
 * resource against the server URL they were configured with, existing
 * connectors point at the legacy app.gnubok.se domain after the
 * app.accounted.se cutover, and byrå users connect through their brand domain.
 * The one exception is the authorization server on the legacy host, which is
 * the canonical one (see authorizationServerForDiscoveryBase).
 */
export async function buildProtectedResourceMetadata(
  request: Request,
  /** bokföring.ai: SHORT_MCP_PATH for the short address: the resource is /mcp, with no query to reflect. */
  resourcePath: typeof MCP_RESOURCE_PATH | typeof SHORT_MCP_PATH = MCP_RESOURCE_PATH,
): Promise<{
  resource: string
  authorization_servers: string[]
  scopes_supported: string[]
}> {
  const appUrl = await resolveDiscoveryBaseUrl(request)
  if (resourcePath === SHORT_MCP_PATH) {
    return {
      resource: new URL(SHORT_MCP_PATH, appUrl).toString(),
      authorization_servers: [authorizationServerForDiscoveryBase(appUrl)],
      scopes_supported: ['mcp'],
    }
  }
  const resource = new URL(MCP_RESOURCE_PATH, appUrl)
  // REFLECTABLE_TOOL_NAMESPACES is the COMPLETE allow-list of reflectable
  // namespaces. We never echo the inbound parameter value: on an exact match
  // we set the fixed literal, so a crafted tool_namespace (URL-special chars,
  // other values) can never reach the advertised resource URL. Do not loosen
  // this to a broader match without re-checking every downstream consumer
  // that parses `resource`.
  const requested = new URL(request.url).searchParams.get('tool_namespace')
  const namespace = REFLECTABLE_TOOL_NAMESPACES.find((literal) => literal === requested)
  if (namespace) {
    resource.searchParams.set('tool_namespace', namespace)
  }

  return {
    resource: resource.toString(),
    authorization_servers: [authorizationServerForDiscoveryBase(appUrl)],
    scopes_supported: ['mcp'],
  }
}
