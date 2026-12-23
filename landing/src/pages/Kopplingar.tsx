import { useEffect, useRef, useState } from 'react'
import { Link, BRAND } from '../ui'
import { Glyph, GLYPH_BY_NAME, type ServiceName } from '../glyphs'
import { WriteToUs } from './contact'

/* ---------- data ---------- */

type Row = { title: string; text: string; items: ServiceName[]; more?: string; link?: [string, string] }

const BUILT_IN: Row[] = [
  {
    title: 'Bank',
    // What runs here today: statements read from a file, payments out as a payment file. The live
    // connection is not here yet, said in the app's words.
    text: 'Kontoutdragen läses in som fil och betalningarna går ut som betalfil. Bankkopplingen finns inte här än.',
    more: '+ många fler banker',
    items: ['SEB', 'Lunar', 'Swedbank', 'Handelsbanken', 'Nordea', 'Länsförsäkringar', 'Svea Bank', 'Danske Bank', 'Revolut', 'Northmill', 'Sparbankerna'],
  },
  {
    title: 'Företagskort',
    // Mynt's card export is read as a bank file here; the card connection that brings the receipt
    // along runs through a service that is not here, said in the app's words (launch.spend).
    text: 'Kortköpen läses in från kortets exportfil. Kopplingen för kortköp finns inte här än.',
    items: ['Mynt'],
  },
  {
    title: 'Butik och kassa',
    text: 'Ordrar, utbetalningar och avgifter från Shopify och WooCommerce kommer in i bokföringen. Stripe och Zettle finns inte här än.',
    items: ['Stripe', 'Shopify', 'WooCommerce', 'Zettle'],
  },
  {
    title: 'Underlag',
    text: 'Kvitton och fakturor laddar ni upp under Dokument › Inkorg, där de läses av. Inkorgsadressen, WhatsApp, Peppol, Gmail, Kivra och Billo finns inte här än.',
    items: ['E-post', 'WhatsApp', 'Peppol', 'Gmail', 'Kivra', 'Billo'],
  },
  {
    title: 'Myndigheter',
    text: 'Kopplingarna till Skatteverket, Bolagsverket och BankID finns inte här än. Till dess lämnar ni in på deras webbplatser, med underlaget härifrån.',
    items: ['Skatteverket', 'Bolagsverket', 'BankID', 'SCB'],
  },
  {
    title: 'Agenter',
    text: 'En och samma huvudbok, via API eller MCP.',
    link: ['Alla AI-assistenter som går att ansluta', '/ai-assistenter'],
    items: ['Claude', 'ChatGPT', 'Gemini', 'Codex', 'Claude Code', 'Er egen agent'],
  },
  {
    title: 'Säkerhetskopia och kalender',
    // The calendar feed runs here (Inställningar, a link to subscribe to); the cloud backup does not yet.
    text: 'Fristerna syns i er egen kalender. Drive och Dropbox finns inte här än, så kopian laddar ni ner under Bokföring › Exportera.',
    items: ['Google Drive', 'Dropbox', 'Er kalender'],
  },
  {
    title: 'Byta system',
    text: 'Från Bokio och Briox direkt, från andra system via SIE4, med historiken kvar.',
    link: ['Så går bytet från Fortnox till', '/byt/fortnox'],
    items: ['Fortnox', 'Spiris (Visma)', 'Bokio', 'Björn Lundén', 'Briox', 'SIE4'],
  },
]

const ASSISTANTS: ServiceName[] = [
  'Claude', 'ChatGPT', 'Gemini', 'Claude Code', 'Codex', 'Cursor', 'GitHub Copilot', 'Microsoft 365 Copilot',
  'Le Chat', 'Perplexity', 'Grok', 'Poke', 'Manus', 'OpenClaw', 'n8n',
]

type Group = 'alla' | 'inbyggt' | 'agenter' | 'community'
const GROUPS: [Group, string][] = [
  ['alla', 'Alla'],
  ['inbyggt', 'Inbyggt'],
  ['agenter', 'AI-agenter'],
  ['community', 'Community'],
]

/* ---------- sections ---------- */

function Chip({ name }: { name: ServiceName }) {
  return (
    <li className="inline-flex h-9 min-w-0 max-w-full items-center gap-2 rounded-lg bg-white pl-1.5 pr-3 shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)]">
      <Glyph name={GLYPH_BY_NAME[name]} size={24} radius={6} />
      <span className="whitespace-nowrap text-[14px] leading-[1.3] text-[#17140f]">{name}</span>
    </li>
  )
}

