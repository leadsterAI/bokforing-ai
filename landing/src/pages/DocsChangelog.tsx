// /docs/api/changelog, as theirs: what has changed in the REST API and the MCP server, newest first.
// The entries are the app's own changelog (src/lib/docs/content/changelog.ts) in Swedish, shorter,
// with the same facts (pages/changelog/part1-3.ts). Grouped by month; the first release last.
import type { ReactNode } from 'react'
import { DocsLayout, H1, Lead, H2, P, C, B, A, UL, useHashTarget, API_VERSION } from './DocsApi'
import type { Change } from './changelog/types'
import { PART_1 } from './changelog/part1'
import { PART_2 } from './changelog/part2'
import { PART_3 } from './changelog/part3'

const ALL: Change[] = [...PART_1, ...PART_2, ...PART_3]
const FIRST = 'Första versionen'

const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']
const monthName = (m: string) => {
  const [y, mm] = m.split('-')
  const name = MONTHS[Number(mm) - 1] ?? mm
  return `${name[0].toUpperCase()}${name.slice(1)} ${y}`
}

/** Months newest first, each with its entries in the changelog's own order; the first release last. */
const GROUPS: { id: string; title: string; items: Change[] }[] = (() => {
  const first = ALL.filter((e) => e.area === FIRST)
  const rest = ALL.filter((e) => e.area !== FIRST)
  const months = [...new Set(rest.map((e) => e.month))].sort().reverse()
  return [
    ...months.map((m) => ({ id: `m-${m}`, title: monthName(m), items: rest.filter((e) => e.month === m) })),
    ...(first.length ? [{ id: 'forsta-versionen', title: `${FIRST}, ${API_VERSION}`, items: first }] : []),
  ]
})()

const KIND: Record<Change['kind'], { label: string; cls: string }> = {
  // The site's blue, amber and green, a shade darker so the small text reads at 4.5:1 on its tint.
  ny: { label: 'Nytt', cls: 'bg-[#2563eb]/[0.08] text-[#1d4ed8]' },
  andrad: { label: 'Ändrat beteende', cls: 'bg-[#b45309]/[0.09] text-[#9a4a08]' },
  rattad: { label: 'Rättat', cls: 'bg-[#1f8a4c]/[0.09] text-[#166c3a]' },
}

/** A point's text: `code` and **bold**, nothing else. */
function md(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /`([^`]+)`|\*\*([^*]+)\*\*/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(m[1] !== undefined ? <C key={m.index}>{m[1]}</C> : <B key={m.index}>{md(m[2])}</B>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function Entry({ e }: { e: Change }) {
  const k = KIND[e.kind]
  return (
    <section className="mt-10">
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className={`inline-flex h-[22px] items-center rounded-full px-2 text-[11.5px] font-medium ${k.cls}`}>{k.label}</span>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted">{e.area}</span>
      </p>
      <h3 id={e.id} className="group serif mt-2.5 scroll-mt-24 text-[18.4px] font-semibold leading-[1.25] tracking-[-0.005em] text-ink xl:text-[19.2px]">
        <a href={`#${e.id}`} className="tap">
          {e.title}
          <span className="ml-2 text-[14px] font-normal text-muted opacity-0 transition group-hover:opacity-100">#</span>
        </a>
      </h3>
      <UL>
        {e.points.map((p, i) => (
          <li key={i}>{md(p)}</li>
        ))}
      </UL>
    </section>
  )
}

export default function DocsChangelog() {
  useHashTarget()
  return (
    <DocsLayout>
      <H1>Ändringslogg</H1>
      <Lead>
        Det som har ändrats i REST-API:t och MCP-servern, nyast först. Versionerna har datum som namn (ÅÅÅÅ-MM-DD), som hos Stripe. Den aktuella versionen
        är <C>{API_VERSION}</C>.
      </Lead>
      <P>
        Tillägg kommer utan ny version och bryter inget. Där ett anrop börjar svara annorlunda står det som <B>Ändrat beteende</B>, med vad ni behöver göra. Hur
        versionerna hålls stilla står under <A href="/docs/api/versionering">Versioner, idempotens och dry-run</A>.
      </P>
      <nav aria-label="Månader" className="mt-6 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className="tap press inline-flex h-8 items-center rounded-full border border-line bg-white px-3 text-[13px] text-ink/80 transition hover:border-ink/25 hover:text-ink"
          >
            {g.title}
            <span className="ml-1.5 font-mono text-[11px] text-muted">{g.items.length}</span>
          </a>
        ))}
      </nav>
      {GROUPS.map((g) => (
        <div key={g.id}>
          <H2 id={g.id}>{g.title}</H2>
          {g.id === 'forsta-versionen' && (
            <P>
              Den första stabila versionen av API:t, byggd i sex steg: nycklar och upptäckt, fakturor, transaktioner, bokföringsmotorn med leverantörer och
              kontroller, lön med rapporter och import, och sist webhooks.
            </P>
          )}
          {g.items.map((e) => (
            <Entry key={e.id} e={e} />
          ))}
        </div>
      ))}
    </DocsLayout>
  )
}
