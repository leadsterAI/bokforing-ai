import { Link, BRAND, appLink, StartButton, GhostButton, Container, MailIcon, SectionHead } from '../ui'
import { ContactForm, Chevron } from './contact'
import { switchQuestions } from './switchQuestions'

/* ---------- small local helpers ---------- */

function Mark() {
  return <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
}

/* ---------- the systems ---------- */

type Line = [name: string, detail: string, sum: string, per?: string]
export type System = {
  /** Name as people say it. */
  name: string
  /** The direct move runs here (Bokio, on the customer's own key); the others move by SIE4 file until theirs does. */
  direct?: boolean
  /** Small grey notes under the four "what you switch to" cards. */
  asides: [string?, string?, string?, string?]
  honest: string
  compare?: {
    example: string
    model: string
    lines: Line[]
    month: string
    year: string
    yearTotal: string
    ours: { peppol: boolean; month: string; monthly: string; year: string }
    save: string
    /** The same company run by one person, who pays a salary only to themself (yearly sums). */
    solo?: { theirs: string; ours: string; save: string }
    notes: string[]
  }
}

// E-faktura via Peppol needs an access point that is not set up here yet: our side says so and leaves it
// out of the sum. Set true when e-invoices run (and put back the sums in the comments below).
const PEPPOL_HERE = false

export const FORTNOX: System = {
  name: 'Fortnox',
  asides: [
    'Hos Fortnox kostar varje tolkat kvitto 4,90 kr. Här kostar underlagen inget, hur många de än är. Den automatiska avläsningen finns inte här än.',
    undefined,
    'Hos Fortnox är API:t en egen modul, Integration, för 209 kr i månaden. Här ingår API, webhooks och MCP.',
    undefined,
  ],
  honest: 'Fortnox har en lagermodul. Det har inte vi än.',
  compare: {
    example: 'Exemplet är ett aktiebolag med en ägare. Två personer bokför och fakturerar, tre anställda får lön, och bolaget gör årsredovisning. 60 verifikat, 10 kvitton och 10 e-fakturor i månaden.',
    model: 'En licens per modul och per person i modulen.',
    lines: [
      ['Bokföring', '199 kr × 2 licenser', '398'],
      ['Fakturering Plus', '169 kr × 2 licenser', '338'],
      ['Lön', '229 kr × 1 licens', '229'],
      ['Fortnox Access', '720 verifikat de senaste 12 månaderna', '99'],
      ['Utbetalda löner', '3 anställda à 25 kr, 29 kr från 1 januari 2027', '75'],
      ['Kvitto & Utlägg', '4,90 kr × 10 kvitton', '49'],
      ['Skickade e-fakturor', '3 kr × 10', '30'],
      ['Årsredovisning Enkel', 'K2, ägs av en privatperson, utan revisor', '1799', 'om året'],
    ],
    month: '1218',
    year: '1799',
    yearTotal: '16,415',
    // E-faktura via Peppol is not here yet (PEPPOL_HERE), so it is not in our sum. With it: 248 kr, 298 kr
    // monthly, 2976 kr a year, saving 13,439 kr (solo 2976 and 5843).
    ours: { peppol: true, month: '199', monthly: '249', year: '2388' },
    save: '14,027',
    // One licence each for Bokföring and Fakturering Plus, Enkel lön (39 kr per employee) instead of
    // Lön, the rest as above: 199 + 169 + 39 + 99 + 49 + 30 = 585 kr a month, plus 1799 kr a year.
    solo: { theirs: '8819', ours: '2388', save: '6431' },
    notes: [
      'Källa: Fortnox prislista på fortnox.se, läst 2026-12-10. Priser utan moms, med 12 månaders avtal. Med 3 månaders avtal blir det 20 procent dyrare.',
      'Ensam i bolaget: en licens var för Bokföring och Fakturering Plus, och Enkel lön för 39 kr i månaden i stället för Lön.',
      'Inte medräknat hos Fortnox: Bokslut & Skatt för företag, 399 kr i månaden, som behövs i stället för Årsredovisning Enkel om bolaget inte ägs helt av en privatperson, har revisor eller följer K3. Inte heller introduktionsrabatter, arkivplats eller andra plustjänster.',
      'Här ryms exemplet i det som ingår: 1000 verifikat om året, och underlagen kostar inget hur många de än är. E-faktura via Peppol finns inte här än och är inte med i vår summa.',
    ],
  },
}