function GroupHead({ id, title, text }: { id: string; title: string; text: string }) {
  return (
    <div className="grid items-baseline gap-x-12 gap-y-2.5 px-5 pb-9 pt-11 min-[900px]:grid-cols-[minmax(0,320px)_minmax(0,1fr)] min-[900px]:px-10">
      <h2 id={id} className="h-headline text-balance text-ink">{title}</h2>
      <p className="max-w-[52ch] text-[16px] leading-[1.55] text-ink-2">{text}</p>
    </div>
  )
}

function BuiltIn() {
  return (
    <section data-group="inbyggt" className="scroll-mt-[150px] border-t border-line">
      <GroupHead id="g-inbyggt" title="Inbyggt." text="Det som kommer in går till samma huvudbok, och agenterna når allt genom samma API." />
      <div className="px-5 pb-3 min-[900px]:px-10">
        <ul className="border-t border-line">
          {BUILT_IN.map((r) => (
            <li key={r.title} className="grid gap-[18px] border-b border-line py-[26px] last:border-b-0 min-[900px]:grid-cols-[minmax(0,320px)_minmax(0,1fr)] min-[900px]:gap-x-12 min-[900px]:gap-y-4">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold leading-[1.3] tracking-[-0.006em] text-[#17140f]">{r.title}</p>
                <p className="mt-1 max-w-[34ch] text-pretty text-[14px] leading-[1.5] text-muted">{r.text}</p>
                {r.link && (
                  <Link href={r.link[1]} className="tap mt-2.5 inline-block text-[13.5px] text-ink underline decoration-[rgb(26_20_16/0.25)] underline-offset-[3px] hover:decoration-ink">
                    {r.link[0]}
                  </Link>
                )}
              </div>
              <div className="min-w-0">
                <ul className="flex min-w-0 flex-wrap content-start gap-1.5 min-[900px]:gap-2" aria-label={r.title}>
                  {r.items.map((t) => <Chip key={t} name={t} />)}
                </ul>
                {r.more && <p className="mt-[18px] text-[14px] leading-[1.6] text-muted">{r.more}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Assistants() {
  return (
    <section data-group="agenter" className="scroll-mt-[150px] border-t border-line">
      <GroupHead id="g-agenter" title="AI-agenter." text={`Assistenterna som går att koppla till ${BRAND.name} via MCP.`} />
      <div className="px-5 pb-11 min-[900px]:px-10">
        <ul className="flex flex-wrap gap-2">
          {ASSISTANTS.map((t) => <Chip key={t} name={t} />)}
          <li>
            <Link
              href="/ai-assistenter"
              className="tap press inline-flex h-9 items-center rounded-lg px-3 text-[14px] text-ink-2 shadow-[inset_0_0_0_1px_rgb(26_20_16/0.1)] transition-[box-shadow,color] hover:text-[#17140f] hover:shadow-[inset_0_0_0_1px_rgb(26_20_16/0.18)]"
            >
              Alla AI-assistenter som kan anslutas
            </Link>
          </li>
        </ul>
      </div>
    </section>
  )
}

function CommunityGroup() {
  return (
    <section data-group="community" className="scroll-mt-[150px] border-t border-line">
      <GroupHead id="g-andra" title="Community." text="API:t och MCP-servern är öppna. Vem som helst kan bygga vidare på dem." />
      <div className="grid gap-px border-t border-line bg-line min-[720px]:grid-cols-2">
        <div className="flex min-h-[248px] flex-col bg-paper px-7 pb-6 pt-7">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white font-mono text-[14px] text-muted shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_2px_0_rgb(28_24_18/0.05)]">{'{ }'}</span>
          <p className="mt-[22px] text-[18px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#17140f]">Här visas det andra bygger.</p>
          <p className="mt-2.5 max-w-[52ch] text-[15px] leading-[1.55] text-ink-2">
            Tjänster och appar som kopplar mot {BRAND.name} listas här. Inget är upplagt än.
          </p>
        </div>
        <div className="flex min-h-[248px] flex-col bg-[repeating-linear-gradient(-45deg,transparent_0_7px,rgb(28_24_18/0.025)_7px_8px)] bg-paper px-7 pb-6 pt-7">
          <p className="text-[18px] font-semibold leading-[1.2] tracking-[-0.01em] text-[#17140f]">Har ni byggt något?</p>
          <p className="mt-2.5 max-w-[44ch] text-[15px] leading-[1.55] text-ink-2">Säg vad det gör och var vi hittar det, så listar vi det här.</p>
          {/* As theirs: a small button that opens the form in place, and a quiet link to the docs. */}
          <WriteToUs
            button="Berätta för oss"
            source="koppling"
            subject={`Vi har byggt något på ${BRAND.name}`}
            textLabel="Vad har ni byggt, eller vad planerar ni?"
            textPlaceholder="Vad kopplingen gör, och för vilka"
            rowClassName="mt-auto gap-x-4 gap-y-2.5 pt-[18px]"
            secondary={
              <Link href="/docs/api" className="tap text-[13.5px] text-ink underline decoration-[rgb(28_24_18/0.25)] underline-offset-[3px] transition-[text-decoration-color] hover:decoration-[rgb(28_24_18/0.6)]">
                API-dokumentationen
              </Link>
            }
          />
        </div>
      </div>
    </section>
  )
}

/* ---------- page ---------- */

export default function Kopplingar() {
  const [active, setActive] = useState<Group>('alla')
  const frame = useRef<HTMLDivElement>(null)

  // The tabs jump to a group, and follow along as the page scrolls.
  useEffect(() => {
    const root = frame.current
    if (!root) return
    const groups = Array.from(root.querySelectorAll<HTMLElement>('[data-group]'))
    const onScroll = () => {
      const line = 160
      let cur: Group = 'alla'
      for (const g of groups) if (g.getBoundingClientRect().top <= line) cur = g.dataset.group as Group
      if (root.getBoundingClientRect().top > 0) cur = 'alla'
      setActive(cur)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function jump(g: Group) {
    const root = frame.current
    if (!root) return
    const el = g === 'alla' ? root : root.querySelector<HTMLElement>(`[data-group="${g}"]`)
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY - (g === 'alla' ? 84 : 140)
    window.scrollTo({ top: y, behavior: 'smooth' })
  }

  return (
    <main className="pb-[120px]">
      <section className="site-container pb-12 pt-16 text-center min-[900px]:pt-24">
        <h1 id="kopplingar-head" className="fade-up fade-d1 h-display-xxl mx-auto max-w-[17ch] text-balance text-ink">
          Kopplat till verktygen ni redan har.
        </h1>
        <p className="fade-up fade-d2 mx-auto mt-[22px] max-w-[48ch] text-[18px] leading-[1.6] text-ink-2">
          Det vi byggt in själva, och det som kopplas på via vårt öppna API.
        </p>
      </section>

      <div className="site-container">
        <div ref={frame} className="rounded-[18px] border border-line [overflow:clip]">
          <div className="pointer-events-none sticky top-[78px] z-30 flex justify-center py-5">
            <div className="pointer-events-auto max-w-[calc(100vw-48px)] rounded-lg bg-[rgb(236_234_231/0.82)] p-0.5 shadow-[0_0_0_0.5px_rgb(28_24_18/0.06)] backdrop-blur-[20px] backdrop-saturate-[1.8]">
              {/* The strip scrolls sideways, which clips its chips' 40 px touch area (.tap) to their 32 px: on a
                  touch screen it reaches 4 px past them on both sides and takes the room back with margins.
                  Below 390 px the tabs' sides narrow, so all four fit down to 320 px and none is cut at the edge. */}
              <nav aria-label="Hoppa till en grupp av kopplingar" className="flex gap-0.5 overflow-x-auto [scrollbar-width:none] pointer-coarse:-my-1 pointer-coarse:py-1">
                {GROUPS.map(([g, label]) => (
                  <button
                    key={g}
                    type="button"
                    aria-current={active === g ? 'true' : undefined}
                    onClick={() => jump(g)}
                    className={`tap press ring-ui h-8 flex-none whitespace-nowrap rounded-md px-3.5 max-[389px]:px-2.5 max-[339px]:px-1.5 text-[13.5px] font-medium transition-[color,background-color,box-shadow] duration-150 ${
                      active === g
                        ? 'bg-white text-[#17140f] shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)]'
                        : 'text-muted hover:text-[#17140f]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </nav>
            </div>
          </div>
          <BuiltIn />
          <Assistants />
          <CommunityGroup />
        </div>
      </div>
    </main>
  )
}
