// Writes the app's OpenAPI 3.1 spec and its public skills index into landing/public, so the site can
// serve copies while the app is not live. Run from the repo root:
//   npx tsx --conditions react-server scripts/landing-openapi.ts
// Loading every v1 route takes several minutes.
import fs from 'node:fs'
import path from 'node:path'
import { generateOpenApiSpec } from '@/lib/api/v1/registry'
import '@/lib/api/v1/load-routes'
import { workflowSkills } from '@/extensions/general/mcp-server/skills'
import { API_V1_VERSION } from '@/lib/api/v1/version'

const HOST = 'https://app.bokföring.ai'
const out = path.resolve('landing/public')
const spec = generateOpenApiSpec(HOST)
// Tool names as a connection with tool_namespace=bokforing sees them (the site's MCP links ask for
// it). The spec names keys by the prefix new keys carry (bokforing_sk_); the lookahead keeps any
// key-shaped identifier out of the tool-name rewrite.
const toolNames = (t: string) => t.replace(/\b(?:gnubok|accounted)_(?!sk_|rt_|pk_)([a-z][a-z0-9_]*)/g, 'bokforing_$1')
const text = toolNames(JSON.stringify(spec))
if (/gnubok\.se|accounted\.se|arcim/i.test(text)) console.warn('note: the spec names an old host')
fs.mkdirSync(path.join(out, 'api/v1'), { recursive: true })
fs.writeFileSync(path.join(out, 'api/v1/openapi.json'), text)
const index = {
  schema_version: '1',
  api_version: API_V1_VERSION,
  docs_url: `${HOST}/docs/api`,
  mcp_endpoint: `${HOST}/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing`,
  skills: workflowSkills.map((s) => ({ slug: s.slug, name: s.name, summary: toolNames(s.summary), tags: s.tags })),
}
fs.mkdirSync(path.join(out, '.well-known/skills'), { recursive: true })
fs.writeFileSync(path.join(out, '.well-known/skills/index.json'), JSON.stringify(index, null, 2) + '\n')
console.log(`openapi.json ${Math.round(text.length / 1024)} KB, ${Object.keys((spec as { paths?: object }).paths ?? {}).length} paths; skills ${index.skills.length}`)
