import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link, appLink, StartButton, GhostButton, Container, Faq, FinalCta } from '../ui'
import { Glyph, GLYPH_BY_NAME, type ServiceName } from '../glyphs'
import { Chevron } from './contact'
import { useKept } from '../keepState'
import '../styles/priser.css'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Val = boolean | string | { v: string; note?: string }
/** `notHere` is a short line under the name when the service cannot run here yet (the app's "Finns inte här än"). */
type Feature = { name: string; desc?: string; notHere?: string; cells: Val[] }
/** `note` is a line of small print in the table, under the group's last row. */
type Group = { title: string; rows: Feature[]; note?: string }
type Plan = {
  name: string
  short: string
  price: string
  unit?: string
  billing?: ReactNode
  tagline?: string
  badge?: string
  tag?: string
  cta: { label: string; href: string; kind: 'start' | 'ghost'; icon?: keyof typeof CTA_ICONS }
}
type TopRow = { label: ReactNode; cells: ReactNode[] }

/** Small icons before a plan button's label, 13 px as on theirs. */
const CTA_ICONS = {
  spark: (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M9.4 1.4 3 9.2h4.3l-.7 5.4L13 6.8H8.7z" />
    </svg>
  ),
  calendar: (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="3.4" width="12" height="10.6" rx="1.5" />
      <path d="M2 6.7h12M5.4 2v2.8M10.6 2v2.8" />
    </svg>
  ),
}

const all = (n: number): Val[] => Array.from({ length: n }, () => true)

/** As the app says on its own plan card: what is sold but cannot run here yet keeps its row, with this line. */
const NOT_HERE = 'Finns inte här än'
/** Where the figures are made here but the filing is done on Skatteverket's or Bolagsverket's own site. */
const FILING_NOT_HERE = 'Inlämningen finns inte här än'
const BANK_NOTE = 'Bankkopplingen finns inte här än. Till dess läser ni in kontoutdrag som fil.'
const PEPPOL_IN_NOTE = 'E-faktura via Peppol finns inte här än. Till dess tar ni emot leverantörsfakturor som pdf och laddar upp dem under Dokument › Inkorg.'
const PEPPOL_OUT_NOTE = 'E-faktura via Peppol finns inte här än. Till dess skickar ni fakturan som pdf.'
const BANKID_LOGIN_NOTE = 'Inloggning med BankID finns inte här än. Till dess loggar ni in med e-post och lösenord, med tvåstegsverifiering om ni vill.'

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

const COMPANY_PLANS: Plan[] = [
  {
    name: 'Open',
    short: '0 kr',
    price: '0',
    unit: 'kr',
    tagline: 'För er som bokför själva',
    cta: { label: 'Kom igång', href: appLink('/register'), kind: 'ghost' },
  },
  {
    name: 'Auto',
    short: '199 kr/mån',
    price: '199',
    unit: 'kr/mån',
    badge: 'Vårt förslag',
    billing: (
      <>
        betalas för ett år i taget
        <br />
        <span className="tabular-nums">249</span> kr/mån om ni betalar varje månad
      </>
    ),
    cta: { label: '30 dagar gratis', href: appLink('/register'), kind: 'start', icon: 'spark' },
  },
  {
    name: 'Bolag',
    short: 'Offert',
    price: 'Offert',
    tagline: 'För större bolag och koncerner',
    cta: { label: 'Boka ett samtal', href: '/boka', kind: 'ghost', icon: 'calendar' },
  },
]

