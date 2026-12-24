/**
 * The menu's own rows kept for the server's first picture (nav-kept.ts): Hem's
 * count, Inkorg's count and its groups stand where they stood on a reload or
 * in a new tab, instead of appearing once the page's scripts run. Only the
 * active company's are drawn, and nothing the cookie could hold beyond counts
 * and group names reaches the menu.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { NAV_KEPT_COOKIE, keepNavValues, parseNavKept } from '../nav-kept'

const A = '0f6b8a0e-3f1e-4c55-9d43-0b3f1c1f2a11'
const B = '7d2c9b14-8e0a-4f36-a1b2-5c6d7e8f9a00'
const raw = (value: unknown) => encodeURIComponent(JSON.stringify(value))
const cookieValue = () => document.cookie.split('; ').find((part) => part.startsWith(`${NAV_KEPT_COOKIE}=`))?.slice(NAV_KEPT_COOKIE.length + 1)

describe('parseNavKept', () => {
  it('reads the counts and the groups for the company they were kept for', () => {
    const kept = parseNavKept(raw({ c: A, n: 7, i: 5, p: [['svara', 1], ['betala', 1], ['bokfor', 1], ['hitta', 2]], s: 'svara' }), A)
    expect(kept).toEqual({
      need: 7,
      inbox: 5,
      places: { places: [{ place: 'svara', count: 1 }, { place: 'betala', count: 1 }, { place: 'bokfor', count: 1 }, { place: 'hitta', count: 2 }], shown: 'svara' },
    })
  })

  it('never draws another company\'s rows', () => {
    expect(parseNavKept(raw({ c: A, n: 7 }), B)).toBeNull()
    expect(parseNavKept(raw({ c: A, n: 7 }), null)).toBeNull()
  })

  it('leaves out what is no count or group name, and a cookie that is not its own', () => {
    expect(parseNavKept(raw({ c: A, n: -1, i: 2.5, p: [['<b>', 1]] }), A)).toBeNull()
    expect(parseNavKept(raw({ c: A, n: 3, p: [['svara', 'x']], s: 'x y' }), A)).toEqual({ need: 3, inbox: null, places: null })
    expect(parseNavKept(raw({ c: A, i: 1, p: [], s: 'Svara' }), A)).toEqual({ need: null, inbox: 1, places: { places: [], shown: null } })
    expect(parseNavKept('%E0%A4%A', A)).toBeNull()
    expect(parseNavKept('{"c":', A)).toBeNull()
    expect(parseNavKept(undefined, A)).toBeNull()
  })
})

describe('keepNavValues', () => {
  // A browser's cookie jar, as far as the module uses one: name=value pairs, Max-Age=0 removes.
  const jar = new Map<string, string>()
  const fake = {
    get cookie() {
      return [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    },
    set cookie(line: string) {
      const [pair, ...attributes] = line.split('; ')
      const at = pair.indexOf('=')
      if (attributes.some((a) => a === 'Max-Age=0')) jar.delete(pair.slice(0, at))
      else jar.set(pair.slice(0, at), pair.slice(at + 1))
    },
  }
  beforeAll(() => {
    Object.assign(globalThis, { document: fake, window: { location: { protocol: 'https:' } } })
  })
  afterAll(() => {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'window')
  })
  beforeEach(() => {
    jar.clear()
  })

  it('keeps each value as it is published, for one company at a time', () => {
    keepNavValues(A, { need: 7 })
    keepNavValues(A, { inbox: 5 })
    keepNavValues(A, { places: { places: [{ place: 'hitta', count: 2 }], shown: null } })
    expect(parseNavKept(cookieValue(), A)).toEqual({ need: 7, inbox: 5, places: { places: [{ place: 'hitta', count: 2 }], shown: null } })
    keepNavValues(B, { need: 1 })
    expect(parseNavKept(cookieValue(), A)).toBeNull()
    expect(parseNavKept(cookieValue(), B)).toEqual({ need: 1, inbox: null, places: null })
  })
})

describe('the wiring', () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8')

  it('publishes into the cookie and draws from it on the first render', () => {
    const counts = read('src/components/dashboard/need-count.ts')
    const places = read('src/components/dashboard/inbox-places.ts')
    const nav = read('src/components/dashboard/DashboardNav.tsx')
    const layout = read('src/app/(dashboard)/layout.tsx')
    expect(counts).toContain('keepNavValues(companyId, { [keptAs]: value })')
    expect(counts).toContain('() => (companyId ? served : null),')
    expect(places).toContain('keepNavValues(companyId, { places: value })')
    expect(places).toContain('() => (companyId ? served : null),')
    expect(nav).toContain('useInboxPlaces(company?.id, navKept?.places ?? null)')
    expect(nav).toContain('useNeedCount(company?.id, navKept?.need ?? null)')
    expect(layout).toContain('parseNavKept((await cookies()).get(NAV_KEPT_COOKIE)?.value, companyId)')
    expect(layout).toContain('navKept={navKept}')
  })
})
