import { Link, Container, Eyebrow, StartButton, GhostButton, Check, DarkCta, BRAND, appLink, MailIcon, Pil } from '../ui'
import { Glyph, type GlyphName } from '../glyphs'
import { CountUp } from './motion'
import { ContactForm, Chevron } from './contact'
import '../styles/pages-motion.css'

/* ------------------------------------------------------------------ */
/* Local helpers                                                        */
/* ------------------------------------------------------------------ */

function Head({
  eyebrow,
  title,
  text,
  link,
}: {
  eyebrow: string
  title: string
  text?: string
  link?: { href: string; label: string }
}) {
  return (
    <div className={text ? 'grid items-end gap-6 md:grid-cols-[1.15fr_1fr] md:gap-16' : ''}>
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="serif mt-4 max-w-[20ch] h-headline">{title}</h2>
      </div>
      {text && (
        <div>
          <p className="max-w-[46ch] text-[18px] leading-[1.5] text-muted">{text}</p>
          {link && (
            <Link href={link.href} className="tap mt-3.5 inline-block text-[15.5px] font-medium text-ink underline decoration-[rgb(26_20_16/0.1)] underline-offset-4 transition-[text-decoration-color] hover:decoration-current">
              {link.label} <Pil />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

function Block({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <Container>{children}</Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Hero                                                                 */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="pb-14 pt-[72px] lg:pb-16 lg:pt-28">
      <Container>
        <div className="mx-auto max-w-[860px] text-center">
          <p className="fade-up mb-[22px] text-[14px] text-muted">För startups och techbolag</p>
          <h1 id="startups-rubrik" className="fade-up fade-d1 h-display-xxl mx-auto max-w-[20ch] text-balance text-ink">
            Ekonomisystemet för bolag som bygger något nytt.
          </h1>
          <p className="fade-up fade-d2 mx-auto mt-6 max-w-[52ch] text-[18px] leading-[1.55] text-ink-2">
            Bokföringen sköts i bakgrunden. Ni lägger tiden på produkten.
          </p>
          <div className="fade-up fade-d3 mt-9 flex flex-wrap items-center justify-center gap-3">
            <StartButton label="Kom igång gratis" big icon={<MailIcon />} kbd={false} />
            <GhostButton label="Se alla kopplingar ↓" href="#kopplingar" big />
          </div>
          <ul className="fade-up mt-[26px] flex flex-wrap justify-center gap-x-[22px] gap-y-2 text-[14px] text-ink-2">
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Öppen källkod</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> API och MCP ingår</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> SIE4 ut när ni vill</li>
          </ul>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Connections map                                                      */
/* ------------------------------------------------------------------ */

type NodeT = { glyph?: GlyphName; title: string; text: string; short: string; href?: string }

const IN: NodeT[] = [
  { glyph: 'stripe', title: 'Stripe', text: 'Utbetalningar, avgifter och återköp. Hämtas av sig själv.', short: 'Utbetalningar och avgifter' },
  { glyph: 'bank', title: 'Banken', text: 'Svenska banker via PSD2. Raderna på 1930 kommer in automatiskt.', short: 'Svenska banker, direkt på 1930' },
]

const OUT: NodeT[] = [
  { glyph: 'skatteverket', title: 'Skatteverket', text: 'Momsdeklarationen räknas fram, ruta för ruta.', short: 'Momsen uträknad ruta för ruta' },
  { glyph: 'bolagsverket', title: 'Bolagsverket', text: 'Årsredovisningen lämnas in digitalt, med samma siffror.', short: 'Årsredovisningen, digitalt' },
  { glyph: 'sie', title: 'Er revisor', text: 'SIE4 ut när ni vill, med hela historiken. Ingen inlåsning.', short: 'SIE4 när ni vill, inget inlåst' },
]

const NEXT_LINK: NodeT = { title: 'Nästa koppling', text: 'Öppen källkod. Föreslå den eller bygg den själv.', short: 'Öppen källkod, föreslå en', href: '/community' }

const AGENT_GLYPHS: GlyphName[] = ['claude', 'chatgpt', 'gemini']

/* The wide map (from 1024 px): one drawing, 1200 by 620, scaled to the frame. Sources on the left,
   the ledger in the middle with the assistants above it, what goes out on the right. Every wire
   carries a beam. */

// Wires, each with where in the 4 s lap its beam starts.
const WIRES: [string, number][] = [
  ['M300 90 C 400 90, 380 310, 470 310', 0],
  ['M300 310 C 380 310, 390 310, 470 310', -1.3],
  ['M730 310 C 820 310, 800 90, 900 90', -2.1],
  ['M730 310 C 800 310, 820 310, 900 310', -2.9],
  ['M730 310 C 820 310, 800 530, 900 530', -3.5],
  ['M536 112 C 536 168, 546 198, 600 240', -0.6],
  ['M600 240 C 600 198, 600 168, 600 112', -2.4],
  ['M664 112 C 664 168, 654 198, 600 240', -1.6],
]

const CARD_Y = [42, 262, 482]

/** A 40 px tile in the drawing: the service's glyph, or a dashed plus for the next one. */
function MapChip({ x, y, glyph }: { x: number; y: number; glyph?: GlyphName }) {
  if (!glyph)
    return (
      <g transform={`translate(${x}, ${y})`}>
        <rect width="40" height="40" rx="10" fill="none" stroke="rgb(26 20 16 / 0.22)" strokeDasharray="4 4" />
        <path d="M20 14v12M14 20h12" stroke="var(--color-ink)" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    )
  return (
    <foreignObject x={x} y={y} width="40" height="40">
      <Glyph name={glyph} size={40} radius={10} />
    </foreignObject>
  )
}

function MapCard({ n, x, y }: { n: NodeT; x: number; y: number }) {
  const dashed = !n.glyph
  const body = (
    <>
      <rect
        x={x}
        y={y}
        width="280"
        height="96"
        rx="14"
        fill={dashed ? 'transparent' : '#fff'}
        stroke={dashed ? 'rgb(26 20 16 / 0.22)' : 'rgb(26 20 16 / 0.1)'}
        strokeDasharray={dashed ? '5 5' : undefined}
        className={dashed ? 'transition-[fill] duration-150 group-hover:fill-white' : undefined}
      />
      <MapChip x={x + 24} y={y + 28} glyph={n.glyph} />
      <text x={x + 80} y={y + 44} fontSize="15" fontWeight="500" fill="var(--color-ink)">{n.title}</text>
      <text x={x + 80} y={y + 66} fontSize="11.5" fill="var(--color-muted)">{n.short}</text>
    </>
  )
  return n.href ? <Link href={n.href} className="group">{body}</Link> : <g>{body}</g>
}

function WideMap() {
  return (
    <svg
      viewBox="0 0 1200 620"
      className="h-auto w-full"
      role="group"
      aria-label={`Stripe och banken kommer in, Skatteverket, Bolagsverket och er revisor får det de ska ha, och allt går genom huvudboken i ${BRAND.name}. Claude, ChatGPT och Gemini arbetar i den via MCP.`}
    >
      {WIRES.map(([d, delay]) => (
        <g key={d}>
          <path d={d} className="st-wire-base" />
          <path d={d} pathLength={100} className="st-beam-glow" style={{ '--beam-delay': `${delay}s` } as React.CSSProperties} />
          <path d={d} pathLength={100} className="st-beam" style={{ '--beam-delay': `${delay}s` } as React.CSSProperties} />
        </g>
      ))}
      {IN.map((n, i) => <MapCard key={n.title} n={n} x={20} y={CARD_Y[i]} />)}
      <MapCard n={NEXT_LINK} x={20} y={CARD_Y[2]} />
      {OUT.map((n, i) => <MapCard key={n.title} n={n} x={900} y={CARD_Y[i]} />)}
      <Link href="/utvecklare#mcp" className="group/mcp">
        <text x="600" y="28" textAnchor="middle" fontSize="15" fontWeight="500" fill="var(--color-ink)">Claude, ChatGPT och Gemini</text>
        {/* The line darkens under the pointer, so the link answers a hover. */}
        <text x="600" y="50" textAnchor="middle" fontSize="11.5" fill="var(--color-muted)" className="transition-[fill] duration-150 group-hover/mcp:fill-ink">Bokför och läser via MCP</text>
        {AGENT_GLYPHS.map((g, i) => <MapChip key={g} x={516 + i * 64} y={72} glyph={g} />)}
      </Link>
      <rect x="470" y="240" width="260" height="140" rx="16" fill="#fff" stroke="rgb(26 20 16 / 0.1)" />
      <text x="600" y="321" textAnchor="middle" fontSize="30" className="wordmark" fill="var(--color-ink)">{BRAND.name}</text>
    </svg>
  )
}

/* Under 1024 px the map is a list: what comes in, a thin line, the ledger with the assistants,
   a thin line, what goes out. */

function Node({ n }: { n: NodeT }) {
  const dashed = !n.glyph
  const inner = (
    <>
      {n.glyph ? (
        <Glyph name={n.glyph} size={40} radius={10} />
      ) : (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-dashed border-ink/25 text-ink">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
            <path d="M8 3v10M3 8h10" />
          </svg>
        </span>
      )}
      <span className="min-w-0">
        <span className="block text-[15px] font-medium leading-tight">{n.title}</span>
        <span className="mt-1 block text-[13px] leading-[1.45] text-muted">{n.text}</span>
      </span>
    </>
  )
  const cls = `flex items-center gap-4 rounded-[14px] border px-4 py-[15px] ${
    dashed ? 'border-dashed border-ink/25 transition hover:bg-white' : 'border-line bg-white'
  }`
  return n.href ? (
    <Link href={n.href} className={cls}>{inner}</Link>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

const Stem = () => <span aria-hidden className="mx-auto my-3 block h-8 w-px bg-ink/15" />

function Core() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-col items-center px-8 py-7 text-center">
        <span className="wordmark text-[26px] leading-none text-ink">{BRAND.name}</span>
      </div>
      <Link
        href="/utvecklare#mcp"
        className="flex flex-col items-center gap-2.5 border-t border-dashed border-line px-6 py-5 text-center transition hover:bg-black/[0.03]"
      >
        <span className="flex items-center gap-2">
          {AGENT_GLYPHS.map((g) => <Glyph key={g} name={g} size={28} radius={7} />)}
        </span>
        <span className="text-[12.5px] leading-[1.5] text-muted">Claude, ChatGPT och Gemini läser och bokför via MCP.</span>
      </Link>
    </div>
  )
}

function Connections() {
  return (
    <Block id="kopplingar">
      <Head
        eyebrow="Kopplingar"
        title="Hela flödet i ett system."
        text="Stripe och banken kommer in. Skatteverket, Bolagsverket och revisorn får det de ska ha. Claude, ChatGPT och Gemini läser och bokför via MCP."
        link={{ href: '/kopplingar', label: 'Alla kopplingar' }}
      />
      <div className="fade-up mt-10 rounded-[18px] border border-line bg-[#fbfaf8] p-2">
        <div className="hidden px-8 py-10 lg:block">
          <WideMap />
        </div>
        <div className="p-3 lg:hidden">
          <div className="space-y-3">
            {IN.map((n) => <Node key={n.title} n={n} />)}
          </div>
          <Stem />
          <Core />
          <Stem />
          <div className="space-y-3">
            {OUT.map((n) => <Node key={n.title} n={n} />)}
            <Node n={NEXT_LINK} />
          </div>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Startup specifics                                                    */
/* ------------------------------------------------------------------ */

const TODAY: [string, string][] = [
  ['Aktivera utvecklingsutgifter', 'K3, konto 1010, fond 2089 och avskrivningsplan.'],
  ['Fakturor i EUR och USD', 'Kursen hämtas för fakturadagen.'],
  ['Burn per team och projekt', 'Kostnadsställe och projekt på varje rad.'],
  ['Lön för ett litet team', 'Lönekörning, semesterskuld och AGI.'],
  ['Kvitton via mejl', 'Skicka in dem. AI läser av, ni godkänner.'],
  ['Omvänd moms på utländska tjänster', 'AWS, OpenAI och liknande. 2614, 2645 och rätt rutor.'],
  ['Underlag till K10', '3:12 fylls i från aktieboken och huvudboken.'],
  ['Nyemission i aktieboken', 'Beslut, nya aktier och inbetalning i samma flöde.'],
]

const NEXT: [string, string][] = [
  ['Kvalificerade personaloptioner', 'Villkor, intjänande och tak på ett ställe.'],
  ['Konvertibler och SAFE', 'Följs från avtalet tills de blir aktier.'],
  ['Vakt för kontrollbalans', 'Varning innan halva aktiekapitalet är förbrukat.'],
]

function List({ rows }: { rows: [string, string][] }) {
  return (
    <ul className="mt-3.5">
      {rows.map(([t, d]) => (
        <li key={t} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line py-3.5">
          <span className="text-[15.5px] font-medium">{t}</span>
          <span className="text-[13.5px] text-muted">{d}</span>
        </li>
      ))}
    </ul>
  )
}

function Specifics() {
  return (
    <Block>
      <Head eyebrow="För startups" title="Det startups behöver finns redan med." />
      <div className="mt-10 grid gap-3 md:grid-cols-2">
        <div className="fade-up rounded-[18px] border border-line bg-white p-6 md:px-8 md:py-7">
          <p className="text-[13px] font-medium text-muted">Fungerar i dag</p>
          <List rows={TODAY} />
        </div>
        <div className="fade-up fade-d1 rounded-[18px] border border-line bg-white p-6 md:px-8 md:py-7">
          <p className="text-[13px] font-medium text-muted">På väg</p>
          <List rows={NEXT} />
          <Link href="/community" className="tap mt-4 inline-block text-[14.5px] font-medium underline decoration-ink/25 underline-offset-4 hover:decoration-ink">
            Påverka vad som byggs härnäst
          </Link>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* API                                                                  */
/* ------------------------------------------------------------------ */

function Api() {
  const points = [
    'OpenAPI 3.1. Skapa en typad klient på några minuter.',
    'Webhooks när ett verifikat bokförs. Ingen polling.',
    'Över 2000 felkoder som aldrig byter namn, många med tips om nästa steg.',
  ]
  const kpis: [string, React.ReactNode][] = [
    ['Burn i november', <CountUp value={212400} prefix="−" suffix=" kr" />],
    ['Runway', <CountUp value={16} suffix=" mån" />],
    ['Kassa, 1930', <CountUp value={3.4} decimals={1} suffix=" mkr" />],
  ]
  return (
    <Block>
      <Head
        eyebrow="API"
        title="Bygger ni egna dashboards?"
        text="Hela huvudboken finns i ett modernt REST-API."
        link={{ href: '/docs/api', label: 'Läs API-referensen' }}
      />
      <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-16">
        <ul className="fade-up grid gap-3 lg:col-span-5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-[15.5px] leading-[1.5] text-ink-2">
              <span className="mt-1"><Check color="#1a1410" /></span>
              {p}
            </li>
          ))}
        </ul>
        <div className="fade-up fade-d1 lg:col-span-7">
          <div className="rounded-[15px] border border-line bg-white/45 p-2">
            <p className="mx-1 mb-2 mt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-muted">
              intern.ertbolag.se <span className="text-ink/25">/</span> Ekonomi
            </p>
            <div className="rounded-[11px] border border-line bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)]">
              <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {kpis.map(([k, v]) => (
                  <div key={k} className="px-6 py-6">
                    <p className="text-[12.5px] font-medium text-muted">{k}</p>
                    <p className="mt-2 text-[24px] font-medium tracking-[-0.02em] tabular-nums">{v}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5 border-t border-line px-6 py-4 text-[12.5px] leading-[1.6] text-muted">
                <p>
                  Källa <code className="ml-1 font-mono text-[11.5px] text-ink-2">GET /v1/companies/…/reports/monthly-breakdown</code>
                </p>
                <p>Webhook vid varje bokfört verifikat · uppdaterad 07:42</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Price                                                                */
/* ------------------------------------------------------------------ */

function Price() {
  return (
    <Block>
      <Head eyebrow="Priset" title="Gratis att börja. Betala när kopplingarna behövs." />
      <div className="fade-up mt-10 flex flex-col gap-7 rounded-[18px] border border-line bg-white p-6 md:flex-row md:items-end md:justify-between md:px-8 md:py-7">
        <div className="flex flex-wrap items-end gap-x-14 gap-y-6">
          <div>
            <span className="block text-[clamp(40px,4vw,52px)] font-medium leading-none tracking-[-0.025em] tabular-nums">0 kr</span>
            <span className="mt-2 block text-[13.5px] text-muted">Open. Kör själv, för alltid.</span>
          </div>
          <div>
            <CountUp value={199} suffix=" kr" className="block text-[clamp(40px,4vw,52px)] font-medium leading-none tracking-[-0.025em] tabular-nums" />
            <span className="mt-2 block text-[13.5px] text-muted">Auto, per månad med årsbetalning. 249 kr med månadsbetalning.</span>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <Link href="/priser" className="arrow-link text-ink">Allt som ingår</Link>
          <Link href="/priskalkylator" className="arrow-link text-ink">Räkna på ert nuvarande system</Link>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Dark closing band with e-mail form (sends nothing)                   */
/* ------------------------------------------------------------------ */

export default function Startups() {
  return (
    <main>
      <Hero />
      <Connections />
      <Specifics />
      <Api />
      <Price />
      <DarkCta title="Ekonomisystemet för startups och techbolag." text="Koppla Stripe och banken på några minuter. Resten godkänner ni.">
        <div className="flex w-full flex-col items-center">
          <a href={appLink('/register')} className="btn-on-warm">
            <MailIcon />
            Kom igång gratis
            <Chevron />
          </a>
          <div className="mt-12 w-full max-w-[480px]">
            <ContactForm
              subject={`${BRAND.name} för startups`}
              body={(email) => `Hej!\n\nVi är ett startup och vill veta mer om ${BRAND.name}.\nNi når mig på ${email}.\n\nSystem i dag:\n`}
              button="Hör av er"
              note="Byter ni från ett annat system? Vi hjälper er med flytten."
            />
          </div>
        </div>
      </DarkCta>
    </main>
  )
}
