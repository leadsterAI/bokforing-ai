import { describe, expect, it } from 'vitest'
import {
  KEPT_MAX_AGE_MS,
  KEPT_MAX_CHARS,
  KEPT_MAX_ENTRIES,
  KEPT_PAGE_PREFIX,
  KEPT_IN_PLACE_MS,
  KEPT_MAX_COVER_MS,
  KEPT_SETTLE_MS,
  KEPT_TOTAL_CHARS,
  isKeptPath,
  keptPageBootScript,
  keptPageKey,
  maskPersonalNumbers,
  readKeptPage,
  writeKeptPage,
} from '../store'

/** localStorage as the browser has it: insertion order, and an optional limit on what it holds. */
function memoryStorage(initial: Record<string, string> = {}, limitChars = Infinity) {
  const map = new Map(Object.entries(initial))
  const used = () => [...map].reduce((sum, [k, v]) => sum + k.length + v.length, 0)
  return {
    map,
    get length() {
      return map.size
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const before = map.get(k)
      map.set(k, v)
      if (used() > limitChars) {
        if (before === undefined) map.delete(k)
        else map.set(k, before)
        throw new Error('QuotaExceededError')
      }
    },
    removeItem: (k: string) => {
      map.delete(k)
    },
  }
}

const NOW = Date.UTC(2026, 11, 23, 3, 0, 0)
const entry = (t: number, html = '<p>rows</p>', top = 0) => JSON.stringify({ t, html, top })

describe('keptPageKey', () => {
  it('is one key per person, company, year choice and address', () => {
    const keys = new Set([
      keptPageKey('a1', 'c1', '', '/invoices'),
      keptPageKey('a2', 'c1', '', '/invoices'),
      keptPageKey('a1', 'c2', '', '/invoices'),
      keptPageKey('a1', 'c1', 'p-2025', '/invoices'),
      keptPageKey('a1', 'c1', '', '/invoices?status=unpaid'),
    ])
    expect(keys.size).toBe(5)
    for (const key of keys) expect(key.startsWith(KEPT_PAGE_PREFIX)).toBe(true)
  })
})

describe('readKeptPage', () => {
  const key = keptPageKey('a1', 'c1', '', '/')

  it('reads what was kept, with its offset', () => {
    const storage = memoryStorage({ [key]: entry(NOW - 1000, '<p>x</p>', 340) })
    expect(readKeptPage(storage, key, NOW)).toEqual({ t: NOW - 1000, html: '<p>x</p>', top: 340 })
  })

  it('shows nothing that is missing, too old, from the future, empty or broken', () => {
    expect(readKeptPage(memoryStorage(), key, NOW)).toBeNull()
    expect(readKeptPage(memoryStorage({ [key]: entry(NOW - KEPT_MAX_AGE_MS - 1) }), key, NOW)).toBeNull()
    expect(readKeptPage(memoryStorage({ [key]: entry(NOW + 120_000) }), key, NOW)).toBeNull()
    expect(readKeptPage(memoryStorage({ [key]: entry(NOW, '') }), key, NOW)).toBeNull()
    expect(readKeptPage(memoryStorage({ [key]: '{oops' }), key, NOW)).toBeNull()
    expect(readKeptPage(null, key, NOW)).toBeNull()
  })
})

