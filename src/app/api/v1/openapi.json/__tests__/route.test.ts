import { describe, expect, it } from 'vitest'
import { GET } from '../route'

describe('GET /api/v1/openapi.json', () => {
  it('is the spec as JSON, naming the MCP tools as a connection from the app sees them', async () => {
    const res = await GET(new Request('https://app.example.test/api/v1/openapi.json'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('application/json')
    const text = await res.text()
    const spec = JSON.parse(text) as { openapi: string; paths: Record<string, unknown> }
    expect(spec.openapi).toMatch(/^3\.1/)
    expect(Object.keys(spec.paths).length).toBeGreaterThan(100)
    expect(text).not.toMatch(/\b(?:gnubok|accounted)_(?!sk_|rt_|pk_)[a-z]/)
    expect(text).toContain('bokforing_')
  })
})
