import { afterEach, describe, expect, it, vi } from 'vitest'
import { skatteverketHere } from '../skatteverket-here'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('skatteverketHere', () => {
  it('is closed without the switch, and with the switch but no client of its own or connector', () => {
    vi.stubEnv('SKATTEVERKET_OAUTH2_CLIENT_ID', '')
    vi.stubEnv('SKATTEVERKET_APIGW_CLIENT_ID', '')
    vi.stubEnv('GNUBOK_CONNECTOR_KEY', '')
    expect(skatteverketHere({})).toBe(false)
    expect(skatteverketHere({ SKATTEVERKET_ENABLED: 'true' })).toBe(false)
  })

  it('runs with the switch exactly "true" and an OAuth client of its own', () => {
    vi.stubEnv('SKATTEVERKET_OAUTH2_CLIENT_ID', 'client-1')
    expect(skatteverketHere({ SKATTEVERKET_ENABLED: 'true' })).toBe(true)
    expect(skatteverketHere({ SKATTEVERKET_ENABLED: '1' })).toBe(false)
  })
})
