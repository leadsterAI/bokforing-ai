import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createServiceClient: () => ({}) }))

const { summarizeAiWork } = await import('../ai-now')

describe('summarizeAiWork', () => {
  it('is nothing when the AI has made no proposal', () => {
    expect(summarizeAiWork([])).toEqual({ prepared: 0, approved: 0, rejected: 0, newestAt: null, day: null })
  })

  it("counts the AI's newest day in Stockholm, and what the person did with them", () => {
    const rows = [
      { status: 'pending', created_at: '2026-12-25T16:40:00Z' },
      { status: 'committed', created_at: '2026-12-25T09:00:00Z' },
      { status: 'rejected', created_at: '2026-12-24T23:30:00Z' }, // 00:30 on the 25th in Stockholm
      { status: 'committed', created_at: '2026-12-24T18:00:00Z' },
    ]
    expect(summarizeAiWork(rows)).toEqual({ prepared: 3, approved: 1, rejected: 1, newestAt: '2026-12-25T16:40:00Z', day: '2026-12-25' })
  })
})
