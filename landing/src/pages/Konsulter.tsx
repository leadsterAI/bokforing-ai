import { useState } from 'react'
import { Link, Container, Eyebrow, StartButton, GhostButton, Check, DarkCta, BRAND, appLink, num, MailIcon, Pil } from '../ui'
import { CountUp } from './motion'
import { ContactForm, Chevron } from './contact'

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

const kr = (n: number) => num(n)

/* ------------------------------------------------------------------ */
/* Hero                                                                 */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section className="pb-14 pt-[72px] lg:pb-16 lg:pt-28">
      <Container>
        <div className="mx-auto max-w-[860px] text-center">
          <p className="fade-up mb-[22px] text-[14px] text-muted">För konsulter</p>
          <h1 id="konsulter-rubrik" className="fade-up fade-d1 h-display-xxl mx-auto max-w-[20ch] text-balance text-ink">
            Bokföring kan inte faktureras.
          </h1>
          <p className="fade-up fade-d2 mx-auto mt-6 max-w-[52ch] text-[18px] leading-[1.55] text-ink-2">Så låt {BRAND.name} sköta den.</p>
          <div className="fade-up fade-d3 mt-9 flex flex-wrap items-center justify-center gap-3">
            <StartButton label="Kom igång gratis" big icon={<MailIcon />} kbd={false} />
            <GhostButton label="Se en månad i siffror ↓" href="#manaden" big />
          </div>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Calculator                                                           */
/* ------------------------------------------------------------------ */

