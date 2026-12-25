import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@/tests/render-hook'

const facts = vi.hoisted(() => ({ launch: null as null | { documentReading: boolean }, ai: true }))

vi.mock('@/lib/launch/use-launch-availability', () => ({ useLaunchAvailability: () => facts.launch }))
vi.mock('@/contexts/CompanyContext', () => ({ useCapability: (key: string) => (key === 'ai' ? facts.ai : true) }))

import { useDocumentReading } from '../use-document-reading'

afterEach(() => {
  vi.unstubAllGlobals()
  facts.launch = null
  facts.ai = true
})

async function reading(): Promise<boolean | null> {
  const hook = await renderHook(() => useDocumentReading(), undefined)
  const answer = hook.current
  await hook.unmount()
  return answer
}

describe('useDocumentReading', () => {
  it("reads underlag where the installation reads them and the company's plan includes it", async () => {
    facts.launch = { documentReading: true }
    expect(await reading()).toBe(true)
  })

  it('keeps them unread after the trial, though the installation reads', async () => {
    facts.launch = { documentReading: true }
    facts.ai = false
    expect(await reading()).toBe(false)
  })

  it('keeps them unread where the installation has no AI provider, whatever the plan', async () => {
    facts.launch = { documentReading: false }
    expect(await reading()).toBe(false)
  })

  it('says nothing while the installation is not known', async () => {
    facts.ai = false
    expect(await reading()).toBe(null)
  })
})
