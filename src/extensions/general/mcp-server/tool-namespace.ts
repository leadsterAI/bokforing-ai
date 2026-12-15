/**
 * The public prefix a connection sees on tool names. Tools are registered
 * under their canonical gnubok_ ids, which a connection gets without
 * `?tool_namespace=` (or with an unknown value), so existing connections
 * keep their names. The app hands out URLs with `tool_namespace=bokforing`
 * (onboarding/checklist.ts), so a new connection sees bokforing_ names.
 */
export type McpToolNamespace = 'bokforing' | 'accounted' | 'gnubok'

export const DEFAULT_TOOL_NAMESPACE: McpToolNamespace = 'gnubok'

export const TOOL_NAMESPACE_QUERY_PARAM = 'tool_namespace'
/**
 * `?company=<uuid>` on the MCP endpoint pins the whole connection to one
 * company: it becomes the default, the company switch disappears from
 * tools/list, and a call naming another company_id is refused. Parsed by
 * parseCompanyPin in company-routing.ts.
 */
export const COMPANY_PIN_QUERY_PARAM = 'company'

const CANONICAL_TOOL_PREFIX = 'gnubok_'
const PUBLIC_TOOL_PREFIX: Record<McpToolNamespace, string> = {
  bokforing: 'bokforing_',
  accounted: 'accounted_',
  gnubok: CANONICAL_TOOL_PREFIX,
}
/** Prefixes a caller may use for a tool on any connection, besides the canonical one. */
const ALIAS_TOOL_PREFIXES = ['bokforing_', 'accounted_'] as const
const CANONICAL_TOOL_REFERENCE_RE = /\bgnubok_[A-Za-z0-9_]+\b/g
const ALIAS_TOOL_REFERENCE_RE = /\b(?:bokforing|accounted)_[A-Za-z0-9_]+\b/g

/**
 * The namespace the URL names, as the fixed literal, or null when it names
 * none we serve. Never the raw parameter value: what this returns may be
 * echoed into advertised URLs.
 */
export function requestedToolNamespace(request: Request): McpToolNamespace | null {
  const requested = new URL(request.url).searchParams.get(TOOL_NAMESPACE_QUERY_PARAM)
  return requested === 'bokforing' || requested === 'accounted' || requested === 'gnubok'
    ? requested
    : null
}

export function resolveMcpToolNamespace(request: Request): McpToolNamespace {
  return requestedToolNamespace(request) ?? DEFAULT_TOOL_NAMESPACE
}

export function toCanonicalToolName(name: string): string {
  const alias = ALIAS_TOOL_PREFIXES.find((prefix) => name.startsWith(prefix))
  if (!alias) return name
  return `${CANONICAL_TOOL_PREFIX}${name.slice(alias.length)}`
}

export function toPublicToolName(name: string, namespace: McpToolNamespace): string {
  if (namespace === 'gnubok' || !name.startsWith(CANONICAL_TOOL_PREFIX)) return name
  return `${PUBLIC_TOOL_PREFIX[namespace]}${name.slice(CANONICAL_TOOL_PREFIX.length)}`
}

export function canonicalizeToolReferencesInText(text: string): string {
  return text.replace(ALIAS_TOOL_REFERENCE_RE, (name) => toCanonicalToolName(name))
}

export function projectToolReferencesInText(
  text: string,
  namespace: McpToolNamespace,
  canonicalToolNames: ReadonlySet<string>,
): string {
  if (namespace === 'gnubok') return text
  return text.replace(CANONICAL_TOOL_REFERENCE_RE, (name) =>
    canonicalToolNames.has(name) ? toPublicToolName(name, namespace) : name
  )
}

/**
 * Project server-owned MCP payloads into the selected public namespace.
 *
 * Only exact references to registered tool names are rewritten. Wire-format
 * identifiers such as API keys therefore remain unchanged.
 */
export function projectToolReferences<T>(
  value: T,
  namespace: McpToolNamespace,
  canonicalToolNames: ReadonlySet<string>,
): T {
  if (namespace === 'gnubok') return value

  if (typeof value === 'string') {
    return projectToolReferencesInText(value, namespace, canonicalToolNames) as T
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      projectToolReferences(item, namespace, canonicalToolNames)
    ) as T
  }

  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        projectToolReferences(item, namespace, canonicalToolNames),
      ])
    ) as T
  }

  return value
}