describe('writeKeptPage', () => {
  it("keeps the page, and drops every other person's pages and the stale ones", () => {
    const mine = keptPageKey('a1', 'c1', '', '/invoices')
    const theirs = keptPageKey('b2', 'c1', '', '/invoices')
    const stale = keptPageKey('a1', 'c1', '', '/customers')
    const storage = memoryStorage({
      [theirs]: entry(NOW - 1000),
      [stale]: entry(NOW - KEPT_MAX_AGE_MS - 1),
      'Accounted:fiscal-year-choice:c1': 'p-2025',
      theme: 'dark',
    })
    expect(writeKeptPage(storage, mine, { html: '<p>mine</p>', top: 12.6 }, 'a1', NOW)).toBe(true)
    expect([...storage.map.keys()].sort()).toEqual(['Accounted:fiscal-year-choice:c1', mine, 'theme'].sort())
    expect(readKeptPage(storage, mine, NOW)).toEqual({ t: NOW, html: '<p>mine</p>', top: 13 })
  })

  it('keeps at most KEPT_MAX_ENTRIES pages, the oldest going first', () => {
    const storage = memoryStorage()
    for (let i = 0; i < KEPT_MAX_ENTRIES + 5; i++) {
      writeKeptPage(storage, keptPageKey('a1', 'c1', '', `/p${i}`), { html: `<p>${i}</p>`, top: 0 }, 'a1', NOW + i)
    }
    expect(storage.length).toBe(KEPT_MAX_ENTRIES)
    expect(storage.getItem(keptPageKey('a1', 'c1', '', '/p0'))).toBeNull()
    expect(storage.getItem(keptPageKey('a1', 'c1', '', `/p${KEPT_MAX_ENTRIES + 4}`))).not.toBeNull()
  })

  it('keeps every page together under KEPT_TOTAL_CHARS', () => {
    const storage = memoryStorage()
    const big = 'x'.repeat(KEPT_MAX_CHARS - 100)
    for (let i = 0; i < 8; i++) writeKeptPage(storage, keptPageKey('a1', 'c1', '', `/p${i}`), { html: big, top: 0 }, 'a1', NOW + i)
    const total = [...storage.map.values()].reduce((sum, v) => sum + v.length, 0)
    expect(total).toBeLessThanOrEqual(KEPT_TOTAL_CHARS)
    expect(storage.getItem(keptPageKey('a1', 'c1', '', '/p7'))).not.toBeNull()
  })

  it('makes room from its own oldest pages when the browser is full, never from the app', () => {
    const app = { 'Accounted:fiscal-year-choice:c1': 'p-2025', 'accounted-palette': 'forest' }
    const storage = memoryStorage(app, 2500)
    writeKeptPage(storage, keptPageKey('a1', 'c1', '', '/a'), { html: 'a'.repeat(1200), top: 0 }, 'a1', NOW)
    expect(writeKeptPage(storage, keptPageKey('a1', 'c1', '', '/b'), { html: 'b'.repeat(1200), top: 0 }, 'a1', NOW + 1)).toBe(true)
    expect(storage.getItem(keptPageKey('a1', 'c1', '', '/a'))).toBeNull()
    for (const [key, value] of Object.entries(app)) expect(storage.getItem(key)).toBe(value)
    // Too big for the browser even alone: not kept, and nothing of the app goes.
    expect(writeKeptPage(storage, keptPageKey('a1', 'c1', '', '/c'), { html: 'c'.repeat(2900), top: 0 }, 'a1', NOW + 2)).toBe(false)
    for (const [key, value] of Object.entries(app)) expect(storage.getItem(key)).toBe(value)
  })

  it('keeps nothing empty or longer than KEPT_MAX_CHARS', () => {
    const storage = memoryStorage()
    expect(writeKeptPage(storage, keptPageKey('a1', 'c1', '', '/'), { html: '', top: 0 }, 'a1', NOW)).toBe(false)
    expect(writeKeptPage(storage, keptPageKey('a1', 'c1', '', '/'), { html: 'x'.repeat(KEPT_MAX_CHARS + 1), top: 0 }, 'a1', NOW)).toBe(false)
    expect(storage.length).toBe(0)
  })
})