export const BOKIO: System = {
  name: 'Bokio',
  direct: true,
  asides: [
    'Hos Bokio är API:t ett tillägg för 89 kr i månaden, gratis så länge det är i beta. Här ingår API och MCP redan från start.',
    undefined,
    'Bokio tar betalt per kvartal eller år i förskott. Här kan du betala månad för månad.',
    'Hos Bokio görs årsredovisningen av en annan tjänst, för 1795 kr. Här ingår den, klar att lämna in.',
  ],
  honest: 'Bokio har funnits längre, och lager har inte vi än.',
  compare: {
    example: 'Exemplet är ett aktiebolag med en användare. Ägaren tar ut lön, bolaget fakturerar och gör årsredovisning.',
    model: 'En plan per bolag, med ett visst antal användare i.',
    lines: [
      ['Premium', 'En användare, fakturering och lön för en person, vid årsbetalning', '359'],
      ['Årsredovisning för aktiebolag', 'Görs av Årsredovisning Online, som tar betalt för den', '1795', 'om året'],
    ],
    month: '359',
    year: '1795',
    yearTotal: '6103',
    ours: { peppol: false, month: '199', monthly: '249', year: '2388' },
    save: '3715',
    notes: [
      'Källa: Bokios prissida på bokio.se/priser, läst 2026-12-10. Bokio anger inte moms på prissidan. Med kvartalsbetalning kostar Premium 409 kr i månaden.',
      'Inte medräknat hos Bokio: fler användare (49 kr i månaden styck) och e-fakturor (3 kr styck).',
      'Här ryms exemplet i det som ingår i Auto, för 199 kr i månaden vid årsbetalning.',
    ],
  },
}

export const SPIRIS: System = {
  name: 'Spiris',
  asides: [
    'Hos Spiris är kopplingar till andra system en egen funktion, Integration, för 119 kr i månaden. Här ingår API och MCP.',
    undefined,
    'Hos Spiris kostar en extra administratör 199 kr i månaden. Här ingår hur många användare som helst.',
    'Hos Spiris kostar lön till anställda 299 kr i månaden och årsredovisningen 1896 kr om året. Här ingår båda.',
  ],
  honest: 'Spiris är ett moget system med en lagermodul. Det har inte vi än.',
  compare: {
    example: 'Exemplet är ett aktiebolag där två personer sköter ekonomin. Anställda får lön, bolaget gör årsredovisning och skickar 10 e-fakturor i månaden.',
    model: 'Abonnemang i steg, med tillval för lön och kopplingar.',
    lines: [
      ['Driva', 'Två administratörer ingår', '349'],
      ['Lön till anställda', 'Fast pris i månaden', '299'],
      ['E-fakturor', '3,90 kr × 10', '39'],
      ['Deklaration & Årsredovisning', 'För aktiebolag', '1896', 'om året'],
    ],
    month: '687',
    year: '1896',
    yearTotal: '10,140',
    // Without Peppol (not here yet); with it 248 kr, 298 kr monthly, 2976 kr a year, saving 7164 kr.
    ours: { peppol: true, month: '199', monthly: '249', year: '2388' },
    save: '7752',
    notes: [
      'Källa: Spiris prissida på spiris.se/priser, läst 2026-12-10. Spiris ger Starta och Driva gratis de första sex månaderna, det är inte medräknat.',
      'Här ryms exemplet i det som ingår i Auto. E-faktura via Peppol finns inte här än och är inte med i vår summa.',
    ],
  },
}

/* ---------- hero ---------- */

