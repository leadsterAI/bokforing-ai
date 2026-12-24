/**
 * bokföring.ai, our rule for every page that shows data: the finished page
 * at once, with the last answer in it, and each new read changes it in
 * place. A page here asks for its rows after it mounts and stood behind
 * skeletons for one to three seconds on every visit. This keeps what a page
 * last showed, as markup in this browser, so the next visit shows that at
 * once while its reads are on the way (components/dashboard/KeptPage.tsx).
 *
 *   - One entry per person, company, fiscal-year choice and address (path
 *     and query): one person's, company's or year's page never stands in for
 *     another's. A person's mark (lib/theme/look-owner.ts) says nothing about
 *     who they are, and writing an entry drops every entry of another person.
 *   - localStorage, which a sign-out empties (lib/auth/clear-browser-storage.ts):
 *     nothing here outlives the session it was shown in.
 *   - An entry older than KEPT_MAX_AGE_MS is not shown. At most
 *     KEPT_MAX_ENTRIES entries and KEPT_TOTAL_CHARS in all, the oldest going
 *     first, so the other keys of the app always have room.
 *   - Personal identity numbers are masked before anything is kept.
 *   - Settings, salaries, forms and the full-screen tools are never kept.
 *   - Storage switched off or full, or an entry that does not parse: the page
 *     shows its skeleton, as before.
 */

export const KEPT_PAGE_PREFIX = 'bokforing:kept-page:v1:'
export const KEPT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000
/** One entry's markup at most; a longer page keeps fewer rows per list (KEPT_CHILD_LIMITS). */
export const KEPT_MAX_CHARS = 300_000
/** How far, in px, the page may be wider or narrower than when it was kept. */
export const KEPT_WIDTH_SLACK = 2
/** Every entry's markup together. */
export const KEPT_TOTAL_CHARS = 1_500_000
export const KEPT_MAX_ENTRIES = 20
/** How long nothing may wait where the person looks before a cover goes. */
export const KEPT_SETTLE_MS = 150
/** A cover goes after this whatever happens. */
export const KEPT_MAX_COVER_MS = 8000
/** How long after a cover goes the page's entrance animations stay skipped. */
export const KEPT_IN_PLACE_MS = 1000
/**
 * bokföring.ai: how long nothing new may come into the page after a full
 * load before its entrance motions run again (data-booting): longer than
 * any entrance takes (--duration-base 300 ms after a stagger delay of at
 * most 270 ms, globals.css).
 */
export const BOOT_QUIET_MS = 700
/** The rows per list a page is first kept with, then fewer while it is too long. */
export const KEPT_CHILD_LIMITS = [400, 150, 60, 25] as const

/**
 * Pages never kept: settings (keys, security), salaries (employees' personal
 * data), sign-up, booking and import flows, the byrå cockpit (many
 * companies), signing, the full-screen tools (chat, extensions) and every
 * form (new, edit, credit). bokföring.ai: of the full-screen tools, the
 * inbox (Dokument › Inkorg, /e/general/invoice-inbox, the inbox every
 * company has here) is kept like any list: it stood as waiting rows on
 * every visit and reload (KEPT_FULL_BLEED_PATH).
 */
export const KEPT_PATH_SKIP =
  /^\/(?:settings|salary|onboarding|chat|e(?!\/general\/invoice-inbox\/?$)|byra|clients|signering|import|bokfor)(?:\/|$)|\/(?:new|edit|credit)(?:\/|$)/

/** The full-screen page the panel keeps all the same (MainContainer covers it). */
export const KEPT_FULL_BLEED_PATH = '/e/general/invoice-inbox'

export function isKeptPath(pathname: string): boolean {
  return !KEPT_PATH_SKIP.test(pathname)
}

export interface KeptPageEntry {
  /** When it was kept (ms since the epoch). */
  t: number
  html: string
  /** How far the page panel was scrolled, for a reload. */
  top: number
  /**
   * How wide the page was (px), or 0 when not known. A page is shown kept
   * only at the width it was kept at: its lines and columns fall as they did.
   */
  w: number
}

/** As an entry is stored: its markup packed (packKeptHtml), with the class lists it points at. */
interface StoredEntry extends KeptPageEntry {
  k?: string[]
}