describe('isKeptPath', () => {
  it('keeps the pages that show data', () => {
    for (const path of ['/', '/att-gora', '/transactions', '/bookkeeping', '/invoices', '/invoices/abc', '/reports/resultatrakning', '/customers/abc', '/chart-of-accounts']) {
      expect(isKeptPath(path)).toBe(true)
    }
  })

  it('never keeps settings, salaries, flows, the full-screen tools or a form', () => {
    for (const path of ['/settings', '/settings/security', '/salary', '/salary/employees', '/onboarding', '/chat', '/e/x/y', '/import', '/invoices/new', '/invoices/abc/edit', '/invoices/abc/credit', '/byra', '/clients']) {
      expect(isKeptPath(path)).toBe(false)
    }
  })
})

describe('maskPersonalNumbers', () => {
  it('masks identity and co-ordination numbers in every spelling', () => {
    expect(maskPersonalNumbers('Anna 850709-1234')).toBe('Anna ••••••-••••')
    expect(maskPersonalNumbers('198507091234')).toBe('••••••••••••')
    expect(maskPersonalNumbers('19850709-1234 och 850769+1234')).toBe('••••••••-•••• och ••••••+••••')
  })

  it('leaves organisation numbers, amounts, dates and references alone', () => {
    for (const text of ['556123-4567', '5561234567', '12 500,00 kr', '2026-12-01', 'OCR 1234567890', 'Verifikat A123']) {
      expect(maskPersonalNumbers(text)).toBe(text)
    }
  })
})

/**
 * Runs the boot script against a page as the server drew it, on a clock of
 * its own: returns the cover, the panel, and a step that moves the clock and
 * runs the frame the script asked for.
 */
function boot(options: {
  stored: Record<string, string>
  path?: string
  search?: string
  skeleton?: boolean
  navigation?: string
}) {
  const attributes = new Map<string, string>()
  const timers: Array<() => void> = []
  let frames: Array<() => void> = []
  let clock = 1_000_000
  const bar = { getBoundingClientRect: () => ({ width: 120, height: 12, top: 300, bottom: 312 }) }
  const bars: Array<typeof bar> = options.skeleton === false ? [] : [bar]
  const page = {
    offsetTop: 0,
    offsetLeft: 0,
    offsetWidth: 760,
    querySelector: (selector: string) => (selector === '.skeleton-shimmer' && bars.length > 0 ? bars[0] : null),
    getElementsByClassName: (name: string) => (name === 'skeleton-shimmer' ? bars : []),
  }
  const cover = {
    previousElementSibling: page,
    style: {} as Record<string, string>,
    innerHTML: '',
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    hasAttribute: (name: string) => attributes.has(name),
    removeAttribute: (name: string) => attributes.delete(name),
  }
  const main = { scrollTop: 0 }
  const window = {
    localStorage: memoryStorage(options.stored),
    location: { pathname: options.path ?? '/invoices', search: options.search ?? '' },
    performance: { getEntriesByType: () => [{ type: options.navigation ?? 'navigate' }] },
    innerHeight: 900,
    setTimeout: (fn: () => void) => timers.push(fn),
    requestAnimationFrame: (fn: () => void) => frames.push(fn),
  }
  const document = {
    currentScript: { previousElementSibling: cover },
    getElementById: (id: string) => (id === 'main-content' ? main : null),
  }
  const clockDate = { now: () => clock }
  new Function('window', 'document', 'Date', keptPageBootScript({ owner: 'a1', companyId: 'c1', yearKey: 'Accounted:fiscal-year-choice:c1' }))(
    window,
    document,
    clockDate,
  )
  const step = (ms: number) => {
    clock += ms
    const due = frames
    frames = []
    for (const frame of due) frame()
  }
  return { cover, attributes, main, timers, bars, step, framesAsked: () => frames.length }
}

