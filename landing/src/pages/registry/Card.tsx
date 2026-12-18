import { Link } from '../../ui'
import { AUTHORS, KINDS, entryHref, type Entry } from './entries'

// One entry's card, as theirs: number and kind, the name, a few lines, who built it and Öppna. The
// whole card opens the entry's page. Used on the registry and on each author's page.
export function EntryCard({ e, n, edge = '' }: { e: Entry; n: number; edge?: string }) {
  return (
    <Link href={entryHref(e)} className={`group flex flex-col border-b border-line bg-paper p-8 transition-colors hover:bg-bg-soft md:p-10 ${edge}`}>
      <span className="flex items-center justify-between gap-3">
        <span className="font-mono text-[12px] uppercase tracking-[0.16em] text-muted tabular-nums">
          {String(n).padStart(2, '0')} · {KINDS[e.kind].one}
        </span>
        <span className="flex items-center gap-1.5">
          {e.status === 'beta' && (
            <span className="inline-flex h-5 items-center rounded-full border border-line px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">Beta</span>
          )}
          {e.featured && <span className="inline-flex h-5 items-center rounded-full bg-ink px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white">Utvald</span>}
        </span>
      </span>
      <h3 className="serif mt-5 block text-[20px] leading-[1.15] tracking-[-0.005em] text-ink transition-colors group-hover:text-[#2563eb]">{e.title}</h3>
      <span className="mt-3 block flex-1 text-[14.5px] leading-[1.6] text-muted">{e.desc}</span>
      <span className="mt-6 flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          Byggt av <span className="text-ink">{AUTHORS[e.author].name}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] uppercase tracking-[0.14em] text-ink">
          Öppna
          <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4.5 11.5l7-7M6 4.5h5.5V10" />
          </svg>
        </span>
      </span>
    </Link>
  )
}

// A card's right edge is a line between it and the next card in its row; the grid draws the outer
// frame, so a row that is not full is still closed on the right, as theirs.
const edgeOf = (i: number, cols: 2 | 3) =>
  `${i % 2 === 0 ? 'sm:border-r' : 'sm:border-r-0'} ${cols === 3 ? (i % 3 === 2 ? 'lg:border-r-0' : 'lg:border-r') : ''}`

/** Cards in their bordered grid: one column on a phone, two on a tablet, three from 1024 px. */
export function EntryGrid({ items, cols = 3, className = 'mt-12' }: { items: Entry[]; cols?: 2 | 3; className?: string }) {
  return (
    <div className={`${className} grid grid-cols-1 border-x border-t border-line sm:grid-cols-2 ${cols === 3 ? 'lg:grid-cols-3' : ''}`}>
      {items.map((e, i) => (
        <EntryCard key={e.slug} e={e} n={i + 1} edge={edgeOf(i, cols)} />
      ))}
    </div>
  )
}

/** "← Registry" above a page's name. */
export function BackToRegistry() {
  return (
    <Link href="/community/registry" className="tap inline-flex items-center gap-1.5 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink">
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M10 3.5 5.5 8l4.5 4.5" />
      </svg>
      Registry
    </Link>
  )
}
