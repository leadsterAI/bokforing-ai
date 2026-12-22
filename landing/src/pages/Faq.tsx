import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, BRAND, appLink, Container, useLead, LEAD_FAILED } from '../ui'
import { Chevron } from './contact'
import { useKept } from '../keepState'

type Group = { id: string; title: string; items: [string, ReactNode][] }

const linkCls = 'text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent'

const GROUPS: Group[] = [
  {
    id: 'bank',
    title: 'Bank',
    items: [
      ['Hämtas bankraderna automatiskt?', 'Inte än. Bankkopplingen finns inte här än, så till dess läser ni in kontoutdrag som fil.'],
      ['Matchas bankraderna mot fakturorna?', 'Ja. En osäker match väntar på er granskning i stället för att bokföras.'],
      ['Fungerar det med flera bankkonton?', 'Ja. Kontona stäms av vart och ett för sig.'],
      ['Klarar systemet valutakonton?', 'Ja. Kurserna hämtas från Riksbanken.'],
      ['Kan jag lägga in egna regler?', 'Ja. Regler på motpart, belopp eller text. Agenten lär sig också hur ni brukar bokföra.'],
      ['Kommer ordrarna från webbutiken in?', 'Ja. Från Shopify och WooCommerce, per butik och betalsätt. Zettle finns inte här än.'],
    ],
  },
  {
    id: 'leverantorsfakturor',
    title: 'Leverantörsfakturor',
    items: [
      ['Tolkas fakturan automatiskt?', 'Inte än. Automatisk avläsning finns inte här än, så till dess fyller ni i fälten själva, eller låter er egen agent läsa fakturan.'],
      ['Föreslår systemet konto och moms?', 'Ja, utifrån hur ni har bokfört samma leverantör tidigare.'],
      ['Hanteras periodiseringar?', 'Ja. De föreslås utifrån fakturan och bokförs när det är dags.'],
      ['Fungerar utländska leverantörer och omvänd moms?', 'Ja. Momsnumret kontrolleras mot VIES, och rätt rutor fylls i.'],
      ['Kan jag skicka in ett kvitto med mobilen?', 'Ja. Fota kvittot och ladda upp det under Dokument › Inkorg, direkt i mobilen. Kopplingen till WhatsApp finns inte här än.'],
      ['Kan systemet hitta kvitton som jag har glömt?', 'Det visar vilka köp som saknar kvitto, under Saknar underlag. Att leta i Gmail finns inte här än.'],
      ['Går det att betala leverantörsfakturor härifrån?', 'Ja, med en betalfil som ni laddar upp och signerar i banken. Att betala direkt via banken härifrån finns inte här än.'],
    ],
  },
  {
    id: 'kundfakturor',
    title: 'Kundfakturor',
    items: [
      ['Kan jag ha återkommande fakturor?', 'Ja. Varje kund kan få ett schema som sköter sig självt.'],
      ['Går fakturorna iväg av sig själva?', 'Inte än. E-postutskick finns inte här än, så till dess laddar ni ner pdf:en, skickar den själva och väljer Markera som skickad.'],
      ['Kan fakturan skrivas på engelska?', 'Ja. Välj engelska på kunden, så blir både fakturan och mejlet på engelska.'],
      ['Går det att fakturera i euro?', 'Ja. Nio valutor, bland dem EUR, USD och GBP, med Riksbankens kurser.'],
      ['Bokförs betalningen när pengarna kommer in?', 'Ja. Bankraden prickas av mot fakturan.'],
      ['Kan kunden betala med Swish eller kort?', 'Med Swish, genom en QR-kod på fakturan. Kort via Stripe finns inte här än.'],
      [
        'Klarar ni e-faktura via Peppol?',
        'Inte än. E-faktura via Peppol finns inte här än, så till dess skickar och tar ni emot fakturor som pdf.',
      ],
    ],
  },
  {
    id: 'skattekonto',
    title: 'Skattekonto',
    items: [
      ['Läses skattekontot in från Skatteverket?', 'Inte än. Kopplingen till Skatteverket finns inte här än, så till dess läser ni in ett kontoutdrag från skattekontot som fil.'],
      ['Kan jag deklarera moms och AGI här?', 'Deklarationerna tas fram ur bokföringen här. Kopplingen till Skatteverket finns inte här än, så till dess lämnar ni in moms och AGI på Skatteverkets webbplats, med underlaget härifrån.'],
      ['Kan jag betala till skattekontot?', 'Inte härifrån än, eftersom bankkopplingen inte finns här än. Till dess betalar ni till skattekontot från banken.'],
      ['Får jag veta om något inte stämmer?', 'Ja. Skattekontot jämförs med huvudboken, och systemet säger till om något skiljer.'],
    ],
  },
  {
    id: 'bokslut',
    title: 'Bokslut',
    items: [
      ['Kan jag göra årsredovisningen här?', 'Ja, enligt K2, med noter och fastställelseintyg som ni skriver under på papper. Signering med BankID finns inte här än, och K3 blir än så länge ett granskningsutkast.'],
      ['Kan jag ta fram INK2 och SRU-filer?', 'Ja, båda.'],
      ['Finns ett anläggningsregister med avskrivningar?', 'Ja. Årets avskrivningar föreslås per tillgång.'],
      ['Får revisorn allt som behövs?', 'Ja. Hela arkivet med underlagen och loggen över vem som gjort vad.'],
      ['Föreslår AI:n bokslutsposter?', 'Ja. Periodiseringar, avskrivningar och bokslutsdispositioner.'],
      [
        'Kan jag skicka årsredovisningen direkt till Bolagsverket?',
        'Inte än. Kopplingen till Bolagsverket finns inte här än, så till dess tar du fram årsredovisningen här och lämnar in den på papper.',
      ],
    ],
  },
  {
    id: 'bolaget',
    title: 'Bolaget',
    items: [
      ['Kan jag föra aktiebok, styrelse och verkliga huvudmän här?', 'Ja, för aktiebolag. Aktieboken går att ta ut som PDF, med hela historiken.'],
      ['Går det att hålla stämmor och styrelsemöten här?', 'Ja, med dagordning och protokoll, som ni skriver under på papper. Signering med BankID finns inte här än.'],
      ['Blir utdelningen bokförd?', 'Ja. Stämmans beslut blir verifikat, per ägare efter aktieboken, med KU31.'],
      ['Finns K10?', 'Ja. Underlaget per delägare räknas fram ur aktieboken, utdelningarna och lönerna, från inkomstår 2026. SRU-filen läser du sedan in i din egen deklaration.'],
      ['Syns mina bolag som en koncern?', 'Ja. En karta visar bolagen och vem som äger vad, ur aktieboken och det ni lägger till. Uppgifter ur offentliga register finns inte här än. En byrå ser kartan i varje klients bolag.'],
    ],
  },
  {
    id: 'ai',
    title: 'AI',
    items: [
      [
        'Var lagras vår data?',
        <>
          Vilka underbiträden vi anlitar, och var de finns, står i{' '}
          <a href={appLink('/dpa')} className={linkCls}>personuppgiftsbiträdesavtalet</a>. Vill ni hellre ha allt på egen server går det också, eftersom koden är öppen.
        </>,
      ],
      ['Lär den sig hur just vårt bolag bokför?', 'Ja. Den utgår från er egen historik, och ingen annans.'],
      ['Kan jag säga hur den ska bokföra?', 'Ja. Du skriver instruktionerna och ser vad den kan om bolaget.'],
      [
        'Bokförs bara det jag har godkänt?',
        'Ja, tills du lägger in en regel för automatisk bokföring. Då bokför agenten själv inom regeln, och du ser allt den har gjort.',
      ],
      ['Hittar den fel och underlag som saknas?', 'Ja. Momsfel, dubbelbetalningar och saknade underlag flaggas.'],
    ],
  },
  {
    id: 'api',
    title: 'API och automation',
    items: [
      ['Har ni ett öppet API?', 'Ja. Över 500 endpoints, beskrivna i OpenAPI 3.1. All kod är öppen.'],
      ['Finns webhooks?', 'Ja, för 41 slags händelser. De signeras och skickas igen vid fel.'],
      ['Finns en MCP-server?', 'Ja. Över 200 verktyg, så att en agent kan arbeta direkt i bokföringen.'],
      ['Kan jag bygga egna agenter på det?', 'Ja. Det är precis vad det är byggt för.'],
      ['Lär sig en kodagent API:t snabbt?', 'Ja. Med ett enda kommando får agenten hela API:t som en skill. Det finns också ett plugin för Claude Code.'],
      ['Stöds n8n, Zapier och Make?', 'Ja, genom deras noder för HTTP och webhooks.'],
    ],
  },
  {
    id: 'byra',
    title: 'Byrå och white label',
    items: [
      ['Går det under vårt eget varumärke?', 'Ja. Med egen domän, egen logga och egna färger.'],
      [
        'Vad kostar det?',
        <>
          199 kr per löpande klient och månad, och white label ingår. Årskunder utan bankkoppling kostar ingenting, och det finns ingen minsta mängd klienter. I
          programmet AI-native byrå, från 20 klienter, är priset halverat till 99 kr per löpande klient de första 12 månaderna. Användare kostar inget extra, och klienten
          betalar ingenting för att komma åt sin egen bokföring. <Link href="/priser" className={linkCls}>Alla priser</Link>
        </>,
      ],
      ['Väljer jag själv mina priser?', 'Ja. Ni fakturerar era kunder, och vi fakturerar er.'],
      ['Är det min data?', 'Ja. Ni äger datan, och vi är personuppgiftsbiträde.'],
      ['Går det att exportera allt?', 'Ja. SIE4 och hela arkivet, när som helst och utan kostnad.'],
    ],
  },
]

