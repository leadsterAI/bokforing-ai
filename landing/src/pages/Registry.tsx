import { Link, BRAND, Container } from '../ui'
import { Chevron } from './contact'
import { ENTRIES, KINDS, ORDER, type Kind } from './registry/entries'
import { EntryGrid } from './registry/Card'

// /community/registry, as theirs: a chip per kind, the featured entry, then every entry by kind as a
// card that opens its own page (/community/registry/<slug>), and a dark band to send in your own.

const BUTTON = 'inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-md px-[18px] text-[14px] font-medium tracking-[-0.003em] transition'

export default function Registry() {
  const featured = ENTRIES.filter((e) => e.featured)
  const of = (k: Kind) => ENTRIES.filter((e) => e.kind === k)
  return (
    <main>
      <section className="pb-12 pt-20 md:pb-16 md:pt-24 lg:pt-32">
        <Container>
          <h1 className="serif max-w-[18ch] h-display-xxl text-balance">Gjort med {BRAND.name}.</h1>
          <p className="mt-7 max-w-[62ch] text-[18px] leading-[1.55] text-muted">Skills, MCP-servrar och workflows från teamet, communityn och andra byggare.</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <a href={`mailto:${BRAND.emailHref}?subject=${encodeURIComponent('Ny post i registret')}`} className={`${BUTTON} bg-[rgb(28_24_18/0.88)] text-[#fcfcfc] hover:bg-[rgb(28_24_18/0.8)]`}>
              Lägg till din egen
              <Chevron />
            </a>
            <Link
              href="/utvecklare"
              className={`${BUTTON} bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]`}
            >
              API-dokumentation
            </Link>
          </div>
          {/* As theirs: one chip per kind with its count, each a jump to its section. */}
          <div className="mt-12 flex flex-wrap gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
            {ORDER.map((k) => (
              <a key={k} href={`#${k}`} className="tap press inline-flex h-8 items-center gap-2 rounded-full border border-line px-3 transition-colors hover:border-ink">
                <span className="text-ink">{KINDS[k].one}</span>
                <span className="tabular-nums">{of(k).length}</span>
              </a>
            ))}
          </div>
        </Container>
      </section>

      <section className="border-t border-line bg-bg-soft">
        <Container className="py-16 lg:py-20">
          <h2 className="h-display-lg mt-4 max-w-[22ch] text-balance text-ink">Börja här.</h2>
          <EntryGrid items={featured} cols={2} />
        </Container>
      </section>

      {ORDER.map((k) => (
        <section key={k} id={k} className="scroll-mt-20 border-t border-line">
          <Container className="py-16 lg:py-20">
            <h2 className="h-display-lg mt-4 max-w-[22ch] text-balance text-ink">{KINDS[k].title}</h2>
            <p className="mt-5 max-w-[58ch] text-[16px] leading-[1.55] text-muted">{KINDS[k].lead}</p>
            <EntryGrid items={of(k)} />
          </Container>
        </section>
      ))}

      <section data-section-theme="dark" className="bg-ink text-paper">
        <div className="site-container grid items-center gap-12 py-28 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="serif max-w-[20ch] h-display-xl">Skicka in det du redan har byggt.</h2>
            <p className="mt-5 max-w-[54ch] text-[16.5px] leading-[1.55] text-[#b8b4ab]">
              En post i registret är en vanlig fil i koden. Skicka oss länken och en kort beskrivning, så granskar vi den. Det kostar inget att stå med.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:col-span-5">
            <a
              href={`mailto:${BRAND.emailHref}?subject=${encodeURIComponent('Ny post i registret')}`}
              className="press ring-ui inline-flex h-11 items-center justify-center rounded-md bg-[rgb(250_250_250/0.94)] px-5 text-[14px] font-medium text-[#161618] transition hover:bg-white"
            >
              Skicka in
            </a>
            <p className="font-mono text-[11px] text-[#b8b4ab]">{BRAND.email}</p>
          </div>
        </div>
      </section>
    </main>
  )
}