function Hero({ sys }: { sys: System }) {
  return (
    <Container className="pb-8 pt-12 text-center md:pt-16 lg:pb-10 lg:pt-24">
      <h1 className="fade-up fade-d1 serif mx-auto max-w-[18ch] h-display-xxl text-balance">Byt till bokföring som agenter sköter.</h1>
      <p className="fade-up fade-d2 mx-auto mt-6 max-w-[50ch] text-[18px] leading-[1.55] text-muted">
        199 kr i månaden när du betalar för ett år i taget, och lön och årsredovisning ingår. Betalar du månad för månad kostar det 249 kr.
      </p>
      <div className="fade-up fade-d3 mt-9 flex flex-wrap justify-center gap-3">
        <StartButton label="Kom igång gratis" big icon={<MailIcon />} kbd={false} />
        <GhostButton label="Se vad du får ↓" href="#till" big />
      </div>
    </Container>
  )
}

/* ---------- what you switch to ---------- */

function SwitchTo({ sys }: { sys: System }) {
  const items: { title: string; text: string; aside?: string }[] = [
    {
      title: 'En agent tar grovjobbet',
      text: 'Kvitton laddas upp, betalningar matchas mot fakturor och konteringen föreslås med konto och momsruta.',
      aside: sys.asides[0],
    },
    {
      title: 'Lagen ligger i databasen',
      text: 'Verifikat får löpande nummer, låses och rättas med nya verifikat. Det är databasen själv som ser till det, inte en rutin någon kan glömma.',
      aside: sys.asides[1],
    },
    {
      title: 'Huvudboken är din',
      text: 'Öppen källkod under AGPL. Ta ut allt som SIE4 när du vill, eller kör systemet på egen server utan kostnad.',
      aside: sys.asides[2],
    },
    {
      // The figures are made here; the filing is done on Skatteverket's site until that connection is here.
      title: 'Momsen räknas fram åt dig',
      text: 'Momsdeklarationen räknas fram ur huvudboken. Kopplingen till Skatteverket finns inte här än, så du lämnar in den på Skatteverkets webbplats.',
      aside: sys.asides[3],
    },
  ]
  return (
    <section id="till" className="scroll-mt-20 pt-[76px] lg:pt-[82px]">
      <Container>
        <SectionHead eyebrow={`Från ${sys.name} till ${BRAND.name}`} title="Det här byter du till." />
        <ul className="fade-up mt-10 grid gap-3 min-[720px]:grid-cols-2">
          {items.map((it) => (
            <li key={it.title} className="flex flex-col rounded-[18px] border border-line bg-[#fbfaf8] px-7 pb-[26px] pt-7 lg:px-9 lg:pb-[30px] lg:pt-8">
              <h3 className="serif text-[clamp(1.25rem,0.6vw+1rem,1.5rem)] leading-[1.2]">{it.title}</h3>
              <p className="mt-2.5 max-w-[46ch] text-[15.5px] leading-[1.55] text-muted">{it.text}</p>
              {it.aside && (
                <p className="mt-auto pt-5">
                  <span className="block border-t border-line pt-4 text-[13.5px] leading-[1.5] text-muted">{it.aside}</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* ---------- with your AI ---------- */

/** The three kinds of step in the window: done (green check), reading (grey magnifier), waiting for you (blue clock). */
const STEP_LOOK = {
  // The pills' text is a step darker than the marks so it passes 4.5:1 on the tint.
  done: { mark: 'bg-[#1f8a4c]/10 text-[#1f8a4c]', pill: 'bg-[#1f8a4c]/10 text-[#1a7a42]', icon: <path d="M3.5 8.5 6.5 11.5 12.5 4.5" /> },
  busy: { mark: 'bg-ink/5 text-muted', pill: 'bg-ink/5 text-muted', icon: <><circle cx="7" cy="7" r="4" /><path d="m10 10 3 3" /></> },
  wait: { mark: 'bg-[#2563eb]/10 text-[#2563eb]', pill: 'bg-[#2563eb]/10 text-[#2360e5]', icon: <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3.2l2 1.3" /></> },
}

/**
 * An agent's move as theirs draws it: a pale window labelled with our name and "via MCP", a white card
 * with the move's title and three steps, each with the MCP tool it called (as a connection we hand out
 * names it), what came of it and a status pill. Below 480 px the pill goes under the text.
 */
function McpMock({ sys }: { sys: System }) {
  const steps: { tool?: string; title: string; sub: string; state: string; look: keyof typeof STEP_LOOK }[] = [
    { tool: 'bokforing_import_sie', title: 'Huvudboken inläst', sub: '3412 verifikat, sex års historik, differens 0,00 kr', state: 'Klar', look: 'done' },
    { tool: 'bokforing_suggest_categories', title: 'Förslag på konto', sub: '6540 IT-tjänster, säkerhet 0,97', state: 'Läser', look: 'busy' },
    { title: 'Konteringen väntar på dig', sub: 'Inget bokförs förrän du har godkänt.', state: 'Väntar på dig', look: 'wait' },
  ]
  return (
    <div className="mx-auto max-w-[620px] rounded-[15px] border border-line bg-white/45 p-2">
      <p className="mx-1 mb-2 mt-0.5 flex items-center gap-[7px] text-[12px] font-medium leading-[1.2] text-muted">
        <Mark />
        {BRAND.displayName}
        <span className="before:mr-[7px] before:text-ink/25 before:content-['/']">via MCP</span>
      </p>
      <div className="rounded-[11px] border border-line bg-white px-3.5 pb-1.5 pt-3 shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)]">
        <p className="flex flex-col gap-0.5 border-b border-ink/[0.06] px-0.5 pb-3 text-[14px] font-semibold text-ink">
          Flytten från {sys.name}
          <span className="text-[12px] font-normal text-muted">Gjord av Claude, ett exempel</span>
        </p>
        <ol className="m-0 list-none p-0">
          {steps.map((s) => {
            const look = STEP_LOOK[s.look]
            return (
              <li key={s.title} className="grid grid-cols-[22px_minmax(0,1fr)] items-start gap-x-3 px-0.5 py-3.5 [&+&]:border-t [&+&]:border-ink/[0.06] min-[480px]:grid-cols-[22px_minmax(0,1fr)_auto]">
                <span className={`mt-px grid h-[22px] w-[22px] place-items-center rounded-full ${look.mark}`}>
                  <svg viewBox="0 0 16 16" aria-hidden className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{look.icon}</svg>
                </span>
                <span className="flex min-w-0 flex-col gap-[3px]">
                  {s.tool && <code className="max-w-full self-start rounded-[5px] bg-ink/[0.043] px-1.5 py-px font-mono text-[11.5px] leading-[1.6] text-ink [overflow-wrap:anywhere]">{s.tool}</code>}
                  <span className="text-[14px] font-medium leading-[1.35] text-ink">{s.title}</span>
                  <span className="text-[12.5px] leading-[1.45] text-muted">{s.sub}</span>
                </span>
                <span className={`col-start-2 mt-2 justify-self-start whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11.5px] font-medium min-[480px]:col-start-3 min-[480px]:mt-px ${look.pill}`}>{s.state}</span>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

function WithAi({ sys }: { sys: System }) {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <SectionHead
          eyebrow="Med din AI"
          title="Funkar med AI-verktygen du redan har."
          side="Koppla Claude och låt agenten läsa rapporter, lägga förslag i din godkännandekö och sköta själva flytten hit."
          link={['Koppla Claude till huvudboken', '/docs/api/connect-claude']}
        />
        <div className="fade-up mt-10 rounded-[18px] border border-line bg-[#fbfaf8] p-2">
          <div className="rounded-xl bg-bg-soft px-3 pb-6 pt-7 min-[900px]:px-12 min-[900px]:pb-11 min-[900px]:pt-12">
            <McpMock sys={sys} />
          </div>
        </div>
        <p className="fade-up mt-3 rounded-[14px] border border-line bg-white px-[22px] py-[18px] text-[15px] leading-[1.55] text-ink-2">
          <strong className="font-semibold text-ink">Ärligt talat:</strong> {sys.honest}{' '}
          <Link href="/boka" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">Säg till om du behöver lager.</Link>
        </p>
      </Container>
    </section>
  )
}

/* ---------- price comparison ---------- */

const OURS = [
  'Fakturor i SEK, EUR och USD',
  'Lön, AGI och semesterskuld',
  'Årsredovisning K2 och K3',
  'Bankfiler och underlag in',
  'Moms och AGI klara att lämna in',
  'API, webhooks och MCP-server',
]

function Compare({ sys }: { sys: System }) {
  const c = sys.compare
  if (!c) return null
  return (
    <section id="jamforelsen" className="scroll-mt-20 pt-36 lg:pt-44">
      <Container>
        <SectionHead eyebrow="Priset" title="Ett bolag, två fakturor." side={c.example} link={['Räkna på era egna siffror', '/priskalkylator']} />

        {/* Side by side from 900 px, as theirs: their invoice, then ours with a soft lift. */}
        <div className="fade-up mt-10 grid gap-3 min-[900px]:grid-cols-2">
          <div className="flex flex-col rounded-[18px] border border-line bg-white">
            <div className="flex items-baseline justify-between gap-4 border-b border-[rgb(26_20_16/0.07)] px-[26px] pb-4 pt-[22px]">
              <span className="text-[16px] font-semibold">{sys.name}</span>
              <span className="text-right text-[13px] font-medium text-muted">{c.model}</span>
            </div>
            <ul className="flex-1 px-[26px] py-1.5">
              {c.lines.map(([name, detail, sum, per]) => (
                <li key={name} className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-0.5 border-b border-[rgb(26_20_16/0.06)] py-3 last:border-b-0">
                  <span>
                    <span className="block text-[14.5px]">{name}</span>
                    <span className="block text-[12.5px] text-muted">{detail}</span>
                  </span>
                  <span className="whitespace-nowrap text-right text-[14.5px] tabular-nums">
                    {sum} kr
                    {per && <span className="block text-[12px] text-muted">{per}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="border-t border-[rgb(26_20_16/0.07)] px-[26px] pb-[22px] pt-[18px]">
              <div className="flex items-baseline justify-between gap-4 text-[13.5px] tabular-nums text-muted">
                <span>Per månad, plus årsavgiften</span>
                <span className="text-right text-ink">{c.month} kr + {c.year} kr om året</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-4 text-[13.5px] text-muted">
                <span>Ett år</span>
                <span className="text-[clamp(1.6rem,1.2rem+1vw,2rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink tabular-nums">{c.yearTotal} kr</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col rounded-[18px] border border-line bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-28px_rgb(26_20_16/0.24)]">
            <div className="flex items-baseline justify-between gap-4 border-b border-[rgb(26_20_16/0.07)] px-[26px] pb-4 pt-[22px]">
              <span className="text-[16px] font-semibold">{BRAND.name}</span>
              <span className="text-right text-[13px] font-medium text-muted">Ett pris per bolag</span>
            </div>
            <ul className="flex-1 px-[26px] py-1.5">
              <li className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-0.5 border-b border-[rgb(26_20_16/0.06)] py-3">
                <span>
                  <span className="block text-[14.5px]">Ett bolag</span>
                  <span className="block text-[12.5px] text-muted">Hur många användare som helst</span>
                </span>
                <span className="whitespace-nowrap text-[14.5px] tabular-nums">199 kr</span>
              </li>
              {OURS.map((o) => (
                <li key={o} className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-0.5 border-b border-[rgb(26_20_16/0.06)] py-3 last:border-b-0">
                  <span className="text-[14.5px]">{o}</span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-[#1f7a51]">
                    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden><path d="M3.4 8.4l3 3L12.6 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Ingår
                  </span>
                </li>
              ))}
              {c.ours.peppol && (
                <li className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-0.5 py-3">
                  <span>
                    <span className="block text-[14.5px]">E-faktura via Peppol</span>
                    <span className="block text-[12.5px] text-muted">{PEPPOL_HERE ? 'Tillägg, eftersom exemplet skickar e-fakturor' : 'Exemplet skickar e-fakturor'}</span>
                  </span>
                  {PEPPOL_HERE ? (
                    <span className="whitespace-nowrap text-[14.5px] tabular-nums">49 kr</span>
                  ) : (
                    <span className="whitespace-nowrap text-[13px] text-muted">Finns inte här än</span>
                  )}
                </li>
              )}
            </ul>
            <div className="border-t border-[rgb(26_20_16/0.07)] px-[26px] pb-[22px] pt-[18px]">
              <div className="flex items-baseline justify-between gap-4 text-[13.5px] tabular-nums text-muted">
                <span>Per månad vid årsbetalning</span>
                <span className="text-right text-ink">{c.ours.month} kr, månadsvis {c.ours.monthly} kr</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-4 text-[13.5px] text-muted">
                <span>Ett år</span>
                <span className="text-[clamp(1.6rem,1.2rem+1vw,2rem)] font-medium leading-[1.1] tracking-[-0.025em] text-ink tabular-nums">{c.ours.year} kr</span>
              </div>
            </div>
          </div>
        </div>

        <div className="fade-up mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5 rounded-[18px] border border-line bg-[#fbfaf8] px-[26px] py-[22px]">
          <span className="flex items-center gap-2 text-[15px] font-medium before:h-2.5 before:w-2.5 before:rounded-[3px] before:bg-[#1f7a51]">Du sparar</span>
          <span className="text-[clamp(2rem,1.5rem+1.8vw,2.8rem)] font-medium leading-[1.05] tracking-[-0.025em] tabular-nums">{c.save} kr om året</span>
          {c.solo && (
            <p className="mt-1.5 basis-full text-[15px] leading-[1.5] text-muted">
              Driver du bolaget ensam och betalar bara dig själv lön: {c.solo.theirs} kr om året hos {sys.name} mot {c.solo.ours} kr här, alltså {c.solo.save} kr mindre.
            </p>
          )}
        </div>

        <div className="mt-4 max-w-[90ch] space-y-2 text-[12.5px] leading-[1.6] text-muted">
          {c.notes.map((n) => <p key={n}>{n}</p>)}
        </div>
      </Container>
    </section>
  )
}

/* ---------- the move ---------- */

function Move({ sys }: { sys: System }) {
  // Where the direct move is not here yet, the first step is the SIE4 way, in the app's words.
  const flows = sys.direct ? ['Verifikat', 'Fakturor', 'Kunder', 'Leverantörer', 'Huvudbok via SIE4'] : ['Verifikat', 'Kunder', 'Leverantörer', 'Huvudbok via SIE4']
  const steps = [
    sys.direct
      ? ['Koppla och hämta', `Logga in på ${sys.name} och ge oss tillgång, så hämtas kunder, leverantörer och fakturor. Huvudboken kommer via SIE.`]
      : ['Exportera och läs in', `Ta ut en SIE4-fil för varje år ur ${sys.name} och läs in den här, och kunder och leverantörer som filer. Flytten direkt från ${sys.name} finns inte här än.`],
    ['Stäm av', 'Gå igenom att allt finns på plats innan du säger upp det gamla systemet.'],
    ['Klart, utan kostnad', 'Importen kostar 0 kr.'],
  ]
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <SectionHead eyebrow="Flytten" title="Flytten i tre steg." />
        {/* As theirs: a light frame with the two systems as chips and what moves between them, left-aligned on a phone, in a row from 900 px */}
        <div
          className="fade-up mt-10 grid items-center gap-3.5 rounded-[18px] border border-line bg-[#fbfaf8] p-[22px] min-[900px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[900px]:gap-6 min-[900px]:px-7 min-[900px]:py-6"
          role="img"
          aria-label={`Verifikat, fakturor, kunder, leverantörer och huvudboken flyttar från ${sys.name} till ${BRAND.name}`}
        >
          <span aria-hidden className="inline-flex items-center gap-2.5 justify-self-start whitespace-nowrap rounded-xl border border-line bg-white px-4 py-2.5 text-[15px] font-semibold text-ink">
            {sys.name}
            <small className="text-[12.5px] font-normal text-muted">härifrån</small>
          </span>
          <ul aria-hidden className="m-0 flex list-none flex-wrap items-center gap-2 p-0 min-[900px]:justify-center">
            {flows.map((f) => (
              <li key={f} className="whitespace-nowrap rounded-full border border-line bg-white px-[11px] py-[5px] text-[13px] text-ink">{f}</li>
            ))}
            <li className="px-0.5 text-[13px] text-muted-2">→</li>
          </ul>
          <span aria-hidden className="inline-flex items-center gap-2.5 justify-self-start whitespace-nowrap rounded-xl border border-line bg-white px-4 py-2.5 text-[15px] font-semibold text-ink">
            <span className="grid h-[18px] w-[18px] place-items-center rounded-[4px] bg-ink text-[10px] font-semibold leading-none text-white">b</span>
            {BRAND.name}
          </span>
        </div>
        <ol className="fade-up mt-10 grid list-none gap-3 p-0 min-[720px]:grid-cols-2 min-[900px]:grid-cols-3">
          {steps.map(([a, b], i) => (
            <li key={a} className="flex flex-col rounded-[18px] border border-line bg-[#fbfaf8] px-7 pb-[26px] pt-7 lg:px-9 lg:pb-[30px] lg:pt-8">
              <span aria-hidden className="mb-[18px] grid h-7 w-7 place-items-center rounded-full border border-line bg-white text-[13px] font-medium tabular-nums text-ink">{i + 1}</span>
              <h3 className="serif m-0 text-[clamp(1.25rem,0.6vw+1rem,1.5rem)] leading-[1.2] text-ink">{a}</h3>
              <p className="mt-2.5 max-w-[46ch] text-[15.5px] leading-[1.55] text-muted">{b}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}

/* ---------- questions ---------- */

function Questions({ sys }: { sys: System }) {
  const qa = switchQuestions(sys.name)
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <SectionHead eyebrow="Frågor" title="Innan du byter." link={['Fler frågor och svar', '/faq']} />
        {/* A question and its answer on one row from 900 px, as theirs */}
        <ul className="mt-10 border-t border-line">
          {qa.map(([q, a]) => (
            <li key={q} className="grid gap-x-10 gap-y-1.5 border-b border-line py-[22px] min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <h3 className="text-[17px] font-semibold leading-[1.35] tracking-[-0.005em]">{q}</h3>
              <p className="max-w-[64ch] text-[15.5px] leading-[1.6] text-muted">{a}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* ---------- closing ---------- */

function Closing({ sys }: { sys: System }) {
  return (
    <section data-section-theme="dark" className="mt-[72px] bg-ink py-32 text-paper lg:mt-24 lg:py-40" aria-labelledby="slut-rubrik">
      <div className="fade-up site-container text-center">
        <h2 id="slut-rubrik" className="h-headline mx-auto max-w-[20ch]">Byt redan i dag.</h2>
        <p className="mx-auto mt-7 max-w-[52ch] text-[18px] leading-[1.65] text-panel-muted">
          Skapa ett konto, {sys.direct ? <>koppla {sys.name}</> : <>läs in SIE-filen från {sys.name}</>} och låt importen jobba. Vill du ha sällskap bokar du ett kort samtal, så gör vi flytten ihop.
        </p>
        <div className="mt-11 flex flex-wrap justify-center gap-3">
          <a href={appLink('/register')} className="btn-on-warm">
            <MailIcon />
            Kom igång gratis
            <Chevron />
          </a>
          <Link href={`/boka?fran=byt&system=${encodeURIComponent(sys.name.toLowerCase())}`} className="btn-ghost-dark">Boka ett samtal</Link>
        </div>
        <div className="mx-auto mt-14 max-w-[460px]">
          <ContactForm
            subject={`Flytt från ${sys.name}`}
            body={(email) => `Hej!\n\nJag vill flytta från ${sys.name} till ${BRAND.name}.\nNi når mig på ${email}.\n`}
            button="Hör av dig"
            note={`Skriv en rad, så återkommer vi med en plan för flytten från ditt ${sys.name}-konto.`}
          />
        </div>
      </div>
    </section>
  )
}

export function BytSystem({ sys }: { sys: System }) {
  return (
    <main>
      <Hero sys={sys} />
      <SwitchTo sys={sys} />
      <WithAi sys={sys} />
      <Compare sys={sys} />
      <Move sys={sys} />
      <Questions sys={sys} />
      <Closing sys={sys} />
    </main>
  )
}

export default function BytFortnox() {
  return <BytSystem sys={FORTNOX} />
}

export function BytBokio() {
  return <BytSystem sys={BOKIO} />
}

export function BytSpiris() {
  return <BytSystem sys={SPIRIS} />
}