function Slider({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  unit: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <div className="border-b border-line py-5 last:border-b-0">
      <div className="flex items-baseline justify-between gap-4">
        <label className="text-[15.5px]">{label}</label>
        <span className="text-[17px] font-medium tabular-nums">
          {kr(value)}
          <span className="ml-1.5 text-[12px] text-muted">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full cursor-pointer accent-[#2563eb] pointer-coarse:mt-0 pointer-coarse:h-10"
      />
    </div>
  )
}

function Calculator() {
  const [rate, setRate] = useState(1100)
  const [hours, setHours] = useState(5)
  const yearHours = hours * 12
  const cost = rate * yearHours
  const days = Math.max(1, Math.round(yearHours / 8))
  return (
    <Block>
      <Head
        eyebrow="Räknaren"
        title="Vad kostar bokföringen med ditt timpris?"
        text="Timmarna försvinner på kvällar och helger. Ingen av dem går att fakturera."
        link={{ href: '/priskalkylator', label: 'Jämför också priset med ditt nuvarande system' }}
      />
      <div className="fade-up mt-10 overflow-hidden rounded-[18px] border border-line bg-white">
        <div className="border-b border-line bg-[#fbfaf8] px-6 py-4 md:px-8">
          <p className="text-[13px] font-medium text-muted">Räkna på era egna siffror</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2">
          <div className="px-6 pb-2 pt-1 md:px-8">
            <Slider label="Ditt timpris" unit="kr/h" value={rate} min={600} max={2000} step={50} onChange={setRate} />
            <Slider label="Tid på bokföring och fakturor" unit="h/mån" value={hours} min={2} max={12} step={1} onChange={setHours} />
          </div>
          <div className="flex flex-col justify-center gap-2 border-t border-line px-6 py-8 md:px-8 lg:border-l lg:border-t-0">
            <p className="text-[13px] font-medium text-muted">Tid du inte fakturerar, per år</p>
            <p className="leading-none tabular-nums" aria-live="polite">
              <span className="text-[clamp(44px,5vw,60px)] font-medium tracking-[-0.03em]">{kr(cost)}</span>
              <span className="ml-2 text-[20px] text-muted">kr</span>
            </p>
            <p className="mt-1 text-[14.5px] leading-[1.55] text-muted">
              {yearHours} timmar om året. Det är ungefär {days} arbetsdagar som ingen betalar för. Auto kostar{' '}
              <span className="tabular-nums">2388</span> kr om året med årsbetalning, eller 249 kr i månaden.
            </p>
          </div>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* A month in the ledger, row by row                                    */
/* ------------------------------------------------------------------ */

type Row = { day: string; text: string; status: string; ai?: boolean; wait?: boolean }

const ROWS: Row[] = [
  { day: '01', text: 'Faktura 1042 skickas · 80 h · 92,000 kr + moms', status: 'Skickad' },
  { day: '03', text: 'Kvitto från AWS mejlas in · omvänd moms · 2614/2645', status: 'Föreslagen, godkänd', ai: true },
  { day: '10', text: '115,000 kr kommer in på 1930 · matchas mot faktura 1042', status: 'V-412' },
  { day: '17', text: 'Kortköp hos Cursor tolkas · 6540 IT-tjänster', status: 'Föreslagen, godkänd', ai: true },
  { day: '25', text: 'Lönekörning · lönebesked, semesterskuld, underlag för AGI', status: 'V-418' },
  { day: '26', text: 'Momsdeklarationen är färdigräknad · klar för Skatteverket', status: 'Väntar på dig', wait: true },
]

function Ledger() {
  // As theirs: the box fades up as it comes into view, then the rows arrive one by one, 420 ms apart,
  // each rising in with a short blue tint (row-feed in index.css). A row the AI handled carries a
  // short blue line that fills from the left as it arrives.
  const delay = (i: number) => 300 + i * 420
  return (
    <Block id="manaden">
      <Head
        eyebrow="Månaden"
        title="En månad i ett konsultbolag, post för post."
        text="Systemet tar grovjobbet. Det hämtar från banken, läser kvitton och föreslår konton."
      />
      <div className="fade-up type-on-view mt-10 rounded-[15px] border border-line bg-white/45 p-2">
        <p className="mx-1 mb-2 mt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-muted">
          <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
          Ditt Konsultbolag AB <span className="text-ink/25">/</span> Huvudbok, november
        </p>
        <div className="rounded-[11px] border border-line bg-white px-5 py-2 shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)] md:px-7">
          {ROWS.map((r, i) => (
            <div
              key={r.day}
              className="row-feed flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line py-3.5 text-[14px] leading-[1.55]"
              style={{ animationDelay: `${delay(i)}ms` }}
            >
              <span className="w-7 shrink-0 text-right tabular-nums text-muted">{r.day}</span>
              <span className="min-w-0 flex-1">{r.text}</span>
              {/* On a phone the state goes under the text, which then has the whole width. */}
              <span
                className={`flex items-center gap-2 text-[13px] max-[479px]:basis-full max-[479px]:pl-11 ${
                  r.ai ? 'font-medium text-accent' : r.wait ? 'font-medium text-[#9a6a12]' : 'text-muted'
                }`}
              >
                {r.ai && <span aria-hidden className="ai-bar" style={{ animationDelay: `${delay(i) + 200}ms` }} />}
                {r.status}
              </span>
            </div>
          ))}
          <div className="row-feed flex items-baseline gap-x-4 py-3.5 text-[14px]" style={{ animationDelay: `${delay(ROWS.length)}ms` }}>
            <span className="w-7 shrink-0" />
            <span className="font-medium">Kvar för dig: 3 godkännanden. Resten är bokfört.</span>
          </div>
        </div>
      </div>
      <p className="mt-6 max-w-[60ch] text-[14px] leading-[1.6] text-muted">
        Inget som AI föreslår bokförs förrän du har godkänt det. Varje verifikat låses och kan spåras, som bokföringslagen kräver.
      </p>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Industry knowledge                                                   */
/* ------------------------------------------------------------------ */

const KNOW = [
  '3:12-reglerna och kravet på löneuttag',
  'Omvänd moms på AWS, GitHub och OpenAI',
  'Fakturor till EU-kunder utan svensk moms',
  'Traktamente och milersättning på uppdrag',
  'Aktivera utvecklingsutgifter enligt K3',
  'Tjänstepension med ITP och Collectum',
]

function Knowledge() {
  return (
    <Block>
      <Head
        eyebrow="Branschkunskap"
        title="Agenten kan konsultbolag."
        text="Bolagets SNI-kod hämtas när du lägger upp bolaget. Agenten använder den för att välja kunskap för just din bransch."
        link={{ href: '/community/registry', label: 'Kunskapen är öppen, granska den själv' }}
      />
      <div className="fade-up mt-10 rounded-[18px] border border-line bg-white p-6 md:px-8 md:py-7">
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-x-10">
          {KNOW.map((k) => (
            <li key={k} className="flex items-start gap-2.5 text-[15.5px] leading-[1.5] text-ink-2">
              <span className="mt-1"><Check color="#1a1410" /></span>
              {k}
            </li>
          ))}
        </ul>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Consultant specifics                                                 */
/* ------------------------------------------------------------------ */

const TODAY: [string, string][] = [
  ['Timpris på fakturan', 'Antal, enhet och pris per timme.'],
  ['Retainern fakturerar sig själv', 'Återkommande fakturor som kan gå ut automatiskt.'],
  ['EU-kunder utan moms', 'Omvänd skattskyldighet, ruta 39, koll i VIES och periodisk sammanställning.'],
  ['Fakturor i EUR och USD', 'Riksbankens kurs för fakturadagen.'],
  ['Omvänd moms på utländska verktyg', 'AWS och OpenAI. 2614, 2645 och rätt rutor.'],
  ['E-faktura via Peppol', 'För kunder som kräver e-faktura.'],
  ['Lön till dig själv', 'Lönekörning, semesterskuld och AGI till Skatteverket.'],
  ['Milersättning, traktamente och friskvård', 'Rätt belopp, på rätt konto.'],
  ['Underlag till K10', '3:12 fylls i från aktieboken och huvudboken.'],
  ['Betalningspåminnelser', 'Förfallna fakturor bevakas. Påminnelserna kan gå ut av sig själva.'],
]

function Specifics() {
  return (
    <Block>
      <Head eyebrow="För konsulter" title="Det konsulter behöver finns redan med." />
      <div className="mt-10 grid gap-3 md:grid-cols-2">
        <div className="fade-up rounded-[18px] border border-line bg-white p-6 md:px-8 md:py-7">
          <p className="text-[13px] font-medium text-muted">Fungerar i dag</p>
          <ul className="mt-3.5">
            {TODAY.map(([t, d]) => (
              <li key={t} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line py-3.5">
                <span className="text-[15.5px] font-medium">{t}</span>
                <span className="text-[13.5px] text-muted">{d}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="fade-up fade-d1 self-start rounded-[18px] border border-line bg-white p-6 md:px-8 md:py-7">
          <p className="text-[13px] font-medium text-muted">Härnäst</p>
          <ul className="mt-3.5">
            <li className="border-t border-line py-3.5">
              <span className="block text-[15.5px] font-medium">Saknar du något?</span>
              <span className="mt-1 block text-[13.5px] text-muted">Vi bygger det konsulter frågar efter. Berätta vad som fattas för ditt bolag.</span>
            </li>
          </ul>
          <Link href="/community" className="tap mt-4 inline-block text-[14.5px] font-medium underline decoration-ink/25 underline-offset-4 hover:decoration-ink">
            Påverka vad som byggs härnäst
          </Link>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Switching system                                                     */
/* ------------------------------------------------------------------ */

function Move() {
  return (
    <Block>
      <Head
        eyebrow="Byta system"
        title="Ta med hela historiken."
        text="Flytten kostar inget. Vill du ha hjälp? Boka ett samtal så gör vi den tillsammans."
      />
      <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="fade-up lg:col-span-5">
          <p className="max-w-[42ch] text-[16px] leading-[1.6] text-ink-2">
            Kunder, leverantörer och öppna fakturor följer med via kopplingen. Verifikaten kommer med via kopplingen eller en SIE-fil. Och du kan ta ut allt igen som SIE4, när du vill.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/boka?fran=konsulter"
              className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]"
            >
              Boka ett samtal
              <Chevron />
            </Link>
            <Link href="/faq" className="arrow-link text-ink">
              Vanliga frågor om att byta
            </Link>
          </div>
        </div>
        <div className="fade-up fade-d1 rounded-[18px] border border-line bg-white p-6 md:px-8 md:py-7 lg:col-span-7">
          <p className="text-[13px] font-medium text-muted">Koppla och hämta från</p>
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {['Fortnox', 'Bokio', 'Visma'].map((s) => (
              <li key={s} className="flex items-center justify-center rounded-[12px] border border-line bg-[#fbfaf8] px-3 py-5">
                <span className="text-[18px] font-semibold tracking-[-0.02em]">{s}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13.5px] text-muted">Briox och Björn Lundén går också via kopplingen. Allt annat går via en SIE-fil.</p>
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
          <Link href="/priskalkylator" className="arrow-link text-ink">Räkna på ditt nuvarande system</Link>
        </div>
      </div>
    </Block>
  )
}

/* ------------------------------------------------------------------ */
/* Dark closing band with e-mail form (sends nothing)                   */
/* ------------------------------------------------------------------ */

export default function Konsulter() {
  return (
    <main>
      <Hero />
      <Calculator />
      <Ledger />
      <Knowledge />
      <Specifics />
      <Move />
      <Price />
      <DarkCta title="Ekonomisystemet för den som säljer sin tid." text="Koppla banken, skicka första fakturan och låt månaden rulla på.">
        <div className="flex w-full flex-col items-center">
          <a href={appLink('/register')} className="btn-on-warm">
            <MailIcon />
            Kom igång gratis
            <Chevron />
          </a>
          <div className="mt-12 w-full max-w-[480px]">
            <ContactForm
              subject={`${BRAND.name} för konsulter`}
              body={(email) => `Hej!\n\nJag säljer timmar och vill veta mer om ${BRAND.name}.\nNi når mig på ${email}.\n`}
              button="Hör av dig"
            />
          </div>
        </div>
      </DarkCta>
    </main>
  )
}
