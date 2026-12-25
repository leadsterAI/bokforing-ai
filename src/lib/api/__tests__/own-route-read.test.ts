import { describe, expect, it, vi } from 'vitest'
import { readOwnRoute } from '../own-route-read'


describe('readOwnRoute', () => {
  it('hands back the route’s JSON, called with the path and params', async () => {
    const handler = vi.fn(async (request: Request, context: { params: Promise<{ id: string }> }) => {
      const { id } = await context.params
      return Response.json({ data: { url: new URL(request.url).pathname + new URL(request.url).search, id } })
    })
    await expect(readOwnRoute(handler, '/api/x/7/count?y=1', { id: '7' })).resolves.toEqual({ data: { url: '/api/x/7/count?y=1', id: '7' } })
  })

  it('is null when the route refuses, throws or answers what is not JSON', async () => {
    await expect(readOwnRoute(async () => Response.json({ error: 'no' }, { status: 403 }), '/api/x')).resolves.toBeNull()
    await expect(readOwnRoute(async () => { throw new Error('down') }, '/api/x')).resolves.toBeNull()
    await expect(readOwnRoute(async () => new Response('<html>', { status: 200 }), '/api/x')).resolves.toBeNull()
  })

  it('gives up after the wait, so the page reads it itself', async () => {
    vi.useFakeTimers()
    try {
      const slow = readOwnRoute(() => new Promise<Response>(() => {}), '/api/x', {}, 1500)
      await vi.advanceTimersByTimeAsync(1500)
      await expect(slow).resolves.toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
