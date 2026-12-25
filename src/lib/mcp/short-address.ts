/**
 * bokföring.ai: the MCP server's short address, /mcp on our own host (Rasmus,
 * 25 Dec: "our MCP address short and clean, no query string"). Its route
 * (src/app/mcp/route.ts) hands each request to the endpoint the app handed
 * out before, in this process, with what that address's query said filled in: our tool names (tool_namespace=bokforing)
 * and a sign-in asked for at once (auth=required: claude.ai's and Grok's
 * connector dialogs start OAuth only on a first 401; ChatGPT follows it too).
 * `door=mcp` tells the endpoint and its discovery to name /mcp as the
 * resource, the address the client was given and checks against.
 *
 * The endpoint-appended discovery form a client may try (/mcp/.well-known/
 * oauth-protected-resource) goes to the path-based document for /mcp.
 * Every other address answers null: the long one keeps working as it was.
 */
export const SHORT_MCP_PATH = '/mcp'
/** The endpoint it is (MCP_RESOURCE_PATH in lib/auth/protected-resource-metadata.ts): kept here so the proxy imports nothing more. */
export const MCP_ENDPOINT_PATH = '/api/extensions/ext/mcp-server/mcp'
export const SHORT_MCP_DOOR_PARAM = 'door'
export const SHORT_MCP_DOOR = 'mcp'

export function shortMcpTarget(url: URL): URL | null {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname
  if (path === SHORT_MCP_PATH) {
    const target = new URL(url.toString())
    target.pathname = MCP_ENDPOINT_PATH
    target.searchParams.set('tool_namespace', 'bokforing')
    if (!target.searchParams.has('auth')) target.searchParams.set('auth', 'required')
    target.searchParams.set(SHORT_MCP_DOOR_PARAM, SHORT_MCP_DOOR)
    return target
  }
  if (path === `${SHORT_MCP_PATH}/.well-known/oauth-protected-resource`) {
    const target = new URL(url.toString())
    target.pathname = `/.well-known/oauth-protected-resource${SHORT_MCP_PATH}`
    target.search = ''
    return target
  }
  return null
}

/**
 * Whether the proxy lets a path through to its own route untouched: the
 * short address and its endpoint-appended discovery (src/app/mcp). They are
 * a Bearer surface and a public document that answer for themselves, as
 * the long address does, so no session work (and no bounce to /login).
 */
export function isShortMcpPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return path === SHORT_MCP_PATH || path === `${SHORT_MCP_PATH}/.well-known/oauth-protected-resource`
}

/** Whether an MCP request came in by the short address (the /mcp route's mark). */
export function cameByShortMcpAddress(request: Request): boolean {
  return new URL(request.url).searchParams.get(SHORT_MCP_DOOR_PARAM) === SHORT_MCP_DOOR
}
