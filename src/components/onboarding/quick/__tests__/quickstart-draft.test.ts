import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readDraft, readViewCookie, writeDraft, writeViewCookie, type QuickDraft } from '../quickstart-draft'

// A tab's sessionStorage and document.cookie, as the browser keeps them.
function stubBrowser() {
  const store = new Map<string, string>()
  const cookies: string[] = []
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  })
  vi.stubGlobal('document', {
    set cookie(v: string) {
      cookies.push(v)
    },
  })
  vi.stubGlobal('location', { protocol: 'https:' })
  return { store, cookies }
}

const draft = (owner: string): QuickDraft => ({
  at: Date.now(),
  owner,
  text: '',
  source: 'manual',
  settings: { org_number: '9001012385', entity_type: 'enskild_firma' },
  fromRegister: [],
  periodBasis: 'default',
  company: null,
  openRows: [],
  touched: [],
  dupAck: false,
})

describe('the kept answers', () => {
  beforeEach(() => stubBrowser())
  afterEach(() => vi.unstubAllGlobals())

  it("are read back by their owner only, and another person's are dropped", () => {
    writeDraft('first', draft('user-a'))
    expect(readDraft('first', 'user-a')?.settings.org_number).toBe('9001012385')
    expect(readDraft('first', 'user-b')).toBeNull()
    // Gone, also for the first person: the tab passed to someone else.
    expect(readDraft('first', 'user-a')).toBeNull()
  })

  it('are too old after six hours', () => {
    writeDraft('first', { ...draft('user-a'), at: Date.now() - 7 * 60 * 60 * 1000 })
    expect(readDraft('first', 'user-a')).toBeNull()
  })
})

describe('the qs_view cookie', () => {
  afterEach(() => vi.unstubAllGlobals())

  it("says the review's shape in letters and pixels, nothing typed", () => {
    const { cookies } = stubBrowser()
    writeViewCookie('first', true, {
      orgRow: true,
      seat: true,
      salaries: false,
      formFixed: true,
      byra: false,
      stop: false,
      open: ['f_skatt', 'vat_registered'],
      heights: { org_number: 56.4, company_name: 37, f_skatt: 61, unknown_row: 40, address: 0 },
      scroll: 240.4,
    })
    expect(cookies[0]).toBe('qs_view=review.OSF.fv.o56n37f61.240; Path=/onboarding; Max-Age=21600; SameSite=Lax; Secure')
    writeViewCookie('add', false)
    expect(cookies[1]).toBe('qs_view=; Path=/companies/new; Max-Age=0; SameSite=Lax; Secure')
  })

  it('is read back by the server as the same shape', () => {
    expect(readViewCookie('review.OSF.fv.o56n37f61.240')).toEqual({
      orgRow: true,
      seat: true,
      salaries: false,
      formFixed: true,
      byra: false,
      stop: false,
      dup: false,
      open: ['f_skatt', 'vat_registered'],
      heights: { org_number: 56, company_name: 37, f_skatt: 61 },
      scroll: 240,
    })
    expect(readViewCookie('review')).toEqual({ orgRow: false, seat: false, salaries: false, formFixed: false, byra: false, stop: false, dup: false, open: [], heights: {}, scroll: 0 })
    expect(readViewCookie('review.O.f.o56')).toMatchObject({ orgRow: true, scroll: 0 })
    expect(readViewCookie('review.B..')).toMatchObject({ byra: true, open: [] })
    // The plain stop of a form that cannot be set up here: drawn as the stop on a reload.
    expect(readViewCookie('review.FX..')).toMatchObject({ formFixed: true, stop: true, open: [] })
    // The already-have-it stop: drawn as that stop on a reload, not the rows.
    expect(readViewCookie('review.D..')).toMatchObject({ dup: true, stop: false, open: [] })
  })

  it('ignores anything else', () => {
    expect(readViewCookie(undefined)).toBeNull()
    expect(readViewCookie('')).toBeNull()
    expect(readViewCookie('review.9001012385')).toBeNull()
    expect(readViewCookie('review.O.f.n9001012385')).toBeNull()
    expect(readViewCookie('review.O.f.o56.x')).toBeNull()
    expect(readViewCookie('reviewed')).toBeNull()
  })
})
