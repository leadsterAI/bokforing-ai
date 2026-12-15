// Developers page: REST API, MCP server and webhooks for teams that build their
// own systems, services or agents on top of the bookkeeping.
import { Link, appLink, BRAND, GhostButton, Eyebrow, WindowBar, SectionHead, GitHubMark } from '../ui'
import { SOURCE_REPO } from '../brand-core'
import { OPENAPI_URL } from '../brand'
import { BuildDiagram, type BuildItem } from '../builders'
import { CountUp, useProgress } from './motion'
import { Chevron } from './contact'

/* ------------------------------------------------------------------ */
/* Hero: an agent books a bank line, it waits, someone approves         */
/* ------------------------------------------------------------------ */

// One run once the frame is half in view, as theirs (5 s, 0.3 s after): the call shows at 0.5 s,
// the agent's proposal and its two result lines at 1.9 s, Godkänn is pressed at 3.3 s and the line
// is booked at 3.55 s. It then stays booked. People who ask for less motion see the end at once.
const RUN_MS = 5000
const AT = { call: 500, proposal: 1900, press: 3300, booked: 3550 }

function Tick() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

function Lock() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function CodePanel({ t }: { t: number }) {
  // Their palette: purple keywords, cream function names, tan keys, green strings, dimmed
  // punctuation and italic comments.
  const k = 'text-[#c79bd8]'
  const f = 'text-[#f1e6d2]'
  const key = 'text-[#c9b48d]'
  const s = 'text-[#9cc7a4]'
  const p = 'text-white/45'
  const c = 'italic text-white/50'
  return (
    // As theirs: the same panel as the app beside it (14 px corners, a soft shadow), in their dark.
    <div className="overflow-hidden rounded-[14px] border border-[rgb(26_20_16/0.5)] bg-[#1a1612] text-white/85 shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)]">
      <p className="flex items-center gap-2 border-b border-white/[0.07] px-3.5 py-2.5 font-mono text-[12px] text-white/70">
        <span className="flex gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <i className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <i className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        agent.ts
      </p>
      {/* As theirs: 11 px and scrolling sideways on a phone; from 640 px 12 px, wrapping, at least 250 px tall. */}
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[11px] leading-[1.75] sm:min-h-[250px] sm:overflow-hidden sm:whitespace-pre-wrap sm:break-words sm:px-5 sm:py-[18px] sm:text-[12px]">
        <code>
          <span className={c}>{'// kontera bankraden från 3 nov'}</span>
          {'\n'}
          <span className={`transition-opacity duration-300 ease-out motion-reduce:transition-none ${t >= AT.call ? 'opacity-100' : 'opacity-0'}`}>
            <span className={k}>await</span> mcp.<span className={f}>callTool</span>
            <span className={p}>{'({'}</span>
            {'\n  '}
            <span className={key}>name</span>
            <span className={p}>:</span> <span className={s}>{'"bokforing_categorize_transaction"'}</span>
            <span className={p}>,</span>
            {'\n  '}
            <span className={key}>arguments</span>
            <span className={p}>{': {'}</span>
            {'\n    '}
            <span className={key}>transaction_id</span>
            <span className={p}>:</span> <span className={s}>{'"8f2c…"'}</span>
            <span className={p}>,</span>
            {'\n    '}
            <span className={key}>category</span>
            <span className={p}>:</span> <span className={s}>{'"expense_software"'}</span>
            <span className={p}>,</span>
            {'\n    '}
            <span className={key}>account_override</span>
            <span className={p}>:</span> <span className={s}>{'"6540"'}</span>
            <span className={p}>,</span>
            {'\n  '}
            <span className={p}>{'},'}</span>
            {'\n'}
            <span className={p}>{'});'}</span>
            {'\n\n'}
          </span>
          <span className={`${c} transition-opacity duration-300 ease-out motion-reduce:transition-none ${t >= AT.proposal ? 'opacity-100' : 'opacity-0'}`}>
            {'// → { staged: true, … }'}
            {'\n'}
            {'// bokförs när en person har godkänt'}
          </span>
        </code>
      </pre>
    </div>
  )
}

