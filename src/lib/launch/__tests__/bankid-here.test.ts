import { afterEach, describe, expect, it, vi } from 'vitest'
import { bankIdHere } from '../bankid-here'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('bankIdHere', () => {
  it('is closed without the BankID flag, whatever key is set', () => {
    vi.stubEnv('NEXT_PUBLIC_BANKID_ENABLED', '')
    vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', '')
    expect(bankIdHere({})).toBe(false)
    expect(bankIdHere({ TIC_IDENTITY_API_KEY: 'key-1' })).toBe(false)
  })

  it('needs both the flag and TIC identity key', () => {
    vi.stubEnv('NEXT_PUBLIC_BANKID_ENABLED', 'true')
    vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', '')
    expect(bankIdHere({})).toBe(false)
    expect(bankIdHere({ TIC_IDENTITY_API_KEY: 'key-1' })).toBe(true)
  })

  it('is closed on a self-host, where BankID is never offered', () => {
    vi.stubEnv('NEXT_PUBLIC_BANKID_ENABLED', 'true')
    vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', 'true')
    expect(bankIdHere({ TIC_IDENTITY_API_KEY: 'key-1' })).toBe(false)
  })
})