const EXAMPLES = [
  'Kan jag flytta bokföringen från mitt gamla system?',
  'Vad kostar det för en byrå med 30 klienter?',
  'Kan jag bygga en egen app ovanpå API:t?',
]

function AskForm() {
  const [question, setQuestion] = useKept('faq:fråga', '')
  const [email, setEmail] = useKept('faq:e-post', '')
  const [status, setStatus] = useState('')
  const lead = useLead('faq')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (question.trim().length < 5) {
      setStatus('Skriv din fråga först.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setStatus('Skriv en e-postadress som vi kan svara till.')
      return
    }
    setStatus('')
    lead.send({ email, subject: 'Fråga från webbplatsen', message: `${question.trim()}\n\nSvara till: ${email.trim()}` })
  }

  const card = 'rounded-[20px] border border-line bg-paper p-6 shadow-[0_1px_0_0_rgb(15_16_17/0.02),0_12px_32px_-16px_rgb(15_16_17/0.1)] md:p-8'
  if (lead.state === 'mailed') {
    return (
      <div role="status" className={`${card} rise`}>
        <p className="text-[13px] font-medium tracking-[-0.005em] text-muted">Tack</p>
        <p className="mt-3 text-[19px] leading-[1.45] text-ink">Frågan ligger i ett mejl till {BRAND.email}.</p>
        <p className="mt-2 max-w-[52ch] text-[15px] leading-[1.55] text-muted">
          Skicka det från ditt mejlprogram, så svarar vi till {email.trim()}. Öppnades inget mejl? Skriv direkt till{' '}
          <a href={`mailto:${BRAND.emailHref}`} className="text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{BRAND.email}</a>.
        </p>
        <button
          type="button"
          onClick={() => {
            setQuestion('')
            lead.reset()
          }}
          className="press ring-ui mt-6 inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
        >
          Ställ en fråga till
        </button>
      </div>
    )
  }

  return (
    <div className={card}>
      <form onSubmit={submit} noValidate>
        <label className="block">
          <span className="text-[13px] font-medium tracking-[-0.005em] text-muted">Din fråga</span>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={lead.locked}
            rows={3}
            placeholder="Fråga vad du vill om systemet."
            className="mt-3 w-full resize-none rounded-[16px] border border-line bg-bg-soft px-5 py-4 text-[17px] leading-[1.5] text-ink outline-none transition-colors placeholder:text-muted-2 focus:border-ink disabled:opacity-60"
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          {EXAMPLES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuestion(q)}
              disabled={lead.locked}
              className="tap press rounded-md bg-white px-3 py-2 text-left text-[13px] leading-[1.35] text-ink-2 shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:text-ink hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="block flex-1">
            <span className="text-[13px] font-medium text-muted">Vart skickar vi svaret?</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={lead.locked}
              placeholder="namn@foretag.se"
              className="mt-2 h-11 w-full rounded-lg bg-white px-3.5 text-ink shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] outline-none transition-colors placeholder:text-muted-2 focus:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07),0_0_0_3px_rgb(0_92_224/0.15)] disabled:opacity-60"
            />
          </label>
          <button
            type="submit"
            disabled={lead.locked}
            className="press ring-ui inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {lead.label('Skicka frågan')}
            <svg className="pil pil-hoger" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 5.5 15.5 12 9 18.5" /></svg>
          </button>
        </div>
        <p className="mt-4 min-h-[16px] text-[13px] text-muted-2" aria-live="polite">
          {status || (lead.state === 'sent' ? `Tack. Svaret kommer till ${email.trim()}.` : lead.state === 'failed' ? LEAD_FAILED : '')}
        </p>
      </form>
    </div>
  )
}

