import { useEffect, useMemo, useState } from 'react'
import { Link, Container, BRAND, appLink, Pil } from '../ui'
import { ITEMS, KINDS, hueOf, type Item, type Kind } from './instruktioner/catalog'
import { KindSymbol, Strata } from './instruktioner/symbols'
import { useKept } from '../keepState'
import '../styles/instruktioner.css'

// /instruktioner, laid out as theirs: one tab per kind (the tab lives in the address, #kunskap),
// a search, the first item as a large card, then all items as cards. Workflows and analyses open
// in the app; each knowledge skill has its own page here.

const tabFromHash = (): Kind => KINDS.find((k) => k.hash === window.location.hash.slice(1))?.kind ?? KINDS[0].kind

function ItemLink({ item, className, label, children }: { item: Item; className: string; label?: string; children?: React.ReactNode }) {
  if (item.app)
    return (
      <a href={appLink(item.app)} className={className} aria-label={label}>
        {children}
      </a>
    )
  return (
    <Link href={`/instruktioner/${item.slug}`} className={className} aria-label={label}>
      {children}
    </Link>
  )
}

const openLabel = (item: Item) => (item.app ? `Öppna i ${BRAND.name}` : 'Läs instruktionen')

function ItemCard({ item }: { item: Item }) {
  return (
    <ItemLink item={item} className="ins-card">
      <span className="ins-panel">
        <span className="ins-text">
          <span className="ins-title">{item.title}</span>
          <span className="ins-desc">{item.description}</span>
        </span>
        <span className="ins-tile">
          <KindSymbol kind={item.kind} hue={hueOf(item)} size={66} />
        </span>
      </span>
      <span className="ins-foot">
        <span className="ins-open" aria-hidden>
          {openLabel(item)}
        </span>
      </span>
    </ItemLink>
  )
}

function Featured({ item }: { item: Item }) {
  const hue = hueOf(item)
  return (
    <section className="ins-feat" style={{ background: `hsl(${hue} 32% 90%)` }}>
      <Strata seed={item.slug.length * 131 + hue} hue={hue} />
      <ItemLink item={item} className="ins-feat-link" label={item.title} />
      <div className="ins-feat-text">
        <h2>{item.title}</h2>
        <p>{item.description}</p>
        <div className="ins-feat-actions">
          <ItemLink item={item} className="ins-dark-btn">
            {openLabel(item)}
          </ItemLink>
        </div>
      </div>
      <span className="ins-feat-art">
        <KindSymbol kind={item.kind} hue={hue} size={120} open />
      </span>
    </section>
  )
}

export default function Instruktioner() {
  const [kind, setKind] = useState<Kind>(tabFromHash)
  const [query, setQuery] = useKept('sök', '')
  useEffect(() => {
    const onHash = () => setKind(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const meta = KINDS.find((k) => k.kind === kind)!
  const q = query.trim().toLocaleLowerCase('sv')
  const ofKind = useMemo(() => ITEMS.filter((i) => i.kind === kind), [kind])
  const shown = q ? ofKind.filter((i) => `${i.title} ${i.description}`.toLocaleLowerCase('sv').includes(q)) : ofKind
  const pick = (k: (typeof KINDS)[number]) => {
    setKind(k.kind)
    setQuery('')
    window.history.replaceState(window.history.state, '', `#${k.hash}`)
  }
  return (
    <main>
      <section className="pb-16 pt-10 md:pb-24 md:pt-14">
        <Container>
          <h1 className="h-display-lg pb-8 text-ink md:pb-10">Instruktioner</h1>
          <div className="ins">
            <div className="ins-bar">
              <div className="ins-tabs" role="tablist" aria-label="Typ">
                {KINDS.map((k) => (
                  <button key={k.kind} type="button" role="tab" aria-selected={k.kind === kind} className="ins-tab" onClick={() => pick(k)}>
                    {k.label}
                  </button>
                ))}
              </div>
              <div className="ins-tools">
                <label className="ins-search">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={meta.search} aria-label={meta.search} />
                </label>
                <a href="#dela" className="ins-share">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Dela en egen
                </a>
              </div>
            </div>

            {!q && ofKind[0] && <Featured item={ofKind[0]} />}

            <section className="ins-section" aria-label={q ? 'Sökresultat' : meta.all}>
              <div className="ins-head">
                <h2>{q ? `Sökresultat (${shown.length})` : meta.all}</h2>
                {q && (
                  <button type="button" className="ins-back" onClick={() => setQuery('')}>
                    ← Tillbaka till översikten
                  </button>
                )}
              </div>
              {shown.length === 0 ? (
                <div className="ins-empty">
                  <span>{q ? 'Inget matchar.' : meta.empty}</span>
                  {!q && <a href="#dela">Dela en egen <Pil /></a>}
                </div>
              ) : (
                <ul className="ins-grid">
                  {shown.map((item) => (
                    <li key={item.slug}>
                      <ItemCard item={item} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </Container>
      </section>

      <section data-section-theme="dark" id="dela" className="scroll-mt-24 bg-ink text-paper">
        <Container className="grid grid-cols-1 items-center gap-12 py-20 md:py-28 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="h-display-xl max-w-[20ch] text-balance">Har du en egen instruktion?</h2>
            <p className="mt-6 max-w-[54ch] text-[16.5px] leading-[1.55] text-panel-muted">
              Dela den med andra som bokför med AI. Vi läser igenom den innan den publiceras, och du står som upphovsperson. Allt här är öppen källkod.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:col-span-5">
            <a
              href={appLink('/skills?vy=egna')}
              className="press ring-ui inline-flex h-11 items-center justify-center rounded-md bg-[rgb(250_250_250/0.94)] px-5 text-[14px] font-medium text-[#161618] transition hover:bg-white"
            >
              Dela från {BRAND.name}
            </a>
            <a
              href={`mailto:${BRAND.emailHref}?subject=${encodeURIComponent('En instruktion att dela')}`}
              className="press ring-ui inline-flex h-11 items-center justify-center rounded-md px-5 text-[14px] font-medium text-paper shadow-[inset_0_0_0_1px_rgb(246_245_243/0.18)] transition hover:shadow-[inset_0_0_0_1px_rgb(246_245_243/0.35)]"
            >
              Skicka den till oss
            </a>
          </div>
        </Container>
      </section>
    </main>
  )
}
