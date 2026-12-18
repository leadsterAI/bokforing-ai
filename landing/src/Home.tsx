import { Link, BRAND, StartButton, Check, FinalCta, MailIcon, Painting, Pil } from './ui'
import Scope, { SCOPE } from './Scope'
import HeroFlow from './HeroFlow'
import MoveScene from './MoveScene'
import { BuildDiagram, type BuildItem } from './builders'

function Hero() {
  return (
    <section className="pb-[72px] pt-[72px] lg:pt-[112px]">
      <div className="site-container">
        <div className="mx-auto max-w-[860px] text-center">
          <p className="mb-[22px] text-[14px] text-muted">
            <Link href="/faq#bokslut" className="tap transition-colors hover:text-ink hover:underline hover:underline-offset-[3px]">
              <span className="font-semibold tabular-nums text-ink">Nytt:</span> gratis årsredovisning <Pil />
            </Link>
          </p>
          <h1 id="hero-rubrik" className="h-manifesto mx-auto max-w-[22ch] text-balance text-ink">Bokföringen för AI-drivna bolag.</h1>
          <p className="mx-auto mt-6 max-w-[54ch] text-[18px] leading-[1.55] text-ink-2 max-sm:text-[16.5px]">
            Ett ekonomisystem med öppen källkod där agenter sköter bokföringen säkert och spårbart, med er som godkänner.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <StartButton label="Kom igång gratis" big icon={<MailIcon />} />
          </div>
          <ul aria-label={`Om ${BRAND.name}`} className="mt-[26px] flex flex-wrap justify-center gap-x-[22px] gap-y-2 text-[14px] text-ink-2">
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Öppen källkod</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Låst bokföring</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Ingen inlåsning</li>
          </ul>
        </div>
        <figure className="hero-frame sky">
          <Painting crop="sky" top />
          <div className="hero-window">
            <HeroFlow />
          </div>
        </figure>
      </div>
    </section>
  )
}

