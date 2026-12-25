import {
  DELETE as endpointDELETE,
  GET as endpointGET,
  POST as endpointPOST,
} from '../api/extensions/ext/[...path]/route'
import { shortMcpTarget } from '@/lib/mcp/short-address'

/**
 * bokföring.ai: the MCP server at its short address, /mcp on our own host
 * (lib/mcp/short-address.ts). Each request goes to the endpoint itself, in
 * this process, as the long address with its query filled in (our tool
 * names, the eager sign-in, the mark that names /mcp in the 401's discovery
 * link): the same handler, the same Origin check, the same answers.
 */
export const maxDuration = 800

const ENDPOINT = { params: Promise.resolve({ path: ['mcp-server', 'mcp'] }) }

async function asEndpointRequest(request: Request): Promise<Request> {
  const url = new URL(request.url)
  url.pathname = '/mcp'
  const target = shortMcpTarget(url) ?? url
  const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer()
  return new Request(target, { method: request.method, headers: request.headers, body, signal: request.signal })
}

export async function POST(request: Request): Promise<Response> {
  return endpointPOST(await asEndpointRequest(request), ENDPOINT)
}

export async function GET(request: Request): Promise<Response> {
  return endpointGET(await asEndpointRequest(request), ENDPOINT)
}

export async function DELETE(request: Request): Promise<Response> {
  return endpointDELETE(await asEndpointRequest(request), ENDPOINT)
}
