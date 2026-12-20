import { useEffect, useState } from 'react'
import { useRoute } from 'wouter'
import { Link, appLink, copyText } from '../ui'
import { withApiHost } from '../brand'
import { Chevron } from './contact'
import { AUTHORS, KINDS, authorHref, entryBySlug, entryHref, fmtDate, moreLike, type Entry } from './registry/entries'
import type { EntryBody } from './registry/types'
import { BackToRegistry } from './registry/Card'
import { Markdown, inline } from './instruktioner/Markdown'
import '../styles/registry.css'
import { keepsPlace } from '../keepPlace'

// /community/registry/<slug>: one entry, laid out as theirs. The head (kind, name, lead, badges, who
// built it, the install box and where to read more), then its text: a TL;DR, the sections, the OAuth
// scopes and tools it uses, questions and answers, a next step, and three more entries. Each entry's
// text is its own small file, fetched when the page opens and kept for the visit.

const BODIES = import.meta.glob<EntryBody>('./registry/bodies/*.ts', { import: 'default' })
const loaded = new Map<string, EntryBody>()
function bodyOf(slug: string): Promise<EntryBody | undefined> {
  const hit = loaded.get(slug)
  if (hit) return Promise.resolve(hit)
  const load = BODIES[`./registry/bodies/${slug}.ts`]
  if (!load) return Promise.resolve(undefined)
  return load().then((b) => {
    loaded.set(slug, b)
    return b
  })
}

const BOX_BUTTON = 'inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-md px-[18px] text-[14px] font-medium tracking-[-0.003em] transition'
const pill = 'inline-flex h-6 items-center gap-2 rounded-full px-2.5'
const external = (href: string) => /^https?:/.test(href)

function NotFound() {
  return (
    <main className="site-container pb-32 pt-24">
      <h1 className="h-display-xl text-ink">Posten finns inte.</h1>
      <p className="mt-6 text-[18px] text-muted">
        <Link href="/community/registry" className="text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent">
          Till registret
        </Link>
      </p>
    </main>
  )
}

/** A bordered box that opens a page (Källa, Mer), as theirs: the word on the left, an arrow on the right. */
function BoxLink({ href, label }: { href: string; label: string }) {
  const cls = 'flex items-center justify-between border border-line p-5 transition-colors hover:border-ink'
  const inner = (
    <>
      <span className="font-mono text-[12px] uppercase tracking-[0.14em] text-ink">{label}</span>
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-muted" aria-hidden>
        <path d="M5 11 11 5M6 5h5v5" />
      </svg>
    </>
  )
  return external(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  )
}

function InstallBox({ code }: { code: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="border border-line bg-bg-soft p-5 md:col-span-2">
      <span className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium tracking-[-0.005em] text-muted">Installera</span>
        <button
          type="button"
          onClick={() =>
            copyText(code).then((ok) => {
              if (!ok) return
              setDone(true)
              window.setTimeout(() => setDone(false), 1600)
            })
          }
          className="tap font-mono text-[11px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink"
          aria-live="polite"
        >
          {done ? 'Kopierad' : 'Kopiera'}
        </button>
      </span>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-[13.5px] leading-[1.5] text-ink [overflow-wrap:anywhere]">{code}</pre>
    </div>
  )
}

