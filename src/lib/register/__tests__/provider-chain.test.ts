import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { chainRegisterProviders, registerProvider } from '../provider'
import type { RegisterCompany, RegisterLookup, RegisterProvider, RegisterSearch } from '../types'

/*
 * bokföring.ai: Leadster first, SCB when Leadster has no company to give
 * (Rasmus, 25 Dec: his 559302-1131 read as "Registret känner inte till
 * numret" while Leadster refused the key). Only both saying no is "not known".
 */
const COMPANY: RegisterCompany = {
  orgNumber: '5593021131',
  name: 'Leadster AB',
  entityType: 'aktiebolag',
  legalFormName: 'Aktiebolag',
  active: true,
  address: { street: 'KOMMENDÖRSGATAN 5', postalCode: '414 59', city: 'GÖTEBORG' },
  municipality: 'Göteborg',
  registrationDate: '2021-02-22',
  startDate: null,
  industries: [],
  registrations: { vat: true, fTax: true, employer: true },
  fiscalYearEnd: null,
  revenueSek: null,
  revenueBand: null,
  website: null,
}

function fake(name: string, lookup: RegisterLookup, search: RegisterSearch = { status: 'not_found' }) {
  const provider: RegisterProvider & { lookups: number; searches: number } = {
    name,
    lookups: 0,
    searches: 0,
    async lookup() {
      provider.lookups++
      return lookup
    },
    async search() {
      provider.searches++
      return search
    },
  }
  return provider
}

describe('two registers as one', () => {
  it('takes the first register\'s company and never asks the second', async () => {
    const first = fake('leadster', { status: 'found', company: COMPANY })
    const second = fake('scb', { status: 'not_found' })
    expect(await chainRegisterProviders(first, second).lookup('5593021131')).toEqual({ status: 'found', company: COMPANY })
    expect(second.lookups).toBe(0)
  })

  it('asks the second when the first refuses, times out, errs or does not know it', async () => {
    for (const a of [
      { status: 'unavailable', reason: 'error' },
      { status: 'unavailable', reason: 'timeout' },
      { status: 'unavailable', reason: 'rate_limited' },
      { status: 'not_found' },
    ] as RegisterLookup[]) {
      const second = fake('scb', { status: 'found', company: COMPANY })
      expect(await chainRegisterProviders(fake('leadster', a), second).lookup('5593021131')).toEqual({ status: 'found', company: COMPANY })
      expect(second.lookups).toBe(1)
    }
  })

  it('says "not known" only when both say no', async () => {
    const both = chainRegisterProviders(fake('leadster', { status: 'not_found' }), fake('scb', { status: 'not_found' }))
    expect(await both.lookup('5593021131')).toEqual({ status: 'not_found' })
    // SCB looks up no personnummer: Leadster's no stands alone there.
    const personnummer = chainRegisterProviders(fake('leadster', { status: 'not_found' }), fake('scb', { status: 'unavailable', reason: 'not_supported' }))
    expect(await personnummer.lookup('8112189876')).toEqual({ status: 'not_found' })
  })

  it('is the register not answering when one says no and the other cannot answer', async () => {
    const refusedThenNo = chainRegisterProviders(fake('leadster', { status: 'unavailable', reason: 'error' }), fake('scb', { status: 'not_found' }))
    expect(await refusedThenNo.lookup('5593021131')).toEqual({ status: 'unavailable', reason: 'error' })
    const noThenDown = chainRegisterProviders(fake('leadster', { status: 'not_found' }), fake('scb', { status: 'unavailable', reason: 'timeout' }))
    expect(await noThenDown.lookup('5593021131')).toEqual({ status: 'unavailable', reason: 'timeout' })
    const bothDown = chainRegisterProviders(fake('leadster', { status: 'unavailable', reason: 'error' }), fake('scb', { status: 'unavailable', reason: 'error' }))
    expect(await bothDown.lookup('5593021131')).toEqual({ status: 'unavailable', reason: 'error' })
    // A personnummer with Leadster down: SCB cannot say, so it is Leadster's no-answer.
    const efDown = chainRegisterProviders(fake('leadster', { status: 'unavailable', reason: 'timeout' }), fake('scb', { status: 'unavailable', reason: 'not_supported' }))
    expect(await efDown.lookup('8112189876')).toEqual({ status: 'unavailable', reason: 'timeout' })
  })

  it('searches names the same way', async () => {
    const hit = { orgNumber: '5593021131', name: 'Leadster AB', city: 'GÖTEBORG', entityType: 'aktiebolag' as const, legalFormName: 'Aktiebolag' }
    const second = fake('scb', { status: 'not_found' }, { status: 'found', hits: [hit] })
    expect(await chainRegisterProviders(fake('leadster', { status: 'not_found' }, { status: 'unavailable', reason: 'error' }), second).search('Leadster')).toEqual({ status: 'found', hits: [hit] })
    expect(await chainRegisterProviders(fake('l', { status: 'not_found' }, { status: 'not_found' }), fake('s', { status: 'not_found' }, { status: 'not_found', soleTradersOnly: true })).search('Anna')).toEqual({ status: 'not_found', soleTradersOnly: true })
    expect(await chainRegisterProviders(fake('l', { status: 'not_found' }, { status: 'not_found' }), fake('s', { status: 'not_found' }, { status: 'unavailable', reason: 'error' })).search('Anna')).toEqual({ status: 'unavailable', reason: 'error' })
  })

  it('chains Leadster and SCB where both are set up, and uses either alone', () => {
    expect(registerProvider({ LEADSTER_API_KEY: 'k', SCB_API_CERT_PFX_BASE64: 'x', SCB_API_CERT_PASSWORD: 'y' } as unknown as NodeJS.ProcessEnv)?.name).toBe('leadster+scb')
    expect(registerProvider({ LEADSTER_API_KEY: 'k' } as unknown as NodeJS.ProcessEnv)?.name).toBe('leadster')
    expect(registerProvider({} as unknown as NodeJS.ProcessEnv)).toBeNull()
  })
})
