/**
 * MCP tool names as a connection from this app sees them, for the docs an
 * agent or developer reads over HTTP (/llms-full.txt, the OpenAPI spec).
 *
 * Tools are registered under canonical gnubok_ ids, and the texts that name
 * them (error hints, endpoint descriptions) use those ids. The app hands out
 * every connection with tool_namespace=bokforing (mcp-server/tool-namespace.ts),
 * so a connected agent's tools are bokforing_*: the docs name them the same,
 * as the website's API docs do (scripts/landing-openapi.ts). An accounted_
 * alias is the same tool. Key prefixes (sk_, rt_, pk_) are not tool names.
 */
const TOOL_REFERENCE = /\b(?:gnubok|accounted)_(?!sk_|rt_|pk_)([a-z][a-z0-9_]*)/g

export function publicToolNames(text: string): string {
  return text.replace(TOOL_REFERENCE, 'bokforing_$1')
}