function Everything() {
  return (
    <section className="site-container pb-[86px] pt-[72px] lg:pb-32 lg:pt-20">
      <h2 className="serif h-headline">Allt i ekonomin på ett ställe.</h2>

      <div className="mt-10">
        <Scope />
      </div>

      <div id="byt" className="mt-3 grid scroll-mt-24 rounded-[18px] border border-line bg-[#fbfaf8] min-[1100px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col items-start justify-center px-5 pb-5 pt-6 min-[1100px]:py-7 min-[1100px]:pl-[52px] min-[1100px]:pr-7">
          <h3 className="serif text-[clamp(1.5rem,0.9vw+1rem,1.85rem)] font-medium leading-[1.15] tracking-[-0.012em]">Flytta utan att börja om.</h3>
          <p className="mt-3 max-w-[32ch] text-balance text-[16px] leading-[1.5] text-muted min-[1100px]:text-[18px]">
            Kunder, fakturor och underlag följer med från ert gamla system. Flytten kostar ingenting.
          </p>
          <p className="mt-5 flex items-baseline gap-3 text-[16px] text-muted min-[1100px]:mt-[30px]">
            <span className="serif text-[clamp(2.75rem,1.8rem+2.4vw,3.75rem)] font-medium leading-none tracking-[-0.03em] text-ink">1 fil</span>
            räcker för att börja
          </p>
          <ul className="mt-3.5 grid grid-cols-[repeat(2,max-content)] gap-x-6 text-[15px] min-[640px]:gap-x-8 min-[640px]:gap-y-0.5 min-[640px]:text-[16px] min-[1100px]:mt-[26px]">
            {MOVE_LINKS.map(([name, href]) => (
              <li key={href}>
                <Link href={href} className="inline-block py-[7px] text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink pointer-coarse:py-[8.5px]">
                  Byt från {name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 min-[1100px]:order-first">
          <MoveScene />
        </div>
      </div>
    </section>
  )
}

const MOVE_LINKS: [string, string][] = [
  ['Fortnox', '/byt/fortnox'],
  ['Spiris', '/byt/visma-eekonomi'],
  ['Bokio', '/byt/bokio'],
  ['annat system', '/blogg/byta-bokforingsprogram'],
]

function Builders() {
  const own: BuildItem[] = [
    ['system', 'Era interna system', 'Projekt, kunder och ekonomi'],
    ['agent', 'Era agenter', 'Claude, ChatGPT eller egen'],
    ['rapport', 'Era rapporter', 'Kalkyler, budget och uppföljning'],
  ]
  const core: BuildItem[] = [
    ['bok', 'Huvudboken', 'Verifikat och rapporter'],
    ['faktura', 'Fakturor och lön', 'Skapa, skicka och räkna'],
    ['betal', 'Betalningar', 'Läggs upp via API, ut som betalfil'],
    ['moms', 'Moms och AGI', 'Räknas fram ur huvudboken'],
    ['dok', 'Dokument', 'Kvitton och fakturor, tolkade och kopplade'],
    ['kontroll', 'Kontroller', 'Mot banken och Skatteverket'],
    ['minne', 'Minne', 'Det ni har berättat'],
    ['kunskap', 'Kunskap', 'Svenska regler och er bransch'],
  ]
  return (
    <section className="site-container pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <div className="min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16">
        <h2 className="serif h-headline max-w-[20ch]">En grund att bygga på.</h2>
        <div className="mt-5 min-[900px]:mt-0">
          <Link href="/utvecklare" className="tap mt-3.5 inline-block text-[15.5px] font-medium underline decoration-ink/10 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-current">
            Mer för utvecklare <Pil />
          </Link>
        </div>
      </div>
      <BuildDiagram ownLabel="Ert eget" own={own} core={core} />
    </section>
  )
}

// The parts of the economy the tabs above name, so the number and the tabs never disagree.
function BigNumber() {
  return (
    <section className="sky relative overflow-hidden">
      <Painting position="50% 30%" />
      <div className="site-container relative z-10 flex min-h-[clamp(420px,52vw,640px)] flex-col items-center justify-center py-16 text-center">
        <p className="serif text-[clamp(5.5rem,3rem+11vw,12.5rem)] leading-[0.9] tracking-[-0.035em] [text-shadow:0_0_60px_rgb(255_255_255/0.7)]">{SCOPE.length}</p>
        <p className="serif mt-[18px] max-w-[20ch] text-balance text-[clamp(1.5rem,1rem+1.6vw,2.4rem)] leading-[1.15] tracking-[-0.015em] [text-shadow:0_0_40px_rgb(255_255_255/0.8)]">delar av ekonomin i ett och samma system.</p>
      </div>
    </section>
  )
}

function Trust() {
  const cols: [string, string, React.ReactNode, React.ReactNode?][] = [
    [
      'Koden',
      'Öppen källkod',
      <>Hela systemet är öppet under <span className="whitespace-nowrap">AGPL-3.0</span>. Ni kan läsa varje rad och köra det själva.</>,
      <Link href="/sakerhet" className="tap mt-3 inline-block text-[14px] text-ink underline underline-offset-4 transition-colors hover:text-muted">Läs om säkerheten</Link>,
    ],
    ['Bokföringen', 'Låst när den är bokförd', 'Verifikat får löpande nummer och ändras aldrig utan spår. Varje rättelse loggas med vem och när, som lagen kräver.'],
    ['Er data', 'Ut när ni vill', 'SIE-export och hela arkivet som en fil, när som helst och utan kostnad.'],
  ]
  return (
    <section className="site-container pb-20 md:pb-24" aria-labelledby="fortroende">
      <h2 id="fortroende" className="sr-only">Öppenhet, regler och er data</h2>
      <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
        {cols.map(([k, a, b, more]) => (
          <div key={k}>
            <p className="text-[13px] font-medium text-muted">{k}</p>
            <p className="mt-4 text-[16px] leading-[1.4] text-ink">{a}</p>
            <p className="mt-3 break-words text-[14.5px] leading-[1.6] text-muted">{b}</p>
            {more}
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <main>
      <Hero />
      <Everything />
      <BigNumber />
      <Builders />
      <Trust />
      <FinalCta />
    </main>
  )
}