describe('keptPageBootScript', () => {
  const now = 1_000_000
  const invoices = keptPageKey('a1', 'c1', '', '/invoices')

  it('covers a page that waits on its reads with what it showed last, before the first paint', () => {
    const { cover, attributes, main } = boot({ stored: { [invoices]: entry(now - 5000, '<table>rows</table>', 400) } })
    expect(cover.innerHTML).toBe('<table>rows</table>')
    expect(attributes.has('data-covering')).toBe(true)
    expect(attributes.has('data-in-place')).toBe(true)
    expect(cover.style).toEqual({ top: '0px', left: '0px', width: '760px' })
    // Not a reload: the panel starts at the top, as it always did.
    expect(main.scrollTop).toBe(0)
    expect(attributes.has('data-top')).toBe(false)
  })

  it('scrolls a reload back to where the panel stood', () => {
    const { main, attributes } = boot({ stored: { [invoices]: entry(now, '<p>x</p>', 400) }, navigation: 'reload' })
    expect(main.scrollTop).toBe(400)
    expect(attributes.get('data-top')).toBe('400')
  })

  it('reads the key the app writes: the year chosen and the query', () => {
    const year = keptPageKey('a1', 'c1', 'p-2025', '/invoices?status=unpaid')
    const { cover } = boot({
      stored: { 'Accounted:fiscal-year-choice:c1': 'p-2025', [year]: entry(now, '<p>2025</p>') },
      search: '?status=unpaid',
    })
    expect(cover.innerHTML).toBe('<p>2025</p>')
  })

  it('leaves the page as the server drew it when nothing waits, nothing fits or it is never kept', () => {
    expect(boot({ stored: { [invoices]: entry(now) }, skeleton: false }).attributes.has('data-covering')).toBe(false)
    expect(boot({ stored: { [keptPageKey('b2', 'c1', '', '/invoices')]: entry(now) } }).cover.innerHTML).toBe('')
    expect(boot({ stored: { [invoices]: entry(now - KEPT_MAX_AGE_MS - 1) } }).cover.innerHTML).toBe('')
    expect(boot({ stored: { [invoices]: '{oops' } }).cover.innerHTML).toBe('')
    const settings = keptPageKey('a1', 'c1', '', '/settings')
    expect(boot({ stored: { [settings]: entry(now) }, path: '/settings' }).cover.innerHTML).toBe('')
  })

  it('lifts the cover once the rows have streamed in, before the app runs', () => {
    const run = boot({ stored: { [invoices]: entry(now, '<p>x</p>') } })
    run.step(16)
    expect(run.attributes.has('data-covering')).toBe(true)
    run.bars.length = 0
    run.step(16)
    run.step(KEPT_SETTLE_MS - 20)
    expect(run.attributes.has('data-covering')).toBe(true)
    run.step(20)
    expect(run.attributes.has('data-covering')).toBe(false)
    expect(run.cover.innerHTML).toBe('')
    // The entrance animations stay skipped for a moment more.
    expect(run.attributes.has('data-in-place')).toBe(true)
    run.timers.forEach((fn) => fn())
    expect(run.attributes.has('data-in-place')).toBe(false)
    expect(KEPT_IN_PLACE_MS).toBeGreaterThan(0)
  })

  it('lifts a cover over a page that never settles after KEPT_MAX_COVER_MS', () => {
    const run = boot({ stored: { [invoices]: entry(now, '<p>x</p>') } })
    run.step(KEPT_MAX_COVER_MS / 2)
    expect(run.attributes.has('data-covering')).toBe(true)
    run.step(KEPT_MAX_COVER_MS / 2 + 1)
    expect(run.attributes.has('data-covering')).toBe(false)
  })

  it('leaves a cover the app took over to the app', () => {
    const run = boot({ stored: { [invoices]: entry(now, '<p>x</p>') } })
    run.attributes.set('data-claimed', '')
    run.bars.length = 0
    run.step(KEPT_MAX_COVER_MS + 1)
    expect(run.cover.innerHTML).toBe('<p>x</p>')
    expect(run.framesAsked()).toBe(0)
  })

  it('cannot close its own script element, whatever the ids hold', () => {
    const script = keptPageBootScript({ owner: '</script><b>', companyId: 'c1', yearKey: 'k' })
    expect(script).not.toMatch(/<\//)
  })
})
