import { useState } from 'react'
import { Link, Container, GhostButton, WindowBar, DarkCta, SectionHead, BRAND, appLink, FinalCta, Painting, GitHubMark, Pil } from '../ui'
import { SOURCE_REPO } from '../brand-core'

/* ------------------------------------------------------------------ */
/* Local helpers                                                        */
/* ------------------------------------------------------------------ */

/** A section head with no eyebrow, as theirs on this page: the sentence beside the title from 900 px. */
function Head({ title, text }: { title: string; text: string }) {
  return <SectionHead title={title} side={text} />
}

function Tick() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-[3px] shrink-0">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Hero                                                                 */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <Container className="pb-8 pt-16 text-center md:pb-12 md:pt-24">
      <h1 className="serif mx-auto max-w-[18ch] h-display-xxl text-balance">
        Att driva bolag ska inte stanna vid bokföringen.
      </h1>
      <p className="mx-auto mt-6 max-w-[48ch] text-[18px] leading-[1.55] text-muted">
        {BRAND.name} är ett ekonomisystem för bolag som jobbar med AI. Koden är öppen och API:et ingår.
      </p>
    </Container>
  )
}

/* ------------------------------------------------------------------ */
/* The mission, with a then / now window                                */
/* ------------------------------------------------------------------ */

const THEN: [string, string, string][] = [
  ['Kontoutdraget', 'Laddas ner och läses in för hand', 'för hand'],
  ['Kvittona', 'Letas fram i mejlen, ett i taget', 'för hand'],
  ['Verifikaten', 'Skrivs in rad för rad', 'för hand'],
  ['Momsen', 'Räknas fram i ett kalkylark', 'för hand'],
  ['Revisorn', 'Får en fil på mejl och frågar om resten', 'för hand'],
]

const NOW: [string, string, string][] = [
  // The bank connection is not here yet: statements come in as a file, then the rows are matched.
  ['Kontoutdraget', 'Läses in som fil, sedan matchas raderna', 'från fil'],
  ['Kvittona', 'Hittas och kopplas till rätt köp', 'automatiskt'],
  ['Verifikaten', 'Agenten föreslår, ni godkänner', 'ni godkänner'],
  ['Momsen', 'Räknas fram ur bokföringen', 'automatiskt'],
  ['Revisorn', 'Loggar in och ser samma siffror', 'samma vy'],
]