/**
 * In packed markup, a class attribute that points at the entry's list of
 * class lists: § and its index (§ is never in a class list, and JSON keeps it
 * as one character, where a control character would take six).
 */
const PACKED_CLASS = / class="\u00a7(\d+)"/g

/**
 * Packs a page's markup for keeping: each class list once, and every class
 * attribute pointing at it. A table's rows repeat long Tailwind class lists,
 * which are most of a page's markup. The markup is as innerHTML writes it, so
 * a class attribute is always ` class="..."` with any quote in it escaped.
 */
export function packKeptHtml(html: string): { html: string; k: string[]; size: number } {
  const index = new Map<string, number>()
  const k: string[] = []
  let size = 0
  const packed = html.replace(/ class="([^"]*)"/g, (_match, value: string) => {
    let i = index.get(value)
    if (i === undefined) {
      i = k.length
      index.set(value, i)
      k.push(value)
      size += value.length + 3
    }
    return ` class="\u00a7${i}"`
  })
  return { html: packed, k, size: size + packed.length }
}

/** The markup packKeptHtml packed, as it was. */
export function unpackKeptHtml(html: string, k: readonly string[] | undefined): string {
  if (!k || k.length === 0) return html
  return html.replace(PACKED_CLASS, (match, i: string) => {
    const value = k[Number(i)]
    return typeof value === 'string' ? ` class="${value}"` : match
  })
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

/** `address` is the path and the query, as location.pathname + location.search. */
export function keptPageKey(owner: string, companyId: string, year: string, address: string): string {
  return KEPT_PAGE_PREFIX + JSON.stringify([owner, companyId, year, address])
}

function ownerOf(key: string): string | null {
  try {
    const parts = JSON.parse(key.slice(KEPT_PAGE_PREFIX.length)) as unknown
    return Array.isArray(parts) && typeof parts[0] === 'string' ? parts[0] : null
  } catch {
    // Not a key this module wrote: it belongs to no one, and the next write drops it.
    return null
  }
}

function parseEntry(raw: string | null): StoredEntry | null {
  if (!raw) return null
  try {
    const entry = JSON.parse(raw) as Partial<StoredEntry> | null
    if (!entry || typeof entry.t !== 'number' || typeof entry.html !== 'string' || entry.html === '') return null
    const k = Array.isArray(entry.k) && entry.k.every((value) => typeof value === 'string') ? entry.k : undefined
    return {
      t: entry.t,
      html: entry.html,
      k,
      top: typeof entry.top === 'number' && entry.top > 0 ? entry.top : 0,
      w: typeof entry.w === 'number' && entry.w > 0 ? entry.w : 0,
    }
  } catch {
    // An entry that does not parse is not shown: the page shows its skeleton, as before.
    return null
  }
}

function isFresh(entry: KeptPageEntry, now: number): boolean {
  const age = now - entry.t
  return age >= -60_000 && age <= KEPT_MAX_AGE_MS
}

/** The entry kept under `key`, or null: none, too old, or not one of ours. */
export function readKeptPage(storage: StorageLike | null, key: string, now = Date.now()): KeptPageEntry | null {
  if (!storage) return null
  try {
    const entry = parseEntry(storage.getItem(key))
    if (!entry || !isFresh(entry, now)) return null
    return { t: entry.t, html: unpackKeptHtml(entry.html, entry.k), top: entry.top, w: entry.w }
  } catch {
    // Storage switched off (private mode, a blocked frame): nothing kept, the page reads as before.
    return null
  }
}

interface KeptRecord {
  key: string
  t: number
  size: number
  owner: string | null
}

function keptRecords(storage: StorageLike): KeptRecord[] {
  const records: KeptRecord[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (!key?.startsWith(KEPT_PAGE_PREFIX)) continue
    const raw = storage.getItem(key)
    const entry = parseEntry(raw)
    records.push({ key, t: entry?.t ?? 0, size: raw?.length ?? 0, owner: ownerOf(key) })
  }
  return records
}

/**
 * Keeps a page under `key`, for `owner`. Every entry of another person goes,
 * and so do stale ones; then the oldest, until the entry fits under
 * KEPT_MAX_ENTRIES and KEPT_TOTAL_CHARS (and under the browser's own limit).
 * The app's other keys are never touched. Returns whether it was kept.
 */
/** Whether a page kept `kept` px wide (0: not known) is shown on a page `now` px wide. */
export function fitsKeptWidth(kept: number, now: number): boolean {
  return kept === 0 || Math.abs(kept - now) <= KEPT_WIDTH_SLACK
}

export function writeKeptPage(
  storage: StorageLike | null,
  key: string,
  page: { html: string; top: number; width?: number },
  owner: string,
  now = Date.now(),
): boolean {
  if (!storage || page.html === '') return false
  const packed = packKeptHtml(page.html)
  if (packed.size > KEPT_MAX_CHARS) return false
  const value = JSON.stringify({
    t: now,
    html: packed.html,
    k: packed.k,
    top: Math.max(0, Math.round(page.top)),
    w: Math.max(0, Math.round(page.width ?? 0)),
  } satisfies StoredEntry)
  try {
    const kept: KeptRecord[] = []
    for (const record of keptRecords(storage)) {
      if (record.key === key) continue
      if (record.owner !== owner || record.t === 0 || now - record.t > KEPT_MAX_AGE_MS) storage.removeItem(record.key)
      else kept.push(record)
    }
    kept.sort((a, b) => a.t - b.t)
    let total = kept.reduce((sum, record) => sum + record.size, 0)
    while (kept.length > 0 && (kept.length + 1 > KEPT_MAX_ENTRIES || total + value.length > KEPT_TOTAL_CHARS)) {
      const oldest = kept.shift() as KeptRecord
      storage.removeItem(oldest.key)
      total -= oldest.size
    }
    for (;;) {
      try {
        storage.setItem(key, value)
        return true
      } catch {
        // The browser's own limit: the next oldest goes, while there is one.
        const oldest = kept.shift()
        if (!oldest) return false
        storage.removeItem(oldest.key)
      }
    }
  } catch {
    // Storage switched off: this page is not kept, and the next visit shows its skeleton as before.
    return false
  }
}

/**
 * A Swedish personal identity or co-ordination number in a text (YYMMDD or
 * YYYYMMDD, then four digits, with or without - or +). An organisation
 * number has 20 or more where the month stands, so it is not one.
 */
const PERSONAL_NUMBER = /(?<!\d)(?:19|20)?\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]|6[1-9]|[78]\d|9[01])[-+]?\d{4}(?!\d)/g

