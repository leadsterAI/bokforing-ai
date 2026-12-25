import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { MCP_ENDPOINT_PATH, SHORT_MCP_PATH, cameByShortMcpAddress, isShortMcpPath, shortMcpTarget } from '../short-address'
import { MCP_RESOURCE_PATH, buildProtectedResourceMetadata } from '@/lib/auth/protected-resource-metadata'
import { GET as pathBasedMetadata } from '@/app/.well-known/oauth-protected-resource/[...path]/route'

/*
 * bokföring.ai: the MCP server's short address, /mcp (Rasmus, 25 Dec: "our
 * MCP address short and clean: /mcp on our own host, no query string, OAuth
 * discovery still working").
 */
describe('the short MCP address', () => {
  it('is the MCP endpoint itself', () => {
    expect(MCP_ENDPOINT_PATH).toBe(MCP_RESOURCE_PATH)
    expect(SHORT_MCP_PATH).toBe('/mcp')
  })

  it('serves /mcp as the endpoint with our tool names and an eager sign-in', () => {
    const target = shortMcpTarget(new URL('https://bokforing.example/mcp'))
    expect(target?.pathname).toBe(MCP_RESOURCE_PATH)
    expect(target?.searchParams.get('tool_namespace')).toBe('bokforing')
    expect(target?.searchParams.get('auth')).toBe('required')
    expect(target?.searchParams.get('door')).toBe('mcp')
    expect(target?.origin).toBe('https://bokforing.example')
    expect(shortMcpTarget(new URL('https://bokforing.example/mcp/'))?.pathname).toBe(MCP_RESOURCE_PATH)
    expect(cameByShortMcpAddress(new Request(target!.toString()))).toBe(true)
  })

  it('sends the endpoint-appended discovery to the path-based document for /mcp', () => {
    const target = shortMcpTarget(new URL('https://bokforing.example/mcp/.well-known/oauth-protected-resource'))
    expect(target?.pathname).toBe('/.well-known/oauth-protected-resource/mcp')
    expect(target?.search).toBe('')
  })

  it('leaves every other address alone, the long one too', () => {
    expect(shortMcpTarget(new URL('https://bokforing.example/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing'))).toBeNull()
    expect(shortMcpTarget(new URL('https://bokforing.example/mcpx'))).toBeNull()
    expect(shortMcpTarget(new URL('https://bokforing.example/settings/mcp'))).toBeNull()
    expect(cameByShortMcpAddress(new Request('https://bokforing.example/api/extensions/ext/mcp-server/mcp'))).toBe(false)
  })

  it('names /mcp as the resource in its discovery, with nothing else', async () => {
    const meta = await buildProtectedResourceMetadata(new Request('http://localhost:3000/.well-known/oauth-protected-resource/mcp'), SHORT_MCP_PATH)
    expect(new URL(meta.resource).pathname).toBe('/mcp')
    expect(new URL(meta.resource).search).toBe('')
    expect(meta.scopes_supported).toEqual(['mcp'])
    const res = await pathBasedMetadata(new Request('http://localhost:3000/.well-known/oauth-protected-resource/mcp'), { params: Promise.resolve({ path: ['mcp'] }) })
    expect(res.status).toBe(200)
    expect(new URL((await res.json()).resource).pathname).toBe('/mcp')
  })

  it('goes past the session work of the proxy to its own route, and is challenged with its own document', () => {
    expect(isShortMcpPath('/mcp')).toBe(true)
    expect(isShortMcpPath('/mcp/')).toBe(true)
    expect(isShortMcpPath('/mcp/.well-known/oauth-protected-resource')).toBe(true)
    expect(isShortMcpPath('/mcpx')).toBe(false)
    expect(isShortMcpPath('/mcp/other')).toBe(false)
    const proxy = fs.readFileSync(path.resolve(__dirname, '../../../proxy.ts'), 'utf8')
    const handle = proxy.slice(proxy.indexOf('async function handle(request: NextRequest)'))
    expect(handle.indexOf('if (isShortMcpPath(request.nextUrl.pathname)) return NextResponse.next()')).toBeGreaterThan(-1)
    expect(handle.indexOf('isShortMcpPath(request.nextUrl.pathname)')).toBeLessThan(handle.indexOf('updateSession(request)'))
    const route = fs.readFileSync(path.resolve(__dirname, '../../../app/mcp/route.ts'), 'utf8')
    expect(route).toContain("const ENDPOINT = { params: Promise.resolve({ path: ['mcp-server', 'mcp'] }) }")
    const server = fs.readFileSync(path.resolve(__dirname, '../../../extensions/general/mcp-server/server.ts'), 'utf8')
    expect(server).toContain('resourceMetadataUrl.pathname = `/.well-known/oauth-protected-resource${SHORT_MCP_PATH}`')
  })
})