/** An item is its text, or its text and a note under it (what cannot run here yet). */
function KeyList({ intro, items, center = false, blue = false }: { intro?: string; items: (string | [string, string])[]; center?: boolean; blue?: boolean }) {
  return (
    <div>
      {intro && <p className={`mb-3 text-[12.5px] leading-[1.4] text-muted ${center ? 'text-center' : ''}`}>{intro}</p>}
      <ul className="space-y-2">
        {items.map((it) => {
          const [text, note] = typeof it === 'string' ? [it] : it
          return (
            <li key={text} className="flex items-start gap-2 text-[13px] leading-[1.4]">
              {/* The agency plans tick their key list in blue, the company plans in ink, as theirs. */}
              <span aria-hidden className={`mt-[2px] text-[13px] leading-none ${blue ? 'text-[#2563eb]' : 'text-ink'}`}>✓</span>
              <span>
                {text}
                {note && <span className="mt-0.5 block text-[12px] font-medium leading-[1.35] text-muted">{note}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Service tiles on white discs that overlap a little, the first one on top. The name shows on hover. */
/** `extra` are short lines under the tiles, as theirs (what is reached besides the services shown). */
function Marks({ items, extra = [] }: { items: ServiceName[]; extra?: string[] }) {
  return (
    <div>
      <ul className="flex flex-wrap items-center justify-center gap-y-1.5 pl-2.5">
        {items.map((label, i) => (
          <li key={label} className="group relative -ml-2.5 hover:z-40!" style={{ zIndex: items.length - i }}>
            <span role="img" aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-full bg-white ring-2 ring-paper">
              <Glyph name={GLYPH_BY_NAME[label]} size={24} radius={6} />
            </span>
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 whitespace-nowrap rounded-[10px] border border-line bg-paper px-2.5 py-1.5 text-[12px] leading-none text-muted opacity-0 shadow-[0_1px_0_rgb(15_16_17/0.04),0_24px_60px_-24px_rgb(15_16_17/0.22)] transition-opacity duration-150 group-hover:opacity-100"
            >
              {label}
            </span>
          </li>
        ))}
      </ul>
      {extra.map((line, i) => (
        <p key={line} className={`text-center text-[11.5px] text-muted ${i === 0 ? 'mt-2' : 'mt-1.5 leading-[1.45]'}`}>
          {line}
        </p>
      ))}
    </div>
  )
}

const AGENTS: ServiceName[] = ['Claude', 'Claude Code', 'ChatGPT', 'Codex', 'Grok']

const COMPANY_TOP: TopRow[] = [
  {
    label: 'Det viktigaste',
    cells: [
      <KeyList key="o" items={['Dubbel bokföring enligt BAS 2026', 'Fakturering', 'Lönekörningar', 'API och MCP', ['Inloggning med BankID', NOT_HERE], 'Community']} />,
      <KeyList
        key="a"
        center
        intro="Allt i Open, och:"
        items={[['Bankkoppling via PSD2', NOT_HERE], ['Betala via banken', NOT_HERE], 'AI-kontering med motivering', ['Kvittojakten', NOT_HERE], ['Momsdeklarationen', FILING_NOT_HERE], ['Prioriterad support', NOT_HERE]]}
      />,
      <KeyList
        key="b"
        center
        intro="Allt i Auto, och:"
        items={['Avtal och villkor som passar er', 'Koncerner och flera bolag i ett avtal', 'Volymer efter behov', 'Hjälp med flytten och egna kopplingar']}
      />,
    ],
  },
  {
    label: 'Agenter',
    cells: [<Marks key="1" items={AGENTS} />, <Marks key="2" items={AGENTS} />, <Marks key="3" items={AGENTS} />],
  },
  {
    label: (
      <>
        <span className="block">Kopplingar</span>
        <Link href="/kopplingar" className="tap mt-1.5 inline-flex items-center gap-1 text-[12.5px] text-muted underline underline-offset-[3px] hover:text-ink">
          Alla kopplingar
          <Chevron />
        </Link>
      </>
    ),
    cells: [
      <p key="1" className="text-center text-[12.5px] leading-[1.45] text-muted">Google Drive, Dropbox, BankID, Kivra och Billo finns inte här än</p>,
      <Marks
        key="2"
        items={['Shopify', 'WooCommerce']}
        extra={['Banken, Skatteverket, Stripe, Zettle, Gmail, Kivra, Billo och WhatsApp finns inte här än']}
      />,
      <p key="3" className="text-[12.5px] leading-[1.45] text-muted">Allt i Auto</p>,
    ],
  },
]

const COMPANY_GROUPS: Group[] = [
  {
    title: 'Bokföring',
    rows: [
      { name: 'Dubbel bokföring enligt BAS 2026', cells: all(3) },
      { name: 'Periodiseringar', desc: 'Delas upp över perioderna och löses upp av sig själva.', cells: all(3) },
      { name: 'Luckor i verifikatserien', desc: 'Hopp i numreringen visas med en förklaring, inte bara som en varning.', cells: all(3) },
      { name: 'Omvärdering av valuta', cells: all(3) },
      { name: 'Över 20 rapporter', desc: 'Balans, resultat, huvudbok, kassaflöde och åldersanalys.', cells: all(3) },
      { name: 'AI-kontering med motivering', desc: 'Konto, källa och hur säker den är, på varje rad.', cells: [false, true, true] },
    ],
  },
  {
    title: 'Fakturering',
    rows: [
      {
        name: 'Fakturering',
        desc: 'E-postutskick finns inte här än. Till dess laddar ni ner pdf:en, skickar den själva och väljer Markera som skickad.',
        notHere: 'E-postutskick finns inte här än',
        cells: [{ v: '25 mejl i månaden', note: 'Fakturor, påminnelser och lönebesked delar på mejlen. Efter det laddar ni ner PDF:en och skickar den själva. Auto har ingen gräns.' }, true, true],
      },
      { name: 'Offerter', desc: 'Blir en faktura när kunden säger ja.', cells: all(3) },
      { name: 'Proformafaktura och följesedel', desc: 'Proforman blir en riktig faktura när kunden godkänner den.', cells: all(3) },
      {
        name: 'Ta emot e-faktura via Peppol',
        desc: PEPPOL_IN_NOTE,
        notHere: NOT_HERE,
        cells: [false, { v: 'Tillägg', note: 'Ingår i Peppol-tillägget, 49 kr/mån.' }, { v: 'Tillägg', note: 'Ingår i Peppol-tillägget, 49 kr/mån.' }],
      },
      {
        name: 'Skicka e-faktura via Peppol',
        desc: PEPPOL_OUT_NOTE,
        notHere: NOT_HERE,
        cells: [
          false,
          { v: 'Tillägg, 10 i månaden', note: 'Ingår i Peppol-tillägget, 49 kr/mån. Fler än 10 kostar 2 kr styck.' },
          { v: 'Tillägg, 10 i månaden', note: 'Ingår i Peppol-tillägget, 49 kr/mån. Fler än 10 kostar 2 kr styck.' },
        ],
      },
      {
        name: 'Faktura till Kivra eller Billo',
        desc: 'Fakturor till Kivra och Billo finns inte här än. Till dess skickar ni fakturan som pdf.',
        notHere: NOT_HERE,
        cells: ['till Billo', true, true],
      },
      { name: 'Inbetalningar matchas automatiskt', cells: [false, true, true] },
      { name: 'Återkommande fakturor', desc: 'Ett schema per kund: månad, kvartal, halvår eller år.', cells: all(3) },
      { name: 'ROT och RUT', desc: 'Avdraget räknas ut, och begäran om utbetalning blir en HUS-fil.', cells: all(3) },
      { name: 'Swish-QR på fakturan', cells: all(3) },
      { name: 'Fakturor på engelska', desc: 'Välj engelska på kunden, så blir både faktura och mejl på engelska.', cells: all(3) },
      { name: 'Nio valutor', desc: 'SEK, EUR, USD, GBP, NOK, DKK, CHF, CAD och AUD.', cells: all(3) },
      { name: 'Omvänd moms inom EU', desc: 'Konto 3308, ruta 39 och kontroll mot VIES.', cells: all(3) },
    ],
  },
  {
    title: 'Kvitton och leverantörsfakturor',
    rows: [
      {
        name: 'Vi läser av underlagen',
        desc: 'Automatisk avläsning av underlag finns inte här än. Till dess fyller ni i fälten själva, eller låter er egen agent läsa underlaget.',
        notHere: NOT_HERE,
        cells: [false, 'Obegränsat', 'Obegränsat'],
      },
      { name: 'Egen inkorgsadress', desc: 'Bolagets inkorgsadress finns inte här än. Till dess laddar ni upp kvitton och fakturor här.', notHere: NOT_HERE, cells: [false, true, true] },
      { name: 'Kvittojakten', desc: 'Kopplingen till Gmail finns inte här än. Till dess laddar ni upp kvittona själva.', notHere: NOT_HERE, cells: [false, true, true] },
      { name: 'Kvitton via WhatsApp', desc: 'Kopplingen till WhatsApp finns inte här än. Till dess fotar ni kvittot med mobilen och laddar upp det under Dokument › Inkorg.', notHere: NOT_HERE, cells: [false, true, true] },
      { name: 'Brevlådan hos Kivra och Billo', desc: 'Kivra och Billo finns inte här än. Till dess laddar ni upp det som kommer dit under Dokument › Inkorg.', notHere: NOT_HERE, cells: all(3) },
      { name: 'Köp som saknar underlag', desc: 'Listas, och för vanliga leverantörer med en länk dit fakturan finns.', cells: [false, true, true] },
      { name: 'Ladda upp kvitton själv', cells: all(3) },
      { name: 'Attest', desc: 'Fakturan måste godkännas innan den kan markeras som betald.', cells: all(3) },
      { name: 'Regler för attest', desc: 'Beloppsgräns, en eller alla attestanter, och fyra ögon. Ingen betalning går innan attesten är klar.', cells: [false, true, true] },
      { name: 'Ni godkänner', desc: 'Inget bokförs innan någon har sagt ja.', cells: all(3) },
    ],
  },
  {
    title: 'Betalningar',
    rows: [
      { name: 'Betalfil till banken', desc: 'ISO 20022 pain.001, kontrollerad mot Swedbanks Validex.', cells: all(3) },
      { name: 'Bankgiro, plusgiro och OCR', cells: all(3) },
      {
        name: 'Betala via banken',
        desc: 'Bankkopplingen finns inte här än. Till dess skapar ni en betalfil här och laddar upp den i banken.',
        notHere: NOT_HERE,
        cells: [false, { v: '10 i månaden', note: 'Fler betalningar kostar 2 kr styck.' }, { v: 'Offert', note: 'Priset följer hur mycket ni använder.' }],
      },
      { name: 'Bokförs när pengarna dras', cells: [false, true, true] },
      { name: 'Någon annan signerar', desc: 'Signering med BankID finns inte här än. Till dess signeras betalfilen i banken.', notHere: NOT_HERE, cells: [false, true, true] },
      { name: 'Nya kontouppgifter stoppas', desc: 'Står det ett annat konto på fakturan än förra gången väntar betalningen tills någon har godkänt det.', cells: all(3) },
      { name: 'Ni väljer vad som betalas', desc: 'Obetalt belopp föreslås, och fakturor utan attest flaggas.', cells: all(3) },
      { name: 'Löner betalas likadant', desc: 'Lönekörningen får en egen betalfil.', cells: all(3) },
    ],
  },
  {
    title: 'Bank och e-handel',
    rows: [
      {
        name: 'Bankkoppling via PSD2',
        desc: BANK_NOTE,
        notHere: NOT_HERE,
        cells: [false, { v: '2 konton', note: 'Varje konto till kostar 20 kr/mån.' }, { v: 'Offert', note: 'Priset följer hur mycket ni använder.' }],
      },
      { name: 'Flera bankkonton', desc: 'Kontona stäms av vart och ett för sig.', cells: all(3) },
      { name: 'Valutakonton', desc: 'Med kurser från Riksbanken.', cells: all(3) },
      { name: 'Import av bankfiler', cells: all(3) },
      { name: 'Bankavstämning', cells: ['manuell', true, true] },
      { name: 'Stripe', desc: 'Betallänkar och Stripe finns inte här än.', notHere: NOT_HERE, cells: [false, true, true] },
      { name: 'Shopify och WooCommerce', desc: 'Betalda ordrar och återbetalningar kommer in per butik och betalsätt.', cells: [false, true, true] },
    ],
  },
  {
    title: 'Moms och skatt',
    rows: [
      { name: 'Momsdeklaration', desc: 'Rutorna räknas fram här. Kopplingen till Skatteverket finns inte här än, så till dess lämnar ni in på Skatteverkets webbplats.', notHere: FILING_NOT_HERE, cells: ['räknas fram, ni lämnar in', true, true] },
      { name: 'Skattekontot hämtas', desc: 'Kopplingen till Skatteverket finns inte här än. Till dess läser ni in ett kontoutdrag från skattekontot som fil.', notHere: NOT_HERE, cells: [false, true, true] },
      { name: 'Skattekontot stäms av', desc: 'Jämförs med huvudboken, och skillnader flaggas.', cells: [false, true, true] },
      { name: 'Periodisk sammanställning', desc: 'Som färdig fil till Skatteverket (SKV 574008).', cells: all(3) },
      { name: 'Koll på frister', desc: 'Datumen för moms, AGI och bokslut finns i systemet.', cells: all(3) },
    ],
  },
  {
    title: 'Lön',
    rows: [
      { name: 'Lönekörningar', desc: 'Bruttolön, skatteavdrag, arbetsgivaravgift och lönebesked.', cells: all(3) },
      { name: 'AGI till Skatteverket', desc: 'Räknas fram här. Att skicka AGI direkt härifrån går inte än, så till dess laddar ni ner AGI-filen och lämnar in den på Skatteverkets webbplats.', notHere: FILING_NOT_HERE, cells: ['underlag, ni lämnar in', true, true] },
      { name: 'Ersättningar och förmåner', desc: 'Milersättning, traktamente och friskvård.', cells: all(3) },
      { name: 'Semesterskuld', desc: 'Räknas löpande och stängs när semesteråret är slut.', cells: all(3) },
      { name: 'Lönebesked med e-post', desc: 'E-postutskick finns inte här än. Till dess laddar ni ner lönebeskeden som pdf.', notHere: NOT_HERE, cells: ['Ingår i de 25 mejlen', true, true] },
      {
        name: 'Lönebesked till Kivra eller Billo',
        desc: 'Kivra och Billo finns inte här än. Till dess laddar ni ner lönebeskeden som pdf.',
        notHere: NOT_HERE,
        cells: [false, true, true],
      },
    ],
  },
  {
    title: 'Bokslut och årsredovisning',
    rows: [
      { name: 'Årsredovisning, K2 och K3', desc: 'Noter och fastställelseintyg, också som iXBRL. Signering med BankID finns inte här än, och K3 blir än så länge ett granskningsutkast.', cells: all(3) },
      { name: 'Inlämning till Bolagsverket', desc: 'Kopplingen till Bolagsverket finns inte här än. Till dess lämnar ni in årsredovisningen på papper.', notHere: NOT_HERE, cells: all(3) },
      { name: 'INK2 och NE-bilaga', desc: 'För aktiebolag och enskild firma.', cells: all(3) },
      { name: 'Anläggningsregister', desc: 'Avskrivningar föreslås per tillgång, och en försäljning har ett eget flöde.', cells: all(3) },
      { name: 'Bokslutsdispositioner', desc: 'Periodiseringsfond, överavskrivning, bolagsskatt och särskild löneskatt.', cells: all(3) },
      { name: 'Kontroller inför bokslutet', cells: all(3) },
    ],
  },
  {
    title: 'Bolaget',
    // Open on the preview since 17 Dec (BOLAGET_COMPANY_IDS=*). BankID signing of the minutes and the
    // public registers behind the group map are not here, so those two rows say so.
    rows: [
      { name: 'Aktiebok', desc: 'För aktiebolag, med all historik. Går att ta ut som PDF.', cells: all(3) },
      { name: 'Styrelse, firmatecknare och verkliga huvudmän', desc: 'Med datum, så det går att se vem som hade rollen när.', cells: all(3) },
      { name: 'Bolagsstämmor och styrelsemöten', desc: 'Möten med dagordning, beslut och protokoll. Signering med BankID finns inte här än.', notHere: NOT_HERE, cells: ['på papper', true, true] },
      { name: 'Utdelning och KU31', desc: 'Stämmans beslut blir verifikat, uppdelat per ägare efter aktieboken.', cells: all(3) },
      { name: 'Nyemission och aktieägartillskott', desc: 'Blir verifikat i bokföringen.', cells: all(3) },
      { name: 'K10 och 3:12', desc: 'Räknas per delägare ur aktieboken, utdelningarna och lönerna, och blir en SRU-fil till deklarationen. Från inkomstår 2026.', cells: all(3) },
      { name: 'Koncern', desc: 'En karta över bolagen och vem som äger vad, ur aktieboken och det ni lägger till. Uppgifter ur offentliga register finns inte här än.', cells: all(3) },
    ],
  },
  {
    title: 'Register',
    rows: [
      // The way in reads the register once a register key is set on the server (LEADSTER_API_KEY); until then it asks.
      { name: 'Sök på organisationsnummer', desc: 'Uppslaget i företagsregistret finns inte här än. Till dess fyller ni i namn, adress, F-skatt och moms själva.', notHere: NOT_HERE, cells: all(3) },
      { name: 'Kunder', desc: 'Företag och privatpersoner, med VIES-kontroll av kunder inom EU.', cells: all(3) },
      { name: 'Leverantörer', desc: 'Bankgiro, plusgiro, IBAN och standardkonton.', cells: all(3) },
      { name: 'Artiklar', desc: 'Pris, moms, intäktskonto och typ av ROT- eller RUT-arbete.', cells: all(3) },
    ],
  },
  {
    title: 'Projekt och kostnadsställen',
    rows: [
      { name: 'Kostnadsställen', desc: 'Per räkenskapsår, och obligatoriska om ni vill.', cells: all(3) },
      { name: 'Projekt', desc: 'Samlar ihop över flera år, med start- och slutdatum.', cells: all(3) },
      { name: 'Resultat per projekt', cells: all(3) },
    ],
  },
  {
    title: 'Data och backup',
    rows: [
      { name: 'SIE4 när som helst', desc: 'Ett räkenskapsår per fil, eller alla år på en gång.', cells: all(3) },
      { name: 'Backup till molnet', desc: 'Kopplingen till Google Drive och Dropbox finns inte här än. Till dess laddar ni ner en kopia under Bokföring › Exportera.', notHere: NOT_HERE, cells: all(3) },
      { name: 'Paket till revisorn', cells: all(3) },
      { name: 'Behandlingshistorik', desc: 'Vem som gjorde vad och när. Går inte att ändra i efterhand.', cells: all(3) },
      { name: 'Flytt hit', desc: 'Från Bokio och Briox direkt, från andra system med en SIE4-fil.', cells: all(3) },
    ],
  },
  {
    title: 'AI-agenten',
    rows: [
      { name: 'Föreslår, ni godkänner', desc: 'Varje förslag väntar tills en människa säger ja.', cells: [false, true, true] },
      { name: 'Minns ert bolag', desc: 'Återkommande konteringar och undantag sparas, och kan tas bort igen.', cells: [false, true, true] },
      { name: 'Egna instruktioner', desc: 'Ni bestämmer hur den bokför, och ser vad den vet om bolaget.', cells: [false, true, true] },
      { name: 'Hittar fel och luckor', desc: 'Dubbelbetalningar, momsfel och saknade underlag flaggas.', cells: [false, true, true] },
      { name: 'Ansvaret är uppdelat', desc: 'En och samma nyckel kan aldrig godkänna sitt eget förslag.', cells: all(3) },
      { name: 'Kvitto och transaktion paras ihop', cells: [false, true, true] },
    ],
  },
  {
    title: 'API och MCP',
    rows: [
      { name: 'REST-API, OpenAPI 3.1', desc: 'Över 500 endpoints, 41 webhook-händelser och OAuth 2.1.', cells: all(3) },
      { name: 'MCP-server', desc: 'Över 200 verktyg. Claude, ChatGPT och Grok arbetar i samma bokföring.', cells: all(3) },
      { name: 'n8n, Zapier och Make', desc: 'Genom deras noder för HTTP och webhooks.', cells: all(3) },
      { name: 'Skill att installera', desc: 'Ett kommando ger er kodagent hela API:t.', cells: all(3) },
      { name: 'Plugin för Claude Code', desc: 'Färdiga flöden för bokföring, moms, lön och bokslut.', cells: all(3) },
    ],
  },
  {
    title: 'Konto och behörigheter',
    rows: [
      { name: 'Inloggning med BankID', desc: BANKID_LOGIN_NOTE, notHere: NOT_HERE, cells: all(3) },
      { name: 'Användare', desc: 'Så många ni vill, både hos er och hos revisorn.', cells: ['1 användare', true, true] },
      { name: 'Roller', desc: 'Ägare, admin, medlem, läsbehörighet och fakturering, med inbjudningar.', cells: [false, true, true] },
      { name: 'Öppen källkod', desc: 'AGPL-3.0. Kör hela systemet på egen server om ni vill.', cells: all(3) },
    ],
  },
  {
    title: 'Support',
    rows: [
      { name: 'Community', desc: 'Öppen för alla.', cells: all(3) },
      { name: 'Prioriterad support', desc: 'Supporten i appen finns inte här än.', notHere: NOT_HERE, cells: [false, true, true] },
    ],
  },
]

const EXTRAS: [string, string, string?][] = [
  ['Underlag som vi läser av, hur många som helst', '0 kr', NOT_HERE],
  ['Underlag som er egen agent läser av', '0 kr'],
  ['Peppol-tillägget, med 10 skickade e-fakturor i månaden', '49 kr i månaden', NOT_HERE],
  ['Varje skickad e-faktura utöver 10', '2 kr st', NOT_HERE],
  ['Faktura eller lönebesked till Kivra', '3 kr st', NOT_HERE],
  ['Betalning via banken', '2 kr st', NOT_HERE],
  ['Varje BankID-signering utöver 3', '10 kr st', NOT_HERE],
  ['Fler bankkonton', '20 kr st i månaden', NOT_HERE],
]

const COMPANY_FAQ: [string, string][] = [
  ['Kan jag använda bokföring.ai gratis?', 'Ja. Open är gratis och innehåller dubbel bokföring, fakturering, lön, API och MCP. Koden är dessutom öppen, så ni kan köra systemet på en egen server.'],
  [
    'Vilken plan passar vårt bolag?',
    'Open om ni bokför själva. Auto när ni vill ha AI-konteringen och fler kopplingar, för 199 kr i månaden med årsbetalning. Banken och Skatteverket går inte att koppla här än. Bolag passar större bolag och koncerner, och priset sätts efter era volymer.',
  ],
  ['Kostar varje användare extra?', 'Nej. Hela bolaget, revisorn och era agenter ingår, oavsett hur många ni är.'],
  ['Finns det gränser i planerna som kostar?', 'Det som ingår står i tabellen. Det som kostar per styck utöver det står i listan under tabellen.'],
  ['Går det att använda bokföring.ai från ChatGPT eller Claude?', 'Ja. MCP ingår i alla planer, också i Open, och underlag som er egen agent läser kostar ingenting.'],
  ['Får jag ta med mig all data om jag slutar?', 'Ja. Hela bokföringen kan exporteras som SIE4 när som helst, och det kostar ingenting.'],
]

// ---------------------------------------------------------------------------
// Agencies
// ---------------------------------------------------------------------------

const BYRA_PLANS: Plan[] = [
  {
    name: 'Start',
    short: '199 kr/klient',
    price: '199',
    unit: 'kr/klient',
    tagline: 'Kom igång i er egen takt',
    billing: 'Ingen minsta mängd klienter',
    cta: { label: 'Kom igång', href: appLink('/register'), kind: 'ghost' },
  },
  {
    name: 'AI-native byrå',
    short: '99 kr/klient',
    price: '99',
    unit: 'kr/klient',
    badge: '50 % rabatt',
    tagline: 'För byråer som vill arbeta med AI',
    billing: 'I 12 månader, sedan 149 kr',
    tag: 'Begränsat antal platser',
    cta: { label: 'Ansök om en plats', href: '/boka', kind: 'start' },
  },
  {
    name: 'Enterprise',
    short: 'Offert',
    price: 'Offert',
    tagline: 'För stora byråer och portföljer',
    cta: { label: 'Boka ett samtal', href: '/boka', kind: 'ghost' },
  },
  {
    name: 'Plattform',
    short: 'Offert',
    price: 'Offert',
    tagline: 'För tekniska byråer som bygger egna verktyg',
    cta: { label: 'Boka ett samtal', href: '/boka', kind: 'ghost' },
  },
]

const BYRA_TOP: TopRow[] = [
  {
    label: 'Klienter',
    cells: ['1–19', '20+', '100+', '100+'].map((v, k) => (
      <p key={k} className="text-[14px] tabular-nums">{v}</p>
    )),
  },
  {
    label: 'Det viktigaste',
    cells: [
      <KeyList key="1" blue items={['Gratis byråkonto', 'Pris per klient', 'White label och egen domän', 'Årskunder utan kostnad']} />,
      <KeyList key="2" blue intro="Allt i Start, och:" items={['Vi gör flytten åt er', 'AI-utbildning för byrån', 'Egen kontaktperson', 'Klienter via Hitta en byrå']} />,
      <KeyList key="3" blue intro="Allt i AI-native byrå, och:" items={['Flytt på plats', 'Utbildning på plats', 'Avtal efter era volymer']} />,
      <KeyList key="4" blue intro="Allt i Enterprise, och:" items={['Egna moduler på API och MCP', 'Drift på egen server', 'SSO och SCIM']} />,
    ],
  },
]

const SSO: Val = { v: 'På begäran', note: 'Byggs för er i avtalet.' }

const BYRA_GROUPS: Group[] = [
  {
    title: 'Byrån',
    rows: [
      { name: 'Byråns startsida', desc: 'Klienterna som behöver er och de närmaste fristerna, på en sida.', cells: all(4) },
      { name: 'Gratis byråkonto', cells: all(4) },
      { name: 'Alla klienter i en lista', desc: 'Obokfört, inkorg och nästa frist för varje klient.', cells: all(4) },
      { name: 'Nyckeltal för alla klienter', desc: 'Intäkter, resultat, marginal och kassa för varje klient.', cells: all(4) },
      { name: 'Pris per klient', cells: all(4) },
      { name: 'Teamet', desc: 'Ägare, administratörer och medlemmar, var och en med sin behörighet.', cells: all(4) },
      { name: 'White label och egen domän', desc: 'Klienterna loggar in på byråns adress och ser byråns logga.', cells: all(4) },
      { name: 'Konton på byråns domän', desc: 'Ni bestämmer vem som får skapa konto under byråns namn.', cells: all(4) },
      { name: 'Årskunder', cells: ['Utan kostnad', 'Utan kostnad', 'Utan kostnad', 'Utan kostnad'] },
    ],
  },
  {
    title: 'Stöd',
    rows: [
      { name: 'Flytt', cells: ['Ingår', 'Vi gör den', 'På plats', 'På plats'] },
      { name: 'Utbildning', cells: ['Gemensam', 'För byrån', 'På plats', 'På plats'] },
      { name: 'Support', cells: ['E-post', 'Kontaktperson', 'Kontaktperson', 'Kontaktperson'] },
      { name: 'Egen kanal till teamet', cells: [false, true, true, true] },
      { name: 'Klienter via Hitta en byrå', desc: 'Byråerna i programmet visas för bolag som letar efter en byrå.', cells: [false, true, true, true] },
      { name: 'Tidig tillgång', desc: 'Ni får nya funktioner först och är med och påverkar dem.', cells: [false, true, true, true] },
    ],
  },
  {
    title: 'Arbetet med klienterna',
    rows: [
      { name: 'Att göra per klient', desc: 'Det som ska bokföras och godkännas, för varje klient.', cells: all(4) },
      { name: 'Förslag som granskas', desc: 'Inget som agenterna föreslår bokförs innan en person har tittat.', cells: all(4) },
      { name: 'Stickprov innan allt godkänns', desc: 'Ett urval av förslagen plockas fram för kontroll innan resten godkänns.', cells: all(4) },
      // The question list is switched off on this installation (COMPANY_QUESTIONS_COMPANY_IDS unset).
      { name: 'Frågor till klienten', notHere: NOT_HERE, cells: all(4) },
      { name: 'Frister för moms, AGI och F-skatt', cells: all(4) },
    ],
  },
  {
    title: 'Agenter och API',
    rows: [
      { name: 'MCP', cells: all(4) },
      { name: 'REST-API', cells: all(4) },
      { name: 'Webhooks', cells: all(4) },
      { name: 'Agenter för alla klienter', desc: 'Läs i alla klienters bokföring samtidigt, eller lägg ett förslag hos varje klient för en person att godkänna.', cells: all(4) },
      { name: 'Egna moduler ovanpå', cells: [false, false, 'På begäran', true] },
      { name: 'Drift på egen server', cells: [false, false, 'På begäran', true] },
    ],
  },
  {
    title: 'Säkerhet',
    rows: [
      { name: 'Inloggning med BankID', desc: BANKID_LOGIN_NOTE, notHere: NOT_HERE, cells: all(4) },
      { name: 'Behörighet per roll', cells: all(4) },
      { name: 'Logg över allt som händer', cells: all(4) },
      { name: 'Låsta perioder', cells: all(4) },
      { name: 'Arkivering i sju år', cells: all(4) },
      { name: 'SSO och SCIM', cells: [false, false, SSO, SSO] },
    ],
  },
  {
    title: 'Klientens system',
    rows: [
      { name: 'Bokföring', cells: all(4) },
      { name: 'Fakturor och offerter', cells: all(4) },
      { name: 'Leverantörsfakturor och attest', cells: all(4) },
      { name: 'Betalningar via banken', desc: 'Bankkopplingen finns inte här än. Till dess skapar ni en betalfil här och laddar upp den i banken.', notHere: NOT_HERE, cells: all(4) },
      { name: 'Lön och AGI', cells: all(4) },
      { name: 'Moms', cells: all(4) },
      { name: 'Bokslut och årsredovisning', cells: all(4) },
      { name: 'Rapporter', cells: all(4) },
    ],
  },
]

const CLIENT_TYPES: Plan[] = [
  { name: 'Löpande klient', short: '199 kr', price: '199', unit: 'kr', cta: { label: '', href: '', kind: 'ghost' } },
  { name: 'Årskund', short: '0 kr', price: '0', unit: 'kr', cta: { label: '', href: '', kind: 'ghost' } },
  { name: 'Custom', short: 'Offert', price: 'Offert', cta: { label: '', href: '', kind: 'ghost' } },
]

const CLIENT_GROUPS: Group[] = [
  {
    title: 'Ingår per klient',
    rows: [
      { name: 'Bankkoppling', desc: BANK_NOTE, notHere: NOT_HERE, cells: ['2 konton', false, 'Offert'] },
      { name: 'AI-kontering och kvittojakt', cells: all(3) },
      { name: 'Underlag som vi läser av', notHere: NOT_HERE, cells: ['Obegränsat', 'Obegränsat', 'Obegränsat'] },
      { name: 'Underlag som er egen agent läser', cells: ['Obegränsat', 'Obegränsat', 'Obegränsat'] },
      { name: 'Skicka e-faktura via Peppol', desc: PEPPOL_OUT_NOTE, notHere: NOT_HERE, cells: ['Tillägg, 10 i månaden', false, 'Offert'] },
      { name: 'Ta emot e-faktura via Peppol', desc: PEPPOL_IN_NOTE, notHere: NOT_HERE, cells: ['Tillägg', false, true] },
      { name: 'Betala via banken', notHere: NOT_HERE, cells: ['10 i månaden', false, 'Offert'] },
      { name: 'Signera dokument med BankID', notHere: NOT_HERE, cells: ['3 dokument ingår', false, 'Offert'] },
      { name: 'Moms och AGI till Skatteverket', desc: 'Räknas fram här. Kopplingen till Skatteverket finns inte här än, så till dess lämnar ni in på Skatteverkets webbplats.', notHere: FILING_NOT_HERE, cells: [true, false, true] },
      { name: 'Lön, utan avgift per lönebesked', cells: [true, false, true] },
      { name: 'Bokslut och årsredovisning (K2 och K3)', cells: all(3) },
      { name: 'INK2 och NE-bilaga', cells: all(3) },
      { name: 'White label med egen domän, logga och typsnitt', cells: all(3) },
      { name: 'Flytt av hela portföljen', cells: all(3) },
      { name: 'Användare, revisor och agenter', cells: ['0 kr', '0 kr', '0 kr'] },
    ],
  },
  {
    title: 'Kan tillkomma',
    rows: [
      { name: 'E-faktura via Peppol, per klient', notHere: NOT_HERE, cells: ['49 kr i månaden', false, 'Offert'] },
      { name: 'Fler skickade e-fakturor än som ingår', notHere: NOT_HERE, cells: ['2 kr styck', false, 'Offert'] },
      { name: 'Fler betalningar än som ingår', notHere: NOT_HERE, cells: ['2 kr styck', false, 'Offert'] },
      { name: 'Fler signerade dokument än som ingår', notHere: NOT_HERE, cells: ['10 kr styck', false, 'Offert'] },
      { name: 'Fler bankkonton', notHere: NOT_HERE, cells: ['20 kr per konto och månad', false, 'Offert'] },
    ],
    note: 'Innan en klient går över en gräns hör vi av oss, och inget dras utan ert ja. Alla priser är utan moms.',
  },
  {
    title: 'Bara i Custom',
    rows: [
      { name: 'Egna moduler för portföljens branscher', cells: [false, false, true] },
      { name: 'Egna automationer, kontroller och rapporter', cells: [false, false, true] },
      { name: 'Drift på egen server, i det land ni vill', cells: [false, false, true] },
      { name: 'SSO, SCIM och egna roller', cells: [false, false, SSO] },
      { name: 'Utbildning av personalen', cells: [false, false, true] },
    ],
  },
]

const BYRA_FAQ: [string, string][] = [
  ['Vad kostar det för klienten?', 'Ingenting hos oss. Vi tar bara betalt av byrån, och byrån bestämmer själv vad klienten ska betala.'],
  [
    'Vad skiljer Start från AI-native byrå?',
    'Start är för byrån som vill komma igång på egen hand. AI-native byrå är programmet för byråer med minst 20 klienter: vi gör flytten, utbildar byrån och ni får en egen kontaktperson och tidig tillgång till nya funktioner. Priset halveras också, till 99 kr per löpande klient under de första 12 månaderna.',
  ],
  ['Vad är en årskund?', 'En klient där byrån bara gör bokslutet, och som inte har någon bankkoppling. Årskunder är gratis i alla planer.'],
  ['Kostar varje användare extra?', 'Nej. Hela byråns team ingår, liksom klienterna, revisorn och era agenter.'],
  ['Ser klienterna byråns namn när de loggar in?', 'Ja. White label finns i alla planer, så klienterna loggar in på byråns domän och möts av byråns logga.'],
  ['Kan vi använda våra egna agenter?', 'Ja. API och MCP finns i alla planer, och en agent kan arbeta i alla klienter samtidigt. Allt den vill bokföra blir ett förslag som en person får godkänna.'],
]

// ---------------------------------------------------------------------------
// Matrix
// ---------------------------------------------------------------------------

/** A cell's value, as theirs: a text check or dash at 15 px, a plain value as its own small line
 *  (so the row is as low as its label), or in the per-client table at the cell's 13 px. */
function Cell({ v, compact = false }: { v: Val; compact?: boolean }) {
  if (v === true)
    return (
      <>
        <span aria-hidden className="text-[15px] leading-none text-ink">✓</span>
        <span className="sr-only">Ingår</span>
      </>
    )
  if (v === false)
    return (
      <>
        <span aria-hidden className="text-[15px] leading-none text-muted-2">–</span>
        <span className="sr-only">Ingår inte</span>
      </>
    )
  const text = typeof v === 'string' ? v : v.v
  if (typeof v !== 'string' && v.note) return <Tip v={v.v} note={v.note} />
  if (compact) return <span className="tabular-nums">{text}</span>
  return <span className="block text-[12px] leading-[1.35] text-muted">{text}</span>
}

/** A value with a dotted underline that explains itself: the note shows on hover and on
 *  keyboard focus, and a click or tap keeps it open until you click elsewhere or press Esc. */
function Tip({ v, note }: { v: string; note: string }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLSpanElement>(null)
  const id = useId()
  // Keep the note inside the table, also in the outer columns and on phones.
  const place = () => {
    const t = tip.current
    if (!t) return
    t.style.setProperty('--dx', '0px')
    const b = t.getBoundingClientRect()
    const area = t.closest('.overflow-x-auto')?.getBoundingClientRect()
    const left = Math.max(area?.left ?? 0, 0) + 8
    const right = Math.min(area?.right ?? window.innerWidth, window.innerWidth) - 8
    const dx = b.right > right ? right - b.right : b.left < left ? left - b.left : 0
    t.style.setProperty('--dx', `${Math.round(dx)}px`)
  }
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <span ref={wrap} className="group/tips relative inline-block" onMouseEnter={place}>
      <button
        type="button"
        aria-describedby={id}
        onFocus={place}
        onBlur={() => setOpen(false)}
        onClick={() => {
          place()
          setOpen((o) => !o)
        }}
        className="tap peer/tip cursor-help rounded-[3px] text-[12px] leading-[1.35] text-muted underline decoration-dotted decoration-1 underline-offset-[3px] transition-colors duration-150 hover:text-ink focus-visible:text-ink"
      >
        {v}
      </button>
      <span
        ref={tip}
        id={id}
        role="tooltip"
        style={{ transform: 'translateX(calc(-50% + var(--dx, 0px)))' }}
        className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 w-max max-w-[240px] rounded-[10px] border border-line bg-white px-3 py-2 text-left text-[12.5px] leading-[1.45] text-muted no-underline shadow-[0_1px_0_rgb(15_16_17/0.04),0_24px_60px_-24px_rgb(15_16_17/0.22)] transition-opacity duration-150 group-hover/tips:opacity-100 peer-focus-visible/tip:opacity-100 ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {note}
      </span>
    </span>
  )
}

function PlanHead({ p, compact = false, agency = false }: { p: Plan; compact?: boolean; agency?: boolean }) {
  // The per-client list heads each column with its name and price in small type, as theirs.
  if (compact)
    return (
      <div className="text-center">
        <span className="block text-[15px] text-ink">{p.name}</span>
        <span className="mt-1 block text-[13px] text-muted tabular-nums">{p.short}</span>
      </div>
    )
  // The agency plans head their columns from the left, the line under the name and the discount beside
  // the price, as theirs. The pills keep the site's darker blue, which passes the contrast check.
  if (agency)
    return (
      <div className="text-left">
        <p className="text-[17px] text-ink">{p.name}</p>
        <p className="mt-1 min-h-[2.9em] text-[13px] leading-[1.45] text-muted">{p.tagline}</p>
        <p className="mt-4 flex min-h-[2.4rem] items-baseline gap-1">
          <span className="text-[clamp(1.75rem,2.6vw,2.25rem)] font-medium leading-none tracking-[-0.02em] text-ink tabular-nums">{p.price}</span>
          {p.unit && <span className="text-[12.5px] text-muted">{p.unit}</span>}
          {p.badge && <span className="ml-1.5 self-center rounded-[6px] bg-accent/10 px-2 py-0.5 text-[12px] font-medium text-[#3466d4]">{p.badge}</span>}
        </p>
        <p className="mt-2 min-h-[2.9em] text-[12px] leading-[1.45] text-muted">
          {p.billing}
          {p.tag && <span className="mt-1.5 block w-fit rounded-[6px] border border-accent/40 px-2 py-px text-[11.5px] font-medium text-[#3466d4]">{p.tag}</span>}
        </p>
        {p.cta.label && (
          <div className="mt-4">
            {p.cta.kind === 'start' ? (
              <StartButton label={p.cta.label} href={p.cta.href} icon={p.cta.icon && CTA_ICONS[p.cta.icon]} kbd={false} />
            ) : (
              <GhostButton label={p.cta.label} href={p.cta.href} icon={p.cta.icon && CTA_ICONS[p.cta.icon]} />
            )}
          </div>
        )}
      </div>
    )
  return (
    <div className="text-center">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-[17px]">{p.name}</span>
        {p.badge && <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11.5px] leading-[1.3] text-muted">{p.badge}</span>}
      </div>
      <p className="mt-4 flex items-baseline justify-center gap-1">
        <span className="text-[clamp(1.75rem,3vw,2.375rem)] font-medium leading-none tracking-[-0.02em] text-ink tabular-nums">{p.price}</span>
        {p.unit && <span className="text-[12.5px] text-muted">{p.unit}</span>}
      </p>
      {!compact && (
        <>
          <p className="mt-2 min-h-[2.9em] text-[12px] leading-[1.45] text-muted">{p.billing}</p>
          {p.tag && <span className="mx-auto -mt-1 mb-1 block w-fit rounded-[6px] border border-accent/40 px-2 py-px text-[11.5px] font-medium text-accent">{p.tag}</span>}
          <p className="mt-3 min-h-[2.9em] text-[13px] leading-[1.45] text-muted">{p.tagline}</p>
          {p.cta.label && (
            <div className="mt-5">
              {p.cta.kind === 'start' ? (
                <StartButton label={p.cta.label} href={p.cta.href} icon={p.cta.icon && CTA_ICONS[p.cta.icon]} kbd={false} />
              ) : (
                <GhostButton label={p.cta.label} href={p.cta.href} icon={p.cta.icon && CTA_ICONS[p.cta.icon]} />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function countFeatures(groups: Group[]) {
  return groups.reduce((n, g) => n + g.rows.length, 0)
}

function Matrix({
  plans,
  top = [],
  groups,
  caption,
  highlight,
  tableRef,
  headLabel,
  compactHead = false,
  fold = true,
  tint = 'plan-tint',
  agency = false,
}: {
  plans: Plan[]
  top?: TopRow[]
  groups: Group[]
  caption: string
  highlight?: number
  tableRef?: RefObject<HTMLDivElement | null>
  headLabel: ReactNode
  compactHead?: boolean
  /** Fold the rows that are the same in every plan into one line (the company table does, the agency tables do not). */
  fold?: boolean
  /** Class that tints the highlighted plan column. */
  tint?: string
  /** The agency plans' table: heads from the left, grey labels on the top rows, values from the left. */
  agency?: boolean
}) {
  const [open, setOpen] = useKept<Record<string, boolean>>(`fällt:${caption}`, {})
  const n = plans.length
  // On a phone every plan is a column as wide as the window less the labels' 148 px, side by side; the
  // table scrolls sideways and stops at each plan, and the labels stay put on the left, as theirs.
  const col = (k: number) => `${k === highlight ? tint : ''} border-l border-line max-md:w-[calc(100cqw-148px)] max-md:snap-start`
  const stick = 'max-md:sticky max-md:left-0 max-md:z-10 max-md:bg-paper max-md:shadow-[1px_0_0_var(--color-line)]'
  // As theirs: the per-client table's rows start at the top with its values at 13 px; the agency
  // plans' rows light up under the pointer; the company table's rows stay still.
  const rowCls = compactHead ? 'align-top' : n === 4 ? 'align-middle transition-colors duration-150 hover:bg-[rgb(28_24_18/0.025)]' : 'align-middle'
  const cellCls = compactHead ? 'text-[13px] leading-[1.45] text-muted' : ''
  return (
    <div
      ref={tableRef}
      data-plan-scroll
      className="@container relative overflow-x-auto rounded-[14px] border border-line bg-paper max-md:snap-x max-md:snap-mandatory max-md:scroll-pl-[148px]"
    >
      {/* From md every column is as wide as the next, as theirs. */}
      <table className={`w-full border-collapse text-left max-md:min-w-0 max-md:table-fixed md:table-fixed ${n === 4 ? 'max-md:w-[calc(400cqw-444px)] md:min-w-[960px]' : 'max-md:w-[calc(300cqw-296px)] md:min-w-[880px]'}`}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="align-top">
            {/* On a phone the labels keep 148 px, as theirs, and the chosen plan takes the rest. */}
            <th className={`px-3 align-top font-normal sm:px-6 ${stick} ${compactHead ? 'py-5' : 'pb-7 pt-6'}`}>{headLabel}</th>
            {plans.map((p, k) => (
              <th key={p.name} className={`px-3 font-normal ${agency ? 'sm:px-5' : 'sm:px-4'} ${compactHead ? 'py-5' : 'pb-7 pt-6'} ${col(k)}`}>
                <PlanHead p={p} compact={compactHead} agency={agency} />
              </th>
            ))}
          </tr>
        </thead>
        {top.map((r, i) => {
          // The agency table's first top row (Klienter) is a short one, as theirs.
          const py = agency && i === 0 ? 'py-4' : 'py-5'
          return (
            <tbody key={i} className="border-t border-line">
              <tr className="align-top">
                <th className={`px-3 ${py} text-left text-[14px] font-normal leading-[1.4] max-md:w-[148px] max-md:hyphens-auto sm:px-6 ${stick} ${agency ? 'text-muted' : ''}`}>{r.label}</th>
                {r.cells.map((c, k) => (
                  <td key={k} className={`px-3 ${py} ${agency ? 'sm:px-5' : ''} ${col(k)}`}>
                    {agency ? c : <div className="flex justify-center text-left">{c}</div>}
                  </td>
                ))}
              </tr>
            </tbody>
          )
        })}
        {groups.map((g) => {
          const isOpen = !!open[g.title]
          // Rows that are the same in every plan fold into one line, as on theirs.
          const same = (r: Feature) => fold && !r.notHere && r.cells.every((c) => c === true)
          const folded = fold ? g.rows.filter(same).length : 0
          const shown = g.rows.length - g.rows.filter(same).length
          return (
            <tbody key={g.title} className="border-t border-line">
              <tr>
                <th colSpan={n + 1} className={`bg-bg-soft px-3 py-2.5 text-left text-[13px] font-medium sm:px-6 ${compactHead ? 'leading-[1.5] text-muted' : 'leading-[1.4]'}`}>
                  <span className="inline-block max-md:sticky max-md:left-3">{g.title}</span>
                </th>
              </tr>
              {g.rows.map((r) => (
                // The hint belongs to its own row (group/row): the per-client list sits in a <details> that is
                // a group too, and a plain group-hover there lit every row's hint at once.
                <tr key={r.name} hidden={!isOpen && same(r)} className={`border-t border-line/70 ${rowCls}`}>
                  <th className={`group/row relative px-3 py-3 text-left font-normal max-md:w-[148px] max-md:hyphens-auto sm:px-6 ${stick}`}>
                    <span className="block text-[14px] leading-[1.4]">{r.name}</span>
                    {r.notHere && <span className="mt-0.5 block text-pretty text-[12px] font-medium leading-[1.35] text-muted">{r.notHere}</span>}
                    {r.desc && (
                      <span className="pointer-events-none absolute bottom-full left-4 z-30 mb-1 w-max max-w-[300px] rounded-[10px] border border-line bg-white px-3 py-2 text-[12.5px] leading-[1.45] text-muted opacity-0 shadow-[0_1px_0_rgb(15_16_17/0.04),0_24px_60px_-24px_rgb(15_16_17/0.22)] transition-opacity duration-150 group-hover/row:opacity-100 sm:left-6">
                        {r.desc}
                      </span>
                    )}
                  </th>
                  {r.cells.map((c, k) => (
                    <td key={k} className={`px-3 py-3 text-center ${cellCls} ${col(k)}`}>
                      <Cell v={c} compact={compactHead} />
                    </td>
                  ))}
                </tr>
              ))}
              {folded > 0 && (
                <tr className="border-t border-line/70 align-top">
                  <th className={`px-3 py-3 text-left font-normal max-md:w-[148px] sm:px-6 ${stick}`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen((o) => ({ ...o, [g.title]: !isOpen }))}
                      className="tap inline-flex items-center gap-1.5 text-left text-[13.5px] leading-[1.4] text-muted transition-colors duration-150 hover:text-ink focus-visible:text-ink"
                    >
                      <span>{isOpen ? 'Fäll ihop' : shown === 0 ? `${folded} funktioner som finns i alla planer` : `${folded} till som finns i alla planer`}</span>
                      <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={isOpen ? 'rotate-180' : undefined}>
                        <path d="m3 4.5 3 3 3-3" />
                      </svg>
                    </button>
                  </th>
                  {plans.map((p, k) => (
                    <td key={p.name} className={`px-3 py-3 text-center ${col(k)}`}>
                      {!isOpen && <Cell v />}
                    </td>
                  ))}
                </tr>
              )}
              {g.note && (
                <tr className="border-t border-line/70">
                  <td colSpan={n + 1} className="px-3 py-3 text-[12.5px] leading-[1.5] text-muted sm:px-6">
                    <span className="block max-w-[64ch] max-md:sticky max-md:left-3 max-md:max-w-[calc(100vw-88px)]">{g.note}</span>
                  </td>
                </tr>
              )}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}

/**
 * The plan buttons shown on phones, as theirs: each scrolls the table sideways to its plan, and the plan
 * in view (also after a swipe) is the pressed one.
 */
function PlanSwitch({ plans, anchor, label }: { plans: Plan[]; anchor: RefObject<HTMLDivElement | null>; label: string }) {
  const [sel, setSel] = useState(0)
  const columns = () => [...(anchor.current?.querySelectorAll<HTMLElement>('thead th') ?? [])].slice(1)
  useEffect(() => {
    const box = anchor.current
    if (!box) return
    let frame = 0
    const follow = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const cols = [...box.querySelectorAll<HTMLElement>('thead th')].slice(1)
        if (!cols.length) return
        let best = 0
        let dist = Infinity
        cols.forEach((c, k) => {
          const d = Math.abs(c.offsetLeft - cols[0].offsetLeft - box.scrollLeft)
          if (d < dist) [dist, best] = [d, k]
        })
        setSel(best)
      })
    }
    box.addEventListener('scroll', follow, { passive: true })
    // A reload puts the table back where it was scrolled (keepPlace): the pressed plan follows it.
    follow()
    return () => {
      box.removeEventListener('scroll', follow)
      cancelAnimationFrame(frame)
    }
  }, [anchor])
  const go = (k: number) => {
    const box = anchor.current
    const cols = columns()
    if (!box || !cols[k]) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.scrollTo({ left: cols[k].offsetLeft - cols[0].offsetLeft, behavior: still ? 'auto' : 'smooth' })
    setSel(k)
  }
  return (
    <div className="sticky top-[76px] z-30 mb-3 flex justify-center md:hidden">
      <div role="group" aria-label={label} className="flex gap-1 rounded-full border border-line bg-paper/85 p-1 shadow-sm backdrop-blur-xl">
        {plans.map((p, k) => (
          <button
            key={p.name}
            type="button"
            aria-pressed={k === sel}
            onClick={() => go(k)}
            className={`tap press min-h-9 whitespace-nowrap rounded-full px-3.5 text-[13.5px] transition-colors ${k === sel ? 'bg-white text-ink shadow-[0_1px_2px_rgb(26_20_16/0.12)]' : 'text-muted'}`}
          >
            {p.name.replace(/ (byrå|klient)$/, '')}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Thin bar under the site header that keeps the plan names in view while the table scrolls. */
function StickyPlans({ plans, anchor }: { plans: Plan[]; anchor: RefObject<HTMLDivElement | null> }) {
  const [box, setBox] = useState<{ left: number; width: number; show: boolean }>({ left: 0, width: 0, show: false })
  useEffect(() => {
    const update = () => {
      const el = anchor.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const head = el.querySelector('thead')?.getBoundingClientRect()
      const show = !!head && head.bottom < 68 && r.bottom > 68 + 140
      setBox({ left: r.left, width: r.width, show })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [anchor])
  return (
    <div
      aria-hidden={!box.show}
      inert={!box.show}
      className={`fixed top-[68px] z-30 hidden overflow-hidden rounded-b-[14px] border border-t-0 border-line bg-paper/95 backdrop-blur-md transition-[opacity,transform] duration-150 lg:block ${
        box.show ? 'opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
      }`}
      style={{ left: box.left, width: box.width }}
    >
      <div className="grid h-14 items-center" style={{ gridTemplateColumns: `25% repeat(${plans.length}, 1fr)` }}>
        <span />
        {plans.map((p) => (
          <div key={p.name} className="flex h-full items-center justify-between gap-3 border-l border-line px-4">
            <span className="min-w-0">
              <span className="line-clamp-1 text-[14px]">{p.name}</span>
              <span className="line-clamp-1 text-[12px] text-muted">{p.short}</span>
            </span>
            <SmallLink plan={p} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Compact button for the sticky bar: same look as the big ones, without the key hint. */
function SmallLink({ plan }: { plan: Plan }) {
  const dark = plan.cta.kind === 'start'
  const cls = `press ring-ui inline-flex h-7 shrink-0 items-center rounded-md px-2.5 text-[12.5px] font-medium transition ${
    dark
      ? 'bg-[rgb(28_24_18/0.88)] text-white hover:bg-[rgb(28_24_18/0.8)]'
      : 'bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]'
  }`
  return plan.cta.href.startsWith('/') ? (
    <Link href={plan.cta.href} className={cls}>{plan.cta.label}</Link>
  ) : (
    <a href={plan.cta.href} className={cls}>{plan.cta.label}</a>
  )
}

function FaqBlock({ id, items }: { id: string; items: [string, string][] }) {
  return (
    <section className="mx-auto mt-24 max-w-[760px]">
      <h2 id={id} className="serif text-center h-headline">Frågor och svar</h2>
      <div className="mt-10 border-t border-line">
        {items.map(([q, a]) => (
          <Faq key={q} q={q}>{a}</Faq>
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

function CompanyView() {
  // On a phone the plans sit side by side and it opens on the first one (Open), as theirs.
  const ref = useRef<HTMLDivElement>(null)
  const count = countFeatures(COMPANY_GROUPS)
  return (
    <div className="mt-[38px] sm:mt-12">
      <StickyPlans plans={COMPANY_PLANS} anchor={ref} />
      {/* The plan buttons stay on screen only as long as their table does, as theirs. */}
      <div>
        <PlanSwitch plans={COMPANY_PLANS} anchor={ref} label="Visa plan" />
        <Matrix
          plans={COMPANY_PLANS}
          top={COMPANY_TOP}
          groups={COMPANY_GROUPS}
          caption="Open, Auto och Bolag jämförda funktion för funktion"
          highlight={1}
          tableRef={ref}
          headLabel={
            <span className="text-[13px] font-medium text-muted">
              <span className="tabular-nums">{count}</span> funktioner
            </span>
          }
        />
      </div>

      <div className="mx-auto mt-10 max-w-[760px]">
        <p className="text-[13px] font-medium">Utöver det som ingår</p>
        <dl className="mt-3 grid grid-cols-1 gap-x-10 md:grid-cols-2">
          {EXTRAS.map(([k, v, note]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 border-t border-line/70 py-2.5 text-[13px] leading-[1.45]">
              <dt className="text-muted">
                {k}
                {note && <span className="mt-0.5 block text-[12px] font-medium leading-[1.35]">{note}</span>}
              </dt>
              <dd className="shrink-0 tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[13px] leading-[1.55] text-muted">Alla priser är utan moms.</p>
      </div>

      <div className="mx-auto mt-14 max-w-[760px]">
        <article className="flex h-full flex-col rounded-[14px] border border-line bg-paper p-6 sm:p-8">
          <h2 className="serif text-[20px] leading-[1.05] tracking-[-0.018em] text-ink">Vi bygger bort det som upprepas</h2>
          <p className="mt-2 text-[14.5px] leading-[1.55] text-muted">Med Inhouse står vi för koden, och redovisningen stannar hos er.</p>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-8">
            <p className="flex items-baseline gap-1.5">
              <span className="text-[12.5px] text-muted">från</span>
              <span className="text-[1.75rem] font-medium leading-none tracking-[-0.02em] text-ink tabular-nums">19,999</span>
              <span className="text-[12.5px] text-muted">kr</span>
            </p>
            <Link
              href="/boka?fran=priser"
              className="press ring-ui inline-flex h-8 items-center pointer-coarse:min-h-10 gap-1.5 rounded-md bg-white px-3 text-[13px] font-medium text-[#17140f] shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] transition-shadow hover:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_1px_-1px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07)]"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="2.5" y="3.5" width="11" height="10" rx="1.6" /><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
              </svg>
              Boka genomgång
            </Link>
          </div>
        </article>
      </div>

      <FaqBlock id="fragor-foretag" items={COMPANY_FAQ} />
    </div>
  )
}

/**
 * Everything one client includes, by client type, folded under a button (as theirs). On /priser
 * (Byråer) and on /byraer.
 */
export function ClientList() {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <details className="group mt-8">
      <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-md bg-white px-[18px] text-[14px] font-medium tracking-[-0.003em] shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)] active:scale-[0.97] [&::-webkit-details-marker]:hidden">
        Visa hela listan per klient
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-200 group-open:rotate-180">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <div className="mt-10">
        <PlanSwitch plans={CLIENT_TYPES} anchor={ref} label="Visa klienttyp" />
        <Matrix
          plans={CLIENT_TYPES}
          groups={CLIENT_GROUPS}
          caption="Pris per klient och månad för varje klienttyp"
          tableRef={ref}
          highlight={0}
          headLabel={<span className="text-[13px] font-medium text-muted">Per klient och månad</span>}
          compactHead
          fold={false}
        />
      </div>
    </details>
  )
}

function ByraView() {
  // On a phone it opens on the first plan (Start), as theirs.
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className="mt-12 md:mt-16">
      <StickyPlans plans={BYRA_PLANS} anchor={ref} />
      <div>
        <PlanSwitch plans={BYRA_PLANS} anchor={ref} label="Visa plan" />
        <Matrix
          plans={BYRA_PLANS}
          top={BYRA_TOP}
          groups={BYRA_GROUPS}
          caption="Byråplanerna jämförda rad för rad"
          highlight={1}
          tableRef={ref}
          headLabel={<span className="sr-only">Plan</span>}
          fold={false}
          tint="plan-tint-byra"
          agency
        />
      </div>
      <p className="mt-4 text-[13px] leading-[1.55] text-muted">Årskunder kostar ingenting i någon plan. Klienten betalar ingenting till oss. Alla priser är utan moms.</p>
      <p className="mt-2 text-[13px] text-muted">
        Läs mer om programmet för byråer som vill arbeta med AI:{' '}
        <Link href="/byraer#program" className="text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent">AI-native byrå</Link>
      </p>

      <ClientList />

      <FaqBlock id="fragor-byraer" items={BYRA_FAQ} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type Tab = 'foretag' | 'byraer'

const COMPANY_POINTS: [string, string][] = [
  ['Ett pris för bolaget', 'I Auto ingår användare, revisor och agenter, oavsett hur många ni är.'],
  ['Er data kostar inget', 'API och MCP ingår i alla planer, även den som är gratis.'],
]

export default function Priser() {
  const [tab, setTab] = useState<Tab>(() => (typeof window !== 'undefined' && window.location.hash === '#byraer' ? 'byraer' : 'foretag'))

  const choose = (t: Tab) => {
    setTab(t)
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${t === 'byraer' ? '#byraer' : ''}`)
  }
  // A link to /priser#byraer (the footer's Priser per klient) opens that tab also when this page is
  // already open, as theirs: the router's moves, Back and Forward, and a changed #, all re-read it.
  useEffect(() => {
    const follow = () => setTab(window.location.hash === '#byraer' ? 'byraer' : 'foretag')
    const events = ['pushState', 'popstate', 'hashchange']
    for (const e of events) window.addEventListener(e, follow)
    return () => {
      for (const e of events) window.removeEventListener(e, follow)
    }
  }, [])

  return (
    <main>
      <section id="byraer" className="scroll-mt-24 pb-20 pt-14 md:pb-28 md:pt-20">
        <Container>
          <div className="mx-auto max-w-[820px] text-center">
            <div role="tablist" aria-label="Priser för" className="mx-auto inline-flex rounded-[10px] bg-[rgb(28_24_18/0.06)] p-1">
              {(
                [
                  ['foretag', 'Företag'],
                  ['byraer', 'Byråer'],
                ] as [Tab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  id={`flik-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  aria-controls={`vy-${id}`}
                  onClick={() => choose(id)}
                  className={`tap press rounded-[7px] px-4 py-1.5 text-[14px] font-medium transition-colors duration-150 ${
                    tab === id ? 'bg-white text-ink shadow-[0_0_0_0.5px_rgb(28_24_18/0.1),0_1px_2px_rgb(28_24_18/0.08)]' : 'text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {/* The heading follows the tab, as theirs: the agency plans have one of their own. */}
            <h1 className="serif mx-auto mt-8 max-w-[18ch] h-display-xxl text-balance">
              {tab === 'byraer' ? 'Ett pris per klient.' : 'Enkla priser.'}
            </h1>
            {tab === 'byraer' ? (
              <p className="mx-auto mt-5 max-w-[48ch] text-[17px] leading-[1.55] text-muted">Planer för byråns hela portfölj. Era klienter betalar inget till oss.</p>
            ) : (
              // As theirs since 17 Dec: two short points under the heading, each under a hairline.
              <ul className="mt-16 grid gap-x-10 gap-y-6 text-left sm:-mx-5 sm:mt-[52px] sm:grid-cols-2">
                {COMPANY_POINTS.map(([a, b]) => (
                  <li key={a} className="border-t border-line pt-[18px] max-sm:first:border-t-0 max-sm:first:pt-0">
                    <p className="text-[16px] font-medium leading-[1.35] text-ink">{a}</p>
                    <p className="mt-1.5 text-[14.5px] leading-[1.45] text-muted">{b}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div id={`vy-${tab}`} role="tabpanel" aria-labelledby={`flik-${tab}`}>
            {tab === 'foretag' ? <CompanyView /> : <ByraView />}
          </div>
        </Container>
      </section>

      <FinalCta />
    </main>
  )
}
