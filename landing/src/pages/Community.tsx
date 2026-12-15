import { Link, BRAND, Eyebrow, Container, AppWindow, GitHubMark } from '../ui'
import { SOURCE_REPO } from '../brand-core'

const MAIL = `mailto:${BRAND.emailHref}`

function Arrow({ out = false }: { out?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {out ? <path d="M7 17L17 7M9 7h8v8" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
    </svg>
  )
}

function Hero() {
  return (
    <Container className="pt-12 text-center md:pt-16 lg:pt-24">
      <p className="fade-up inline-flex items-center gap-2.5 rounded-full border border-line bg-white/60 px-4 py-2 text-[14px]">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#2f7a55]" />
        Öppen källkod under AGPL-3.0
      </p>
      <h1 className="fade-up fade-d1 serif mx-auto mt-8 max-w-[18ch] h-display-xxl text-balance">
        Ett öppet rum för svensk bokföring.
      </h1>
      <p className="fade-up fade-d2 mx-auto mt-6 max-w-[60ch] text-[18px] leading-[1.55] text-muted">
        För alla som bokför i Sverige, oavsett vilket program du kör i dag. Ställ frågor, dela det du har byggt och berätta vad du saknar.
      </p>
      <div className="fade-up fade-d3 mt-8 flex flex-wrap items-center justify-center gap-3">
        {/* Theirs: Discord, then GitHub. We have no Discord, so the source leads. */}
        <a href={SOURCE_REPO} className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]">
          <GitHubMark />
          GitHub
        </a>
        <Link
          href="/community/registry"
          className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
        >
          Registry
        </Link>
      </div>
    </Container>
  )
}

// What is in the open code today: real folders of the app's repository.
const TREE: [string, string][] = [
  ['skills/', 'Skills för agenter: API, kommandorad, underlag, starta bolag'],
  ['registry/', 'Poster i registret: MCP-servrar, skills och flöden'],
  ['packs/', 'Bokföringsmallar'],
  ['packages/', 'MCP-bryggor, kommandoraden och pluginet för kodagenter'],
  ['docs/', 'Arkitektur, egen drift och drift i Sverige'],
]

function Figure() {
  return (
    <section className="pt-20 md:pt-24">
      <Container>
        <figure className="fade-up">
          <div className="rounded-[18px] border border-line bg-[#fbfaf8] p-4">
            <div className="rounded-xl bg-[#ebe8e3] px-4 py-8 max-sm:px-2.5 max-sm:py-5 md:px-16 md:py-12">
              <AppWindow title="Källkoden" className="mx-auto max-w-[760px]">
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                  <p className="text-[14px] font-semibold">Hela appen, öppen</p>
                  <span className="whitespace-nowrap rounded-full bg-[#e7f1ea] px-2 py-0.5 text-[12px] text-[#2f7a55]">AGPL-3.0</span>
                </div>
                {TREE.map(([dir, what]) => (
                  <div key={dir} className="grid grid-cols-[88px_1fr] gap-3 border-b border-line px-4 py-3 text-[13px] last:border-b-0 max-[359px]:grid-cols-1 max-[359px]:gap-1 sm:grid-cols-[120px_1fr] md:grid-cols-[160px_1fr]">
                    <span className="font-mono text-[12.5px]">{dir}</span>
                    <span className="text-ink-2">{what}</span>
                  </div>
                ))}
              </AppWindow>
            </div>
          </div>
          <figcaption className="mt-3 max-w-[72ch] text-[13px] leading-[1.5] text-muted">
            Det som delas i communityn ligger i samma öppna kod som appen. En ny skill eller en ny post i registret är en vanlig fil.
          </figcaption>
        </figure>
      </Container>
    </section>
  )
}

type Row = { title: string; text: string; href: string; external?: boolean }

const ROWS: Row[] = [
  { title: 'Mejl', text: 'Frågor om bokföring, moms, fakturor eller bokslut. Skriv till oss.', href: MAIL, external: true },
  { title: 'Registry', text: 'Skills, MCP-servrar och flöden som fungerar med bokföring.ai.', href: '/community/registry' },
  { title: 'Instruktioner', text: 'Arbetsflöden, kunskap och analyser som din AI kan använda.', href: '/instruktioner' },
  { title: 'Önskemål', text: 'Saknar du något i appen? Berätta vad och varför.', href: `${MAIL}?subject=${encodeURIComponent('Önskemål')}`, external: true },
  { title: 'Lathundar', text: 'Korta guider för vanliga moment, för dig och för din AI.', href: '/lathund' },
  { title: 'Kunskapsbas', text: 'Artiklar om svensk bokföring, samlade när de publiceras.', href: '/blogg' },
  { title: 'Utvecklare', text: 'API-dokumentation, MCP-servern och webhooks.', href: '/utvecklare' },
]

function Open() {
  const cls =
    'group grid grid-cols-[minmax(0,1fr)_20px] items-center gap-x-4 gap-y-1 px-[22px] py-5 text-ink transition-colors hover:bg-[#fbfaf8] md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)_20px] md:gap-6 md:px-7 md:py-[22px]'
  const inner = (r: Row) => (
    <>
      <span className="text-[17px] font-medium leading-[1.35]">{r.title}</span>
      <span className="col-start-1 text-[15px] leading-[1.5] text-ink-2 md:col-start-2 md:row-start-1">{r.text}</span>
      <span className="col-start-2 row-span-2 row-start-1 justify-self-end text-muted transition-colors group-hover:text-ink md:col-start-3 md:row-span-1">
        <Arrow out={r.external} />
      </span>
    </>
  )
  return (
    <section className="pb-[72px] pt-36 lg:pb-24 lg:pt-44">
      <Container>
        <div className="fade-up flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <Eyebrow>Kom igång</Eyebrow>
            <h2 className="serif mt-4 h-headline">Allt ligger öppet.</h2>
          </div>
          <p className="max-w-[34ch] text-[16px] leading-[1.55] text-ink-2">Börja där det passar dig.</p>
        </div>
        <ul className="fade-up fade-d1 mt-10 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-white">
          {ROWS.map((r) => (
            <li key={r.title}>
              {r.external ? (
                <a href={r.href} className={cls}>
                  {inner(r)}
                </a>
              ) : (
                <Link href={r.href} className={cls}>
                  {inner(r)}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

function Closing() {
  return (
    <section data-section-theme="dark" className="bg-ink text-paper">
      <div className="fade-up site-container pb-28 pt-32 text-center">
        <h2 className="serif mx-auto max-w-[20ch] h-headline">Hör av dig.</h2>
        <p className="mx-auto mt-5 max-w-[46ch] text-[18px] leading-[1.55] text-[#b8b4ab]">
          Frågor om bokföring, idéer till appen eller något du har byggt. Vi läser allt.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <a
            href={MAIL}
            className="press ring-ui inline-flex h-11 items-center rounded-md bg-[rgb(250_250_250/0.94)] px-5 text-[14px] font-medium text-[#161618] transition hover:bg-white"
          >
            Skriv till {BRAND.email}
          </a>
        </div>
      </div>
    </section>
  )
}

export default function Community() {
  return (
    <main>
      <Hero />
      <Figure />
      <Open />
      <Closing />
    </main>
  )
}