export default function Faq() {
  return (
    <main>
      <section className="pb-16 pt-12 md:pb-20 md:pt-16 lg:pt-24">
        <Container>
          <div className="grid grid-cols-1 items-start gap-x-12 gap-y-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h1 className="serif mt-5 max-w-[14ch] h-display-xxl text-balance">Fråga oss om allt.</h1>
              <p className="mt-7 max-w-[44ch] text-[18px] leading-[1.55] text-muted">Hittar du inte svaret här? Skriv frågan, så svarar vi.</p>
            </div>
            <div className="lg:col-span-7">
              <AskForm />
            </div>
          </div>
          {/* 20 px between wrapped rows on a touch screen: each link's 40 px area (.tap) needs 17 above and below its 23 px line. */}
          <nav aria-label="Innehåll" className="mt-16 flex flex-wrap gap-x-8 gap-y-4 border-t border-line pt-8 pointer-coarse:gap-y-5">
            {GROUPS.map((g) => (
              <a key={g.id} href={`#${g.id}`} className="tap text-[15px] text-ink transition-colors hover:text-[#2563eb]">
                {g.title}
              </a>
            ))}
            <a href="#harnast" className="tap text-[15px] text-[#1d4ed8] transition-colors hover:text-[#1e3a8a]">Härnäst</a>
          </nav>
        </Container>
      </section>

      {GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="scroll-mt-24 py-12 md:py-16">
          <Container>
            <h2 className="h-headline max-w-[20ch] text-ink">{g.title}</h2>
            <ul className="mt-10 border-t border-line">
              {g.items.map(([q, a]) => (
                <li key={q} className="grid grid-cols-1 items-baseline gap-x-10 gap-y-2 border-b border-line py-6 lg:grid-cols-12">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2 lg:col-span-5">
                    <h3 className="serif max-w-[32ch] text-[17px] leading-[1.05] tracking-[-0.01em] text-ink">{q}</h3>
                  </div>
                  <p className="max-w-[60ch] text-[15.5px] leading-[1.6] text-muted lg:col-span-7">{a}</p>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ))}

      <section id="harnast" className="scroll-mt-24 pb-20 pt-12 md:pb-28 md:pt-16">
        <Container>
          {/* Heading left, the line on the right from 900 px, as their section heads */}
          <div className="min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16">
            <h2 className="h-headline max-w-[20ch] text-ink">Härnäst</h2>
            <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-muted min-[900px]:mt-0">Vi lovar inga datum i förväg. Men koden är öppen, så det går att följa arbetet.</p>
          </div>
          {/* 40 px lines on a touch screen: at 360 the two links wrap, and each keeps its own 40 px (.tap). */}
          <p className="mt-8 text-[14px] text-muted pointer-coarse:leading-10">
            <Link href="/community" className={`${linkCls} tap whitespace-nowrap`}>Följ arbetet i communityt</Link>
            <span className="mx-2 opacity-40">·</span>
            <Link href="/blog" className={`${linkCls} tap whitespace-nowrap`}>Läs utvecklarbloggen</Link>
          </p>
        </Container>
      </section>

      <section data-section-theme="dark" className="bg-ink text-paper">
        <div className="site-container py-20 md:py-[120px] lg:py-40">
          <h2 className="h-display-xl mt-5 max-w-[20ch] text-balance">Resten löser vi på ett samtal.</h2>
          <p className="mt-7 max-w-[54ch] text-[17px] leading-[1.6] text-panel-muted">En kvart med delad skärm, gärna med er egen bokföring.</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/boka?fran=faq" className="btn-on-warm">
              Boka ett samtal
              <Chevron />
            </Link>
          </div>
          <p className="mt-8 text-[14px] text-[#b8b4ab]">
            Hellre läsa kod?{' '}
            <Link href="/docs/api" className="text-paper underline underline-offset-4 transition-opacity duration-150 hover:opacity-70">API-docs</Link>
            <span className="mx-2 opacity-40">·</span>
            <Link href="/utvecklare" className="text-paper underline underline-offset-4 transition-opacity duration-150 hover:opacity-70">För utvecklare</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