function AppPanel({ t }: { t: number }) {
  const proposed = t >= AT.proposal
  const booked = t >= AT.booked
  const pressing = t >= AT.press && !booked
  // Both states of a row sit in one grid cell and cross-fade, so nothing below moves.
  const layer = 'col-start-1 row-start-1 transition-opacity ease-out motion-reduce:transition-none'
  return (
    <div className="overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)]">
      <WindowBar title="Att göra" pad="px-3.5 py-2.5 leading-[1.5]" />
      <div className="px-5 pb-4 pt-[18px]">
        <div className="flex items-start justify-between gap-3 border-b border-[rgb(26_20_16/0.06)] pb-3">
          <span className="min-w-0">
            <b className="block text-[14px] font-semibold leading-[1.5]">Serverhyra · moln</b>
            <small className="block text-[12px] leading-[1.5] text-muted">Bankrad, 3 nov</small>
          </span>
          <span className="shrink-0 text-[14px] font-semibold leading-[1.5] tabular-nums">−2437,50 kr</span>
        </div>
        <div className="flex min-h-[66px] items-start justify-between gap-3 py-3.5">
          <small className="text-[12px] leading-[1.5] text-muted">Konto</small>
          <span className="grid justify-items-end text-right">
            <span className={`${layer} duration-[350ms] text-[13px] leading-[1.5] text-muted-2 ${proposed ? 'opacity-0' : 'opacity-100'}`}>Ej konterad</span>
            <span className={`${layer} duration-[350ms] ${proposed ? 'opacity-100' : 'opacity-0'}`}>
              <span className="block text-[13.5px] font-medium leading-[1.4]">6540 IT-tjänster</span>
              <small className="block text-[12px] font-medium leading-[1.5] text-muted">Förslag från agenten</small>
            </span>
          </span>
        </div>
        <div className="grid border-t border-[rgb(26_20_16/0.06)] pt-3">
          <span className={`${layer} flex min-h-8 items-center justify-between gap-2.5 duration-300 ${proposed && !booked ? 'opacity-100' : 'opacity-0'}`}>
            <span className="inline-flex h-6 items-center rounded-full bg-[#2563eb]/10 px-[9px] text-[12px] font-medium text-[#2360e5]">Väntar på er</span>
            <span className={`rounded-lg bg-ink px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-transform duration-[120ms] ease-out ${pressing ? 'scale-95' : ''}`}>Godkänn</span>
          </span>
          <span className={`${layer} flex min-h-8 items-center justify-between gap-2.5 duration-300 ${booked ? 'opacity-100' : 'opacity-0'}`}>
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-[#1f8a4c]/10 px-[9px] text-[12px] font-medium text-[#1a7a42]">
              <Tick />
              Bokförd · V-2026-0188
            </span>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
              <Lock />
              Låst
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}

function HeroFrame({ stats }: { stats?: React.ReactNode }) {
  const { ref, p } = useProgress<HTMLDivElement>(RUN_MS, 300)
  const t = p * RUN_MS
  return (
    <div className="fade-up mt-14 rounded-[18px] border border-line bg-[#fbfaf8] p-2">
      <div
        ref={ref}
        role="img"
        aria-label={`En agent anropar ${BRAND.name} via MCP och föreslår konto 6540 för en bankrad. Förslaget väntar på godkännande och blir ett låst verifikat när någon godkänner det.`}
        className="relative overflow-hidden rounded-xl bg-bg-soft"
      >
        {/* As theirs: two equal panels 28 px apart, at most 980 px wide, the MCP pill over the gap; stacked
            10 px apart until 900 px, inside 28/12/24 px of grey (52/48/48 from 900). */}
        <div aria-hidden className="relative z-10 mx-auto grid max-w-[1076px] items-center gap-2.5 px-3 pb-6 pt-7 max-[379px]:px-1.5 min-[900px]:grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] min-[900px]:gap-0 min-[900px]:px-12 min-[900px]:pb-12 min-[900px]:pt-[52px]">
          <CodePanel t={t} />
          <div className="relative z-10 flex items-center justify-center">
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white py-1.5 pl-2.5 pr-3 font-mono text-[12px] font-medium shadow-[0_0_0_0.5px_rgb(26_20_16/0.1),0_2px_6px_rgb(26_20_16/0.08)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 3.4v4M15 3.4v4" />
                <path d="M6.4 7.4h11.2v3.2a5.6 5.6 0 0 1-11.2 0z" />
                <path d="M12 16.2v4.4" />
              </svg>
              MCP
            </span>
          </div>
          <AppPanel t={t} />
        </div>
      </div>
      {stats}
    </div>
  )
}

// The counts run up once they come into view, as theirs; the price stays as it is.
const STATS: [number | string, string][] = [
  [500, 'endpoints i REST-API:t'],
  [200, 'verktyg i MCP-servern'],
  [2200, 'felkoder som en agent kan läsa'],
  ['0 kr', 'extra för API och MCP'],
]

function Hero() {
  return (
    <section className="site-container pb-[72px] pt-12 md:pt-16 lg:pb-20 lg:pt-24">
      <div className="text-center">
        <h1 className="fade-up fade-d1 serif mx-auto max-w-[820px] h-display-xxl text-balance">
          Bygg vidare{' '}
          <br />
          på bokföringen.
        </h1>
        <p className="fade-up fade-d2 mx-auto mt-6 max-w-[600px] text-[18px] leading-[1.55] text-muted">
          REST-API, MCP-server och webhooks för er som bygger själva. Ett eget affärssystem, en tjänst till era kunder eller egna agenter.
        </p>
        <div className="fade-up fade-d3 mt-8 flex flex-wrap items-center justify-center gap-3">
          {/* As theirs: the code first, then the docs. */}
          <a href={SOURCE_REPO} className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]">
            <GitHubMark />
            Läs koden på GitHub
          </a>
          <GhostButton big label="Läs API-dokumentationen" href="/docs/api" />
        </div>
        <p className="fade-up fade-d3 mt-6 text-[15px]">
          <Link href="/faq" className="tap text-muted underline decoration-ink/20 underline-offset-4 hover:text-ink hover:decoration-ink/50">
            Frågor om API, MCP och eget varumärke
          </Link>
        </p>
      </div>
      <HeroFrame stats={
        // As theirs: two columns until 900 px, then four; the numbers grow with the window.
        <dl className="grid grid-cols-2 gap-x-5 gap-y-6 px-4 pb-[18px] pt-6 min-[900px]:grid-cols-4 min-[900px]:gap-[14px] min-[900px]:px-12 min-[900px]:pb-6 min-[900px]:pt-7">
          {STATS.map(([n, label]) => (
            <div key={label} className="flex flex-col gap-1.5">
              <dt className="sr-only">{label}</dt>
              <dd className="serif text-[clamp(2rem,1.5rem+1.4vw,2.75rem)] leading-none tracking-[-0.03em] tabular-nums">
                {typeof n === 'number' ? <CountUp value={n} suffix="+" /> : n}
              </dd>
              <dd className="max-w-[24ch] text-[14.5px] leading-[1.45] text-muted">{label}</dd>
            </div>
          ))}
        </dl>
      } />
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Build on it                                                          */
/* ------------------------------------------------------------------ */

const OWN: BuildItem[] = [
  ['system', 'Ert affärssystem', 'Order, lager och projekt'],
  ['oversikt', 'Er tjänst till kunderna', 'Med bokföringen inbyggd'],
  ['agent', 'Era agenter', 'Claude, ChatGPT eller egna'],
]

const CORE: BuildItem[] = [
  ['bok', 'Huvudboken', 'Verifikat, kontoplan och perioder'],
  ['faktura', 'Fakturor och lön', 'Kunder, leverantörer och lönekörningar'],
  ['moms', 'Moms och AGI', 'Räknas fram ur huvudboken'],
  ['bokslut', 'Bokslut', 'Årsredovisning enligt K2 och K3'],
  ['betal', 'Bank och betalningar', 'Bankrader in, betalfiler ut'],
  ['oversikt', 'Bolag via API', 'Ett nytt bolag per anrop'],
  ['dok', 'Dokument och Peppol', 'Kvitton läses ut, e-faktura via Peppol'],
  ['kontroll', 'Kontroller', 'Mot banken och Skatteverket'],
]

const POINTS: [string, string][] = [
  ['Reglerna ligger i databasen.', 'Balans, periodlås och loggade rättelser kontrolleras av databasen själv, oavsett vilket system som skriver.'],
  ['Prova utan att bokföra.', 'En testnyckel kör varje skrivning som dry-run, och felkoden säger vad som behöver rättas.'],
  ['Era kunder, ert namn.', 'Skapa bolag via API. Vill ni slippa bygga gränssnittet kan kunderna använda appen under ert varumärke.'],
]

function Build() {
  return (
    <section className="site-container pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <SectionHead
        eyebrow="För er som bygger eget"
        title="Lägg ert system på en färdig huvudbok."
        side="Bokföringen är det ingen vill bygga och underhålla själv. Huvudboken, de svenska reglerna och kopplingarna finns redan. Lägg tiden på det som bara ni gör."
        link={['Läs API-dokumentationen', '/docs/api']}
      />
      <BuildDiagram ownLabel="Ert eget" own={OWN} core={CORE} points={POINTS} />
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Start here                                                           */
/* ------------------------------------------------------------------ */

const START: { t: string; d: string; href: string }[] = [
  { t: 'Koden på GitHub', d: 'Hela systemet, öppet under AGPL-3.0.', href: SOURCE_REPO },
  { t: 'API-dokumentationen', d: 'Alla endpoints, med nycklar, dry-run, guider och felkoder.', href: '/docs/api' },
  { t: 'OpenAPI-specen', d: 'OpenAPI 3.1 med varje endpoint, att generera en klient från.', href: OPENAPI_URL },
  { t: 'MCP-servern', d: 'Fler än 200 verktyg för Claude, Cursor eller er egen agent.', href: '/docs/api/connect-claude' },
  { t: 'llms.txt till kodagenten', d: 'Hela dokumentationen i en form som en kodagent läser direkt.', href: appLink('/llms.txt') },
  { t: 'Webhooks', d: 'Signerade händelser när en faktura betalas eller en period låses.', href: '/docs/api/webhooks' },
]

function StartHere() {
  return (
    <section id="mcp" className="site-container scroll-mt-24 pb-[88px] pt-[72px] lg:pb-28 lg:pt-20">
      <div className="fade-up grid gap-6 md:grid-cols-[1.15fr_1fr] md:items-end">
        <div>
          <Eyebrow>Kom igång</Eyebrow>
          <h2 className="serif mt-4 h-headline">Börja här.</h2>
        </div>
        <p className="max-w-[46ch] text-[18px] leading-[1.5] text-muted">
          Dokumentationen ligger öppen. Er kodagent kan läsa hela API:t på en gång.
        </p>
      </div>
      <ul className="fade-up fade-d1 mt-10 overflow-hidden rounded-[18px] border border-line bg-white">
        {START.map((x) => {
          const inner = (
            <>
              <span className="text-[17px] font-medium leading-[1.35] text-ink">{x.t}</span>
              <span className="col-start-1 text-[15px] leading-[1.5] text-muted min-[900px]:col-start-2">{x.d}</span>
              {/* As theirs: a chevron to a page here, an arrow up and out to a file or another site. */}
              <span className="col-start-2 row-span-2 row-start-1 justify-self-end text-muted transition-colors group-hover:text-ink min-[900px]:col-start-3 min-[900px]:row-span-1">
                {x.href.startsWith('/') ? (
                  <Chevron />
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden className="pil pil-ut">
                    <path d="M8 16 16 8M9.5 8H16v6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
            </>
          )
          // As theirs: title and text stacked beside the arrow; from 900 px a row of three, 22/28 padding.
          const cls =
            'group grid grid-cols-[minmax(0,1fr)_20px] items-center gap-x-4 gap-y-1 px-[22px] py-5 transition-colors duration-150 hover:bg-bg-soft min-[900px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)_20px] min-[900px]:gap-6 min-[900px]:px-7 min-[900px]:py-[22px]'
          return (
            <li key={x.t} className="border-b border-line last:border-b-0">
              {x.href.startsWith('/') ? (
                <Link href={x.href} className={cls}>
                  {inner}
                </Link>
              ) : (
                <a href={x.href} className={cls}>
                  {inner}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Embed it                                                             */
/* ------------------------------------------------------------------ */

const PATHS: { t: string; who: string; items: string[] }[] = [
  {
    t: 'Lägg den i ert eget gränssnitt',
    who: 'För fintech och vertikal SaaS.',
    items: [
      'Ett anrop skapar ett bolag per kund. Kontoplan, första räkenskapsåret och skattedatum finns från start.',
      'Skicka in transaktioner från er tjänst och få förslag på konto.',
      'Samma nyckel når varje bolag ni har skapat.',
      'Signerade webhooks vid varje händelse, till exempel invoice.paid och period.locked.',
    ],
  },
  {
    t: 'Erbjud appen med ert eget namn',
    who: 'För banker, betalbolag och branschorganisationer.',
    items: [
      'Er domän och er logga.',
      'Inloggning med BankID och koppling till banken ingår.',
      'Moms och AGI räknas fram ur huvudboken. AGI signeras med BankID.',
      'Vi kör driften. Ni behöver inga egna servrar.',
    ],
  },
]

/** "För plattformar", as theirs: a dark section the full width of the page, straight above the footer. */
function Embed() {
  return (
    <section data-section-theme="dark" className="bg-ink pb-[88px] pt-20 text-paper lg:pb-28 lg:pt-[104px]" aria-labelledby="inbaddat">
      <div className="site-container">
        <div className="min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16">
          <div>
            <p className="mb-3.5 inline-flex items-center gap-2.5 text-[13px] font-medium">
              <span aria-hidden className="h-2 w-2 bg-paper" />
              För plattformar
            </p>
            <h2 id="inbaddat" className="h-headline max-w-[18ch]">Bygg in bokföringen i er produkt.</h2>
          </div>
          <div>
            <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-panel-muted min-[900px]:mt-0">
              Era kunders transaktioner ligger redan hos er. Lägg huvudboken bredvid, med moms, lön och bokslut enligt svenska regler, så blir ekonomin en del av det ni säljer.
            </p>
            <Link href="/boka?fran=utvecklare" className="btn-on-warm mt-[22px]">
              Boka ett samtal
              <Chevron />
            </Link>
          </div>
        </div>
        <ul className="mt-12 grid gap-3 min-[900px]:grid-cols-2">
          {PATHS.map((p) => (
            <li key={p.t} className="rounded-[18px] border border-panel-rule bg-[rgb(246_245_243/0.04)] px-7 pb-[30px] pt-7">
              <h3 className="serif text-[21px] leading-[1.25]">{p.t}</h3>
              <p className="mt-1.5 text-[15px] text-panel-muted">{p.who}</p>
              <ul className="mt-[22px] grid gap-3 border-t border-panel-rule pt-5">
                {p.items.map((it) => (
                  <li key={it} className="grid grid-cols-[16px_minmax(0,1fr)] gap-3 text-[15.5px] leading-[1.5]">
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className="mt-1 text-[#7fb3ff]">
                      <path d="M3.4 8.4l3 3L12.6 4.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {it}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className="mt-7 text-[14.5px] text-panel-muted">Priset sätts per bolag. Volym och upplägg går vi igenom på samtalet.</p>
      </div>
    </section>
  )
}

export default function Utvecklare() {
  return (
    <main>
      <Hero />
      <Build />
      <StartHere />
      <Embed />
    </main>
  )
}
