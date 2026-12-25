import { describe, expect, it } from 'vitest'
import { GET } from '../index.json/route'

// The catalogue is public: an agent that finds it connects with the address
// it gives and calls the tools its summaries name. Both are as a connection
// the app hands out sees them (tool_namespace=bokforing), never the
// canonical gnubok_ ids.
describe('/.well-known/skills/index.json', () => {
  it('hands out the bokforing address and names its tools as that connection does', async () => {
    const body = await (await GET(new Request('http://localhost/.well-known/skills/index.json'))).json()
    // bokföring.ai: the short address, whose proxy rewrite names the bokforing tools (lib/mcp/short-address.ts).
    expect(body.mcp_endpoint).toMatch(/^https?:\/\/[^/]+\/mcp$/)
    const text = JSON.stringify(body)
    expect(text).not.toMatch(/gnubok/i)
    expect(text).toContain('bokforing_lookup_company')
  })
})