function Head({ e }: { e: Entry }) {
  const a = AUTHORS[e.author]
  return (
    <section className="pb-10 pt-16 lg:pb-14 lg:pt-24">
      <div className="site-container">
        <BackToRegistry />
        <p className="mt-6 text-[13px] font-medium tracking-[-0.005em] text-muted">{KINDS[e.kind].one}</p>
        <h1 className="h-display-xl mt-4 max-w-[24ch] text-balance hyphens-auto text-ink">{e.title}</h1>
        <p className="mt-6 max-w-[60ch] text-[19px] leading-[1.55] text-muted">{e.desc}</p>
        <div className="mt-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">
            <span className={`${pill} border border-line text-ink`}>
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
              {KINDS[e.kind].one}
            </span>
            {e.status === 'live' ? (
              <span className={`${pill} bg-ink text-white`}>
                <span className="reg-live-dot h-1.5 w-1.5 rounded-full bg-[#5b8def]" aria-hidden />
                Live
              </span>
            ) : (
              <span className={`${pill} border border-line text-ink`}>
                <span className="h-1.5 w-1.5 rounded-full bg-muted-2" aria-hidden />
                Beta
              </span>
            )}
            {e.writes && (
              <span className={`${pill} border border-line text-ink`}>
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
                Skriver till huvudboken
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">
            <span className="inline-flex items-center gap-2">
              <span>Byggt av</span>
              <Link href={authorHref(a.id)} className="tap text-ink transition-colors hover:text-accent">
                {a.name}
              </Link>
              <span>· {a.role}</span>
            </span>
            <span>
              Senast uppdaterad: <span className="text-ink">{fmtDate(e.updated)}</span>
            </span>
            {e.version && (
              <span>
                v<span className="tabular-nums text-ink">{e.version}</span>
              </span>
            )}
          </div>
        </div>
        {(e.install || e.source || e.more) && (
          <div className="mt-10 grid max-w-[64ch] grid-cols-1 gap-4 md:grid-cols-2">
            {e.install && <InstallBox code={e.install} />}
            {e.source && <BoxLink href={e.source} label="Källa" />}
            {e.more && <BoxLink href={e.more} label="Mer" />}
          </div>
        )}
      </div>
    </section>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="reg-chips mt-4 flex flex-wrap gap-2 font-mono text-[12.5px]">
      {items.map((t) => (
        <li key={t} className="inline-flex min-h-7 items-center self-start break-all border border-line px-2.5 text-ink">
          {t}
        </li>
      ))}
    </ul>
  )
}

function Body({ e, b }: { e: Entry; b: EntryBody }) {
  return (
    <>
      <p className="tldr">
        <span className="tldr-label">TL;DR</span>
        {inline(withApiHost(b.tldr))}
      </p>
      <Markdown source={withApiHost(b.md)} anchors />
      {(b.scopes?.length || b.tools?.length) && (
        <section className="border-t border-line pt-10">
          {b.scopes?.length ? (
            <>
              <h2>OAuth-scopes</h2>
              <Chips items={b.scopes} />
            </>
          ) : null}
          {b.tools?.length ? (
            <>
              {b.scopes?.length ? <h3 className="!mt-10 !text-[20px] !leading-[1.2]">Verktyg i bokföring.ai</h3> : <h2>Verktyg i bokföring.ai</h2>}
              <Chips items={b.tools} />
            </>
          ) : null}
        </section>
      )}
      {b.faq.length > 0 && (
        <section className="border-t border-line pt-10">
          <h2 id="faq">Vanliga frågor</h2>
          <dl className="mt-6">
            {b.faq.map(({ q, a }) => (
              <div key={q} className="border-b border-line py-5">
                <dt className="text-[20px] font-medium leading-[1.15] tracking-[-0.005em] text-ink">{inline(q)}</dt>
                <dd className="mt-3 text-[16px] leading-[1.65] text-muted">{inline(withApiHost(a))}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <div className="border border-line bg-bg-soft p-8">
        <span className="block text-[13px] font-medium leading-[1.7] tracking-[-0.005em] text-muted">Nästa steg</span>
        <p className="max-w-[28ch] text-[20px] font-medium leading-[1.15] tracking-[-0.005em] text-ink">Vill du prova själv?</p>
        <p className="max-w-[48ch] text-[15.5px] leading-[1.55] text-muted">
          {e.kind === 'mcp' || e.author === 'bokforing'
            ? 'Open kostar ingenting. Koden är öppen och du binder dig inte. Läs in din SIE4-fil och koppla din AI samma dag.'
            : 'Open kostar ingenting. Koden är öppen och du binder dig inte. Där läser agenten samma kunskap som här.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={appLink('/register')} className={`${BOX_BUTTON} bg-[rgb(28_24_18/0.88)] text-[#fcfcfc] hover:bg-[rgb(28_24_18/0.8)]`}>
            Kom igång
            <Chevron />
          </a>
          <Link
            href="/priser"
            className={`${BOX_BUTTON} bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]`}
          >
            Se priser
          </Link>
        </div>
      </div>
    </>
  )
}

export default function RegistryItem() {
  const [, params] = useRoute('/community/registry/:slug')
  const e = params ? entryBySlug(params.slug) : undefined
  const [body, setBody] = useState<EntryBody | null>(() => (e && loaded.get(e.slug)) ?? null)
  useEffect(() => {
    if (!e) return
    let live = true
    setBody(loaded.get(e.slug) ?? null)
    bodyOf(e.slug).then((b) => {
      if (!live || !b) return
      setBody(b)
      // A #part in the address: scroll to it once the text that holds it is on the page.
      const id = decodeURIComponent(window.location.hash.slice(1))
      if (id && !keepsPlace()) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    })
    return () => {
      live = false
    }
  }, [e])
  if (!e) return <NotFound />
  return (
    <main>
      <article>
        <Head e={e} />
        <section className="border-t border-line pb-20 pt-14 lg:pb-28">
          <div className="site-container">
            {/* While the text is on its way the section keeps a page's height, so the footer never jumps. */}
            <div className="reg-prose">{body ? <Body e={e} b={body} /> : <div className="min-h-[120vh]" aria-busy="true" />}</div>
          </div>
        </section>
        <section className="border-t border-line pb-24 pt-10">
          <div className="site-container">
            <aside className="mt-20 border-t border-line pt-10">
              <h2 className="serif text-[13px] leading-[1.05] tracking-[-0.005em] text-muted">Mer i registry</h2>
              <ul className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                {moreLike(e).map((x) => (
                  <li key={x.slug} className="border border-line p-6 transition-colors hover:border-ink">
                    <Link href={entryHref(x)} className="block">
                      <span className="text-[13px] font-medium tracking-[-0.005em] text-muted">{KINDS[x.kind].one}</span>
                      <h3 className="serif mt-3 text-[20px] leading-[1.15] tracking-[-0.005em] text-ink">{x.title}</h3>
                      <p className="mt-3 text-[14.5px] leading-[1.55] text-muted">{x.desc}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
            <p className="mt-12 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Senast uppdaterad: {fmtDate(e.updated)}</p>
          </div>
        </section>
      </article>
    </main>
  )
}