function ThenNow() {
  const [now, setNow] = useState(true)
  const rows = now ? NOW : THEN
  return (
    <div className="sky relative mt-8 overflow-hidden rounded-[14px] md:mt-10">
      <Painting />
      <div className="relative z-10 flex flex-col items-center px-4 py-10 md:min-h-[460px] md:justify-center md:px-10">
        <div className="mb-4 grid w-full max-w-[260px] grid-cols-2 rounded-lg bg-white/50 p-0.5 text-[13px] backdrop-blur">
          {[
            ['Förr', false],
            ['Nu', true],
          ].map(([label, v]) => (
            <button
              key={String(label)}
              type="button"
              aria-pressed={now === v}
              onClick={() => setNow(v as boolean)}
              className={`tap press rounded-md py-1.5 transition ${now === v ? 'bg-white font-medium shadow-sm' : 'text-ink-2 hover:text-ink'}`}
            >
              {label as string}
            </button>
          ))}
        </div>
        <div className="card-float w-full max-w-[520px]">
          {now ? (
            <WindowBar title="Månaden" />
          ) : (
            <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-[12px] text-muted">
              <span className="h-4 w-4 rounded-[4px] bg-ink/15" />
              Kalkylark, mejl och bankens webbsida
            </div>
          )}
          {/* A phone has no room for three columns: the line under the name and its state
              takes the whole width of the row instead. */}
          {rows.map(([a, b, c], i) => (
            <div key={a + String(now)} className="rise flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3 text-[13px] last:border-b-0 sm:flex-nowrap" style={{ animationDelay: `${i * 60}ms` }}>
              <span className={`h-2 w-2 shrink-0 rounded-full ${now ? 'bg-[#2f7a55]' : 'bg-[#cf7f3a]'}`} />
              <span className="min-w-0 flex-1 font-medium sm:w-[110px] sm:flex-none sm:shrink-0">{a}</span>
              <span className="order-last w-full pl-5 text-ink-2 sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:pl-0">{b}</span>
              <span className={`shrink-0 whitespace-nowrap font-mono text-[11.5px] ${now ? 'text-[#2f7a55]' : 'text-[#9a6a12]'}`}>{c}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Mission() {
  return (
    <section className="rounded-[22px] bg-[#ebe8e3] px-5 pb-5 pt-8 md:px-10 md:pb-10 md:pt-12 lg:px-14 lg:pb-14 lg:pt-14">
      <Head
        title="Uppdraget"
        text="Många bolag sköter redan sälj, kod och kundtjänst med hjälp av AI. Sedan öppnar de bokföringen och gör allt för hand igen. Den delen bygger vi på nytt."
      />
      <ThenNow />
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Your data, open source, ways to build with us                        */
/* ------------------------------------------------------------------ */

function YourData() {
  const items = [
    'Ta ut hela bokföringen när ni vill. Det kostar inget.',
    'API och MCP ingår i alla abonnemang, även det som är gratis.',
    'Spara en säkerhetskopia i er egen Google Drive eller Dropbox.',
  ]
  return (
    <section className="py-12 md:py-16">
      <Head title="Er data" text="Ett bolag ska alltid kunna nå sin egen data. Utan avgift, utan att fråga och utan att byta abonnemang." />
      <ul className="mt-8 max-w-[640px] border-t border-line md:mt-10">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-3 border-b border-line py-4 text-[16px] leading-[1.5] text-ink-2">
            <Tick />
            {t}
          </li>
        ))}
      </ul>
    </section>
  )
}

function OpenSource() {
  return (
    <section className="py-12 md:py-16">
      <Head title="Öppen källkod" text="Hela systemet är öppen källkod under AGPL‑3.0. Läs exakt hur det är byggt, eller kör det på en egen server." />
      <div className="mt-8 flex flex-wrap gap-3 md:mt-10">
        {/* As theirs: the code itself, on GitHub, now that ours is public. */}
        <a href={SOURCE_REPO} className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]">
          <GitHubMark />
          Läs koden på GitHub
        </a>
        <GhostButton label="Community" href="/community" big />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Principles (law, data protection, agents)                            */
/* ------------------------------------------------------------------ */

function Principles() {
  const cols: { k: string; t: string; d: string; link?: { label: string; href: string } }[] = [
    {
      k: 'Lagen',
      t: 'Byggt efter bokföringslagen',
      d: 'Verifikat får löpnummer och låses när de bokförs. Rättelser görs med nya verifikat, och underlagen sparas i sju år.',
      link: { label: 'Så skyddas bokföringen', href: '/sakerhet' },
    },
    {
      k: 'Dataskydd',
      t: 'Avtal om personuppgifter',
      d: 'Vi skriver personuppgiftsbiträdesavtal enligt artikel 28 i GDPR. Ni bestämmer över er data.',
      link: { label: 'Läs avtalet', href: appLink('/dpa') },
    },
    {
      k: 'Agenterna',
      t: 'Ni har sista ordet',
      d: 'Det en agent gör blir ett förslag. Inget bokförs förrän någon hos er har godkänt det.',
      link: { label: 'Så fungerar det', href: '/ai-assistenter' },
    },
  ]
  return (
    <section className="py-20 md:pb-28 md:pt-12">
      <Container>
        <h2 className="sr-only">Lagen, dataskydd och agenterna</h2>
        <div className="grid grid-cols-1 gap-x-12 gap-y-12 border-t border-line pt-12 md:grid-cols-3">
          {cols.map((c) => (
            <div key={c.k}>
              <p className="text-[13px] font-medium text-muted">{c.k}</p>
              <p className="mt-4 text-[17px] font-semibold leading-[1.4]">{c.t}</p>
              <p className="mt-3 text-[15px] leading-[1.6] text-ink-2">{c.d}</p>
              {c.link &&
                (c.link.href.startsWith('/') ? (
                  <Link href={c.link.href} className="tap mt-3 inline-block text-[14px] underline underline-offset-4 hover:text-ink-2">
                    {c.link.label}
                  </Link>
                ) : (
                  <a href={c.link.href} className="tap mt-3 inline-block text-[14px] underline underline-offset-4 hover:text-ink-2">
                    {c.link.label}
                  </a>
                ))}
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Build with us (in place of job listings)                             */
/* ------------------------------------------------------------------ */

const GROUPS: { title: string; rows: { t: string; meta: string; href: string }[] }[] = [
  {
    title: 'Kod',
    rows: [
      { t: 'Bygg en egen koppling', meta: 'API, MCP och webhooks', href: '/utvecklare' },
      { t: 'Koppla din egen agent', meta: 'Claude, ChatGPT och andra', href: '/docs/api/connect-claude' },
    ],
  },
  {
    title: 'Kunskap',
    rows: [
      { t: 'Dela mallar och regler', meta: 'Registry', href: '/community/registry' },
      { t: 'Var med i samtalet', meta: 'Community', href: '/community' },
    ],
  },
  {
    title: 'Byråer',
    rows: [{ t: 'Driv er byrå på ' + BRAND.name, meta: 'För redovisningsbyråer', href: '/byraer' }],
  },
]

function BuildWithUs() {
  return (
    <section className="pt-14">
      <Container>
        {/* As theirs: two columns from 900 px (4 to 7), the heading side held in view while the groups scroll by. */}
        <div className="grid grid-cols-1 gap-8 min-[900px]:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] min-[900px]:gap-12">
          <div className="self-start min-[900px]:sticky min-[900px]:top-24">
            <h2 className="serif h-headline">Bygg med oss</h2>
            <p className="mt-3.5 max-w-[34ch] text-[18px] leading-[1.5] text-muted">Allt ligger öppet. Det finns flera sätt att vara med och forma systemet.</p>
          </div>
          <div>
            {GROUPS.map((g) => (
              <div key={g.title} className="[&+&]:mt-[52px]">
                <h3 className="serif text-[26px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink">{g.title}</h3>
                <ul className="mt-2.5">
                  {g.rows.map((r) => (
                    <li key={r.t} className="border-b border-line">
                      <Link href={r.href} className="group flex items-center justify-between gap-6 py-4">
                        <span>
                          <span className="block text-[16px] font-medium">{r.t}</span>
                          <span className="mt-0.5 block text-[13px] text-muted">{r.meta}</span>
                        </span>
                        <span className="shrink-0 text-[14px] text-ink-2 transition group-hover:text-ink">
                          Läs mer <Pil />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="mt-7 text-[15px] text-ink-2">
              Hittar du inte det du söker?{' '}
              <Link href="/boka" className="underline underline-offset-4 hover:text-ink">
                Hör av dig ändå
              </Link>
            </p>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default function Om() {
  return (
    <main>
      <Hero />
      <Container className="pb-12 md:pb-16">
        <Mission />
        <YourData />
        <OpenSource />
      </Container>
      <Principles />
      <BuildWithUs />
      <div className="mt-[116px] md:mt-24" />
      <FinalCta from="om" />
    </main>
  )
}