/** `text` with every personal identity number's digits masked, so none is kept. */
export function maskPersonalNumbers(text: string): string {
  return text.replace(PERSONAL_NUMBER, (match) => match.replace(/\d/g, '•'))
}

export interface KeptBootConfig {
  owner: string
  companyId: string
  /** The localStorage key the person's fiscal-year choice is kept under for this company. */
  yearKey: string
}

/**
 * The script the page panel runs while the HTML is read, before the first
 * paint: it puts the page's kept markup into the cover it follows, and on a
 * reload scrolls the panel back to where it stood. The cover is the element
 * right before the script; the page itself is the cover's previous sibling,
 * and only a page still waiting on a read (a skeleton in it) is covered.
 * Everything it reads is checked as readKeptPage does; any failure leaves
 * the page as the server drew it. Until the app runs it lifts the cover the
 * way the app does, so the page's rows show as soon as they are streamed in.
 */
export function keptPageBootScript(config: KeptBootConfig): string {
  const settings = JSON.stringify({
    p: KEPT_PAGE_PREFIX,
    o: config.owner,
    c: config.companyId,
    y: config.yearKey,
    a: KEPT_MAX_AGE_MS,
    x: KEPT_PATH_SKIP.source,
    g: KEPT_MAX_COVER_MS,
    s: KEPT_SETTLE_MS,
    i: KEPT_IN_PLACE_MS,
    q: BOOT_QUIET_MS,
    wd: KEPT_WIDTH_SLACK,
  }).replace(/</g, '\\u003c')
  return (
    '(function(n,s){try{' +
    'var w=window,L=w.localStorage,p=w.location.pathname;' +
    // bokföring.ai: a full load (a reload, an address opened) shows what the
    // server drew as it will look, on every page, kept or not: the page's
    // entrance motions (rows rising, fading in) run in no time while the
    // cover holds data-booting (globals.css), as under a kept cover. The mark
    // goes only once nothing new has come into the page for s.q ms after the
    // load (longer than any entrance runs), or s.g ms after the start: a
    // motion that ran in no time starts again from where its own clock
    // stands once its time comes back, so what came just before the mark
    // went would rise again half-way.
    'try{n.setAttribute("data-booting","");' +
    'var B=n.previousElementSibling,lm=Date.now(),b0=lm,mo=null;' +
    'if(w.MutationObserver&&B){mo=new w.MutationObserver(function(){lm=Date.now()});mo.observe(B,{childList:true,subtree:true})}' +
    'var bq=function(){var t=Date.now();if(t-lm>=s.q||t-b0>=s.g){if(mo)mo.disconnect();n.removeAttribute("data-booting")}else w.setTimeout(bq,s.q)};' +
    'w.addEventListener("load",function(){w.setTimeout(bq,s.q)})}catch(_){}' +
    'if(new RegExp(s.x).test(p))return;' +
    'var y=L.getItem(s.y)||"",a=p+w.location.search;' +
    'var e=JSON.parse(L.getItem(s.p+JSON.stringify([s.o,s.c,y,a]))||"null");' +
    'if(!e||typeof e.t!=="number"||typeof e.html!=="string"||!e.html)return;' +
    // The markup as packKeptHtml packed it: its class attributes from e.k.
    'var h=e.html,k=e.k;if(k&&k.length)h=h.replace(/ class="\\xa7(\\d+)"/g,function(w,i){var c=k[+i];return typeof c==="string"?" class=\\""+c+"\\"":w});' +
    'var d=Date.now()-e.t;if(d<-6e4||d>s.a)return;' +
    'var v=n.previousElementSibling,top=typeof e.top==="number"&&e.top>0?e.top:0;' +
    'var ew=typeof e.w==="number"?e.w:0;' +
    'if(v&&v.querySelector(".skeleton-shimmer")&&(!ew||Math.abs(ew-v.offsetWidth)<=s.wd)){' +
    'n.style.top=v.offsetTop+"px";n.style.left=v.offsetLeft+"px";n.style.width=v.offsetWidth+"px";' +
    'n.innerHTML=h;n.setAttribute("data-for",a);n.setAttribute("data-covering","");n.setAttribute("data-in-place","");' +
    // Until the app takes the cover over (data-claimed), the script lifts it
    // itself as the app would (KeptPageCover): once no skeleton where the
    // person looks has shown for s.s ms, or after s.g ms whatever happens.
    // Not while the page is still arriving: what has come may be only its top.
    'var t0=Date.now(),ok=0,D=document,lift=function(){n.removeAttribute("data-covering");n.innerHTML="";' +
    'w.setTimeout(function(){if(!n.hasAttribute("data-covering"))n.removeAttribute("data-in-place")},s.i)};' +
    '(function f(){if(n.hasAttribute("data-claimed")||!n.hasAttribute("data-covering"))return;' +
    'var b=v.getElementsByClassName("skeleton-shimmer"),h=w.innerHeight,q=D.readyState==="loading",i,r,now=Date.now();' +
    'for(i=0;i<b.length&&!q;i++){r=b[i].getBoundingClientRect();q=r.width>0&&r.height>0&&r.bottom>0&&r.top<h}' +
    'if(now-t0>s.g)return lift();if(q)ok=0;else if(!ok)ok=now;else if(now-ok>=s.s)return lift();' +
    'w.requestAnimationFrame(f)})()}' +
    'var r=w.performance&&w.performance.getEntriesByType&&w.performance.getEntriesByType("navigation")[0];' +
    'if(r&&r.type==="reload"&&top>0){var m=document.getElementById("main-content");' +
    'if(m){m.scrollTop=top;n.setAttribute("data-for",a);n.setAttribute("data-top",String(top))}}' +
    '}catch(_){}})(document.currentScript.previousElementSibling,' +
    settings +
    ')'
  )
}
