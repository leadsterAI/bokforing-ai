import { Link, BRAND, GhostButton, Check, Eyebrow, Container } from '../ui'
import { MoveBox } from './move'
import { ContactBand, Chevron } from './contact'
import { Overview } from './agency'
import { useProgress } from './motion'

/* ---------- small local helpers ---------- */

function DarkLink({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]"
    >
      {label}
      <Chevron />
    </Link>
  )
}

function Mark() {
  return <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
}

function Well({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3">{children}</div>
}

/* ---------- hero ---------- */

const icon = { viewBox: '0 0 72 72', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
const FACTS: { text: string; icon: React.ReactNode }[] = [
  {
    text: 'Konsulterna jobbar vidare under flytten',
    icon: (
      <svg {...icon}>
        <circle cx="36" cy="40" r="22" />
        <circle cx="36" cy="40" r="18" strokeDasharray="1.5 4.2" />
        <path d="M36 40V27M36 40l9 6M31 12h10M36 12v6M54 22l4-4" />
      </svg>
    ),
  },
  {
    text: 'Från Fortnox, Bokio, Spiris och SIE',
    icon: (
      <svg {...icon}>
        <rect x="6" y="14" width="22" height="16" rx="3" />
        <rect x="6" y="40" width="22" height="16" rx="3" />
        <rect x="44" y="27" width="22" height="18" rx="3" />
        <path d="M28 22h6a4 4 0 0 1 4 4v10h6M28 48h6a4 4 0 0 0 4-4v-8M50 36l3.5 3.5L60 33" />
      </svg>
    ),
  },
  {
    text: 'Hela historiken följer med',
    icon: (
      <svg {...icon}>
        <path d="M22 18V12a2 2 0 0 1 2-2h26a2 2 0 0 1 2 2v40a2 2 0 0 1-2 2h-4" />
        <path d="M16 24v-6a2 2 0 0 1 2-2h26a2 2 0 0 1 2 2v40a2 2 0 0 1-2 2h-4" />
        <rect x="10" y="22" width="30" height="42" rx="2" />
        <path d="M16 32h18M16 38h18M16 44h18M16 50h12" />
      </svg>
    ),
  },
  {
    text: '0 kr för flytten',
    icon: (
      <svg {...icon}>
        <circle cx="30" cy="30" r="18" />
        <circle cx="30" cy="30" r="13" />
        <path d="M30 22c3 0 4.5 3.6 4.5 8s-1.5 8-4.5 8-4.5-3.6-4.5-8 1.5-8 4.5-8z" />
        <ellipse cx="48" cy="52" rx="14" ry="5" />
        <path d="M34 52v5c0 2.8 6.3 5 14 5s14-2.2 14-5v-5" />
      </svg>
    ),
  },
]

function Hero() {
  return (
    <section className="pb-10 pt-[72px] min-[900px]:pt-28">
      <Container>
        <p className="m-0 text-[19px] text-muted">Flytt för byråer</p>
        <h1 id="flytt-rubrik" className="h-display-xxl mt-[18px] max-w-[16ch] text-ink">Vi flyttar in hela byrån.</h1>
        <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.55] text-muted">
          Varje klient kommer med all sin historik, och flytten ingår i priset. Konsulterna jobbar vidare med det löpande under tiden.
        </p>
        <div className="mt-[30px] flex flex-wrap gap-3">
          <DarkLink label="Boka ett samtal" href="/boka?fran=byraer" />
          <GhostButton label="Se priset" href="/byraer#pris" big />
        </div>
        <ul className="mt-[72px] grid grid-cols-2 gap-3 min-[900px]:mt-[88px] min-[900px]:grid-cols-4 min-[900px]:gap-5">
          {FACTS.map((f) => (
            <li key={f.text} className="flex flex-col justify-between gap-[18px] rounded-[18px] border border-line bg-white p-[18px] sm:min-h-[176px] sm:gap-7 sm:px-6 sm:pb-6 sm:pt-[22px]">
              <span className="block h-[52px] w-[52px] text-[rgb(26_20_16/0.55)] sm:h-[72px] sm:w-[72px]">{f.icon}</span>
              <span className="text-[16px] leading-[1.3] text-ink sm:text-[19px]">{f.text}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* ---------- built for agencies ---------- */

function Suggestions() {
  // 3 s once half in view: waiting, the button pressed at 1.5 s, everything booked from 1.75 s.
  const { ref, p } = useProgress<HTMLDivElement>(3000, 300)
  const ms = p * 3000
  const state = ms < 1500 ? 'redo' : ms < 1750 ? 'trycker' : 'klar'
  const done = state === 'klar'
  const rows = [
    ['Grossisten AB', '4010 Inköp material och varor', '3870 kr'],
    ['Elbolaget AB', '5310 El för drift', '1215 kr'],
    ['Lokalhyra december', '5010 Lokalhyra', '8900 kr'],
  ]
  return (
    <div ref={ref} className="overflow-hidden rounded-[14px] border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_24px_48px_-28px_rgb(26_20_16/0.3)]">
      <p className="flex items-center gap-[7px] border-b border-ink/[0.06] bg-[#fbfaf8] px-4 py-[11px] text-[12.5px] font-medium leading-[1.2] text-ink-2">
        <Mark />
        Er byrå
        <span className="font-normal text-muted before:mr-[7px] before:text-ink/25 before:content-['/']">Bageriet AB</span>
      </p>
      <div className="px-4 pb-4 pt-3.5">
        <div className="flex items-baseline justify-between gap-2.5 border-b border-ink/[0.06] px-0.5 pb-2.5 text-[13px] font-semibold text-ink">
          <span>Förslag från AI</span>
          <span className={`font-medium tabular-nums ${done ? 'text-[#1a7a42]' : 'text-accent'}`}>{done ? 'Inget kvar' : '12 att granska'}</span>
        </div>
        <ul>
          {rows.map(([a, b, c]) => (
            <li key={a} className={`flex items-center justify-between gap-2.5 border-b border-ink/[0.06] px-0.5 py-2.5 transition-opacity duration-300 ease-out motion-reduce:transition-none ${done ? 'opacity-45' : ''}`}>
              <span className="flex min-w-0 flex-col gap-px text-[12px] text-muted">
                <b className="text-[13.5px] font-semibold text-ink">{a}</b>
                {b}
              </span>
              <span className="flex-none text-[13px] font-medium tabular-nums text-ink">{c}</span>
            </li>
          ))}
        </ul>
        <p className="mx-0.5 mt-2 text-[12px] text-muted">och 9 till</p>
        <div className="mt-3 flex">
          {done ? (
            <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[#1f8a4c17] px-3 py-2 text-[12.5px] font-medium text-[#1a7a42]">
              <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden>
                <path d="M3.6 8.4l2.9 2.9 5.9-6.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              12 bokförda
            </span>
          ) : (
            <span
              className={`inline-flex flex-1 items-center justify-center gap-[7px] rounded-[7px] bg-ink px-3 py-2 text-[12.5px] font-medium text-white transition-transform duration-[120ms] ease-out motion-reduce:transition-none ${
                state === 'trycker' ? 'scale-[0.96]' : ''
              }`}
            >
              Godkänn 12 förslag
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function Steps() {
  return (
    <ol className="mt-4 grid grid-cols-3 gap-2 pb-5 text-[12px]" aria-label="Vem gör vad">
      {['AI föreslår', 'Koden kontrollerar', 'Konsulten godkänner'].map((s, i) => (
        <li key={s} className="flex items-center gap-1.5 rounded-lg bg-white/60 px-2 py-1.5">
          <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-ink text-[10px] text-white">{i + 1}</span>
          <span className="leading-tight">{s}</span>
        </li>
      ))}
    </ol>
  )
}

function PriceMock() {
  const rows = [
    ['Löpande klient', '199 kr'],
    ['Årskund', '0 kr'],
    ['Användare, revisor och agenter', '0 kr'],
    ['Flytten', '0 kr'],
  ]
  // As theirs: the brand and "/ Per klient och månad" as a path over the card, sums in the text's
  // own figures at 600, the free rows in green.
  return (
    <div className="overflow-hidden rounded-[14px] border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_24px_48px_-28px_rgb(26_20_16/0.3)]">
      <p className="flex items-center gap-[7px] border-b border-ink/[0.06] bg-[#fbfaf8] px-4 py-[11px] text-[12.5px] font-medium text-ink-2">
        <Mark />
        {BRAND.displayName}
        <span className="font-normal text-muted before:mr-[7px] before:text-ink/25 before:content-['/']">Per klient och månad</span>
      </p>
      <ul className="px-4 pb-2.5 pt-1.5">
        {rows.map(([a, b]) => (
          <li key={a} className="flex justify-between gap-3 border-b border-ink/[0.06] py-[11px] text-[13.5px] text-ink last:border-b-0">
            <span>{a}</span>
            <span className={`whitespace-nowrap font-semibold tabular-nums ${b === '0 kr' ? 'text-[#2f6b4f]' : ''}`}>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Built() {
  const cols: { title: string; text: string; ill: React.ReactNode }[] = [
    {
      title: 'Allt i ett system',
      text: 'En översikt över alla klienter, och bokföring, lön, bokslut, årsredovisning och signeringar i samma system.',
      ill: <Well><Overview cols={2} more="Resten bygger ni via API och MCP" /></Well>,
    },
    {
      title: 'AI, med kontroll',
      text: 'AI föreslår konteringen. Koden stämmer av mot banken och Skatteverket. En konsult godkänner.',
      ill: <Well><Suggestions /><Steps /></Well>,
    },
    {
      title: 'Ett pris per klient',
      text: '199 kr per löpande klient. Årskunder kostar ingenting, och inte heller användare, revisor eller agenter.',
      ill: <Well><PriceMock /></Well>,
    },
  ]
  return (
    <section className="pb-10 pt-[72px]">
      <Container>
        <h2 id="flytt-byggt" className="h-headline text-ink">Gjort för byråer.</h2>
        <p className="mt-3 max-w-[46ch] text-[18px] leading-[1.5] text-muted">Ett system för hela jobbet, där konsulterna har kvar kontrollen.</p>
        <ul className="mt-10 grid gap-x-5 gap-y-10 lg:grid-cols-3">
          {cols.map((c) => (
            <li key={c.title} className="lg:row-span-3 lg:grid lg:grid-rows-subgrid lg:gap-y-0">
              <div className="flex items-center justify-center rounded-[18px] bg-bg-soft px-[22px] py-7 [&>*]:w-full">{c.ill}</div>
              <h3 className="mt-5 text-[19px] font-semibold leading-[1.3] text-ink">{c.title}</h3>
              <p className="mt-1.5 max-w-[40ch] text-[16px] leading-[1.5] text-muted">{c.text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* ---------- everything comes along ---------- */

function Everything() {
  const points = [
    ['Verifikat och underlag', 'Varje verifikat kommer över, med underlaget som hör till.'],
    ['Kunder, leverantörer och fakturor', 'Kund- och leverantörsregistren flyttar med, och fakturorna åt båda hållen.'],
    ['Byt när ni vill under året', 'Byter ni under räkenskapsåret hämtas de ingående balanserna ur det gamla programmet.'],
    ['Vi sköter flytten', 'Vi flyttar klienterna, och konsulterna jobbar vidare med det löpande under tiden.'],
  ]
  return (
    <section className="pb-10 pt-[72px]" aria-labelledby="flytt-med">
      <Container>
        <h2 id="flytt-med" className="h-headline text-ink">Allt kommer med.</h2>
        <p className="mt-3 max-w-[46ch] text-[18px] leading-[1.5] text-muted">Mer än saldona: hela historiken, en klient i taget.</p>
        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-14">
          <div className="flex items-center justify-center rounded-[18px] bg-bg-soft px-[22px] py-7">
            <MoveBox />
          </div>
          <ul className="grid gap-1">
            {points.map(([a, b]) => (
              <li key={a} className="border-b border-line pb-5 pt-1 last:border-b-0">
                <h3 className="mt-3 text-[19px] font-semibold leading-[1.3] text-ink">{a}</h3>
                <p className="mt-1.5 max-w-[40ch] text-[16px] leading-[1.5] text-muted">{b}</p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}

/* ---------- contact ---------- */

export default function ByraerFlytt() {
  return (
    <main>
      <Hero />
      <Built />
      <Everything />
      <ContactBand
        title="Berätta om er portfölj."
        text="Skicka hur många klienter ni har och vilka system de ligger i. Vi återkommer med en plan för flytten."
        subject="Flytt av byrå"
        body={(email) => `Hej!\n\nVi är en byrå och vill flytta våra klienter till ${BRAND.name}.\nNi når mig på ${email}.\n\nAntal klienter:\nSystem klienterna ligger i i dag:\n`}
        from="flytt"
      />
    </main>
  )
}
