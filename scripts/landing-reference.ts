// Writes the API reference's detail for the site: one file per resource in landing/src/pages/reference,
// with every endpoint as the app's own docs render it (lib/docs/content/reference.ts): the operation,
// its scope, summary, description, when to use it and not, pitfalls, the risk flags, the query
// parameters, the request body and response fields, and the worked examples. The texts are the
// registry's own (English, as the API's message_en); tool names as a bokforing-namespaced connection
// sees them. Run from the repo root after a merge, with scripts/landing-openapi.ts:
//   npx tsx --conditions react-server scripts/landing-reference.ts
import fs from 'node:fs'
import path from 'node:path'
import {
  listEndpoints,
  queryParameters,
  responseJsonSchema,
  zodToJsonSchema,
  NoBodyResponse,
  type EndpointDefinition,
  type JsonSchema,
} from '@/lib/api/v1/registry'
import '@/lib/api/v1/load-routes'
import { RESOURCES } from '@/lib/docs/content/reference-resources'

// The same condensing as lib/docs/content/reference.ts (kept apart so that file stays theirs).
function schemaType(schema: JsonSchema): string {
  if (Array.isArray(schema.enum)) return schema.enum.map((v) => JSON.stringify(v)).join(' | ')
  if (schema.const !== undefined) return JSON.stringify(schema.const)
  const union = schema.anyOf ?? schema.oneOf
  if (union) return [...new Set(union.map(schemaType))].join(' | ')
  if (Array.isArray(schema.type)) return schema.type.map((t) => (t === 'null' ? 'null' : schemaType({ ...schema, type: t }))).join(' | ')
  if (schema.type === 'array') {
    const item = schema.items ? schemaType(schema.items) : 'unknown'
    return item.includes(' ') ? `(${item})[]` : `${item}[]`
  }
  if (schema.type === 'object' || schema.properties) return 'object'
  if (schema.type === 'integer') return 'number'
  return schema.type ?? 'unknown'
}

type Row = [name: string, type: string, required: boolean, description: string]
function fieldRows(schema: JsonSchema, prefix = ''): Row[] {
  const required = new Set(schema.required ?? [])
  return Object.entries(schema.properties ?? {}).map(([name, prop]) => [`${prefix}${name}`, schemaType(prop), required.has(name), prop.description ?? ''])
}
function responseRows(ep: EndpointDefinition): Row[] {
  if (ep.response.success === NoBodyResponse) return []
  if (ep.response.contentType && ep.response.contentType !== 'application/json') return []
  const data = responseJsonSchema(ep).properties?.data
  if (!data) return []
  if (data.type === 'array' && data.items?.properties) return fieldRows(data.items, '[].')
  const props = Object.entries(data.properties ?? {})
  if (props.length === 1) {
    const [name, only] = props[0]!
    if (only.type === 'array' && only.items?.properties) return fieldRows(only.items, `${name}[].`)
  }
  return fieldRows(data)
}

const toolNames = (t: string) => t.replace(/\b(?:gnubok|accounted)_(?!sk_|rt_|pk_)([a-z][a-z0-9_]*)/g, 'bokforing_$1')
const text = (t: string | undefined) => toolNames(t ?? '')
const rel = (p: string) => p.replace(/^\/api\/v1/, '').replace(/:([A-Za-z0-9_]+)/g, '{$1}')

const out = path.resolve('landing/src/pages/reference')
fs.mkdirSync(out, { recursive: true })
for (const f of fs.readdirSync(out)) if (f.endsWith('.json')) fs.rmSync(path.join(out, f))
const bySlug = new Map<string, EndpointDefinition[]>()
for (const ep of listEndpoints()) {
  const r = RESOURCES.find((res) => res.matcher(ep.path))
  // A resource the app's docs keep unlisted (its feature switched off) gets no page on the site either.
  if (!r || r.unlisted) continue
  bySlug.set(r.slug, [...(bySlug.get(r.slug) ?? []), ep])
}
let total = 0
let bytes = 0
for (const [slug, eps] of bySlug) {
  const rows = eps.map((ep) => ({
    key: `${ep.method} ${rel(ep.path)}`,
    op: ep.operation,
    scope: ep.scope ?? null,
    summary: text(ep.summary),
    description: text(ep.description),
    useWhen: text(ep.useWhen),
    dontUse: text(ep.doNotUseFor),
    pitfalls: ep.pitfalls.map(text),
    risk: ep.risk,
    idempotent: !!ep.idempotent,
    reversible: !!ep.reversible,
    dryRun: !!ep.dryRunSupported,
    stage: !!ep.stageSupported,
    query: queryParameters(ep).map((p): Row => [p.name, schemaType(p.schema), !!p.required, text(p.description)]),
    body: ep.request?.body ? fieldRows(zodToJsonSchema(ep.request.body)).map(([n, t, r, d]): Row => [n, t, r, text(d)]) : [],
    response: responseRows(ep).map(([n, t, r, d]): Row => [n, r ? t : `${t} (optional)`, r, text(d)]),
    exampleRequest: ep.example.request ? toolNames(JSON.stringify(ep.example.request, null, 2)) : null,
    exampleResponse: ep.example.response !== undefined ? toolNames(JSON.stringify(ep.example.response, null, 2)) : null,
  }))
  const json = JSON.stringify(rows)
  if (/gnubok\.se|accounted\.se|arcim/i.test(json) || /\bAccounted\b|\bGnubok\b/.test(json)) console.warn(`note: ${slug} names an old name or host`)
  fs.writeFileSync(path.join(out, `${slug}.json`), json + '\n')
  total += rows.length
  bytes += json.length
}
console.log(`reference: ${total} endpoints in ${bySlug.size} files, ${Math.round(bytes / 1024)} KB`)
