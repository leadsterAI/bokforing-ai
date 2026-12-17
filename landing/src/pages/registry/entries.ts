import { NAME, MCP_URL } from '../../brand-core'

// The registry, as theirs: MCP servers, skills and workflows that work with the ledger. Each entry has
// a card on /community/registry and a page of its own, /community/registry/<slug>; its long text is
// in ./bodies/<slug>.ts, fetched when the page opens. Every entry exists: in the app's own code (the
// server, its workflows and its knowledge skills), or with the one who built it.

export type Kind = 'mcp' | 'skill' | 'workflow'
export type Persona = 'founder' | 'finance' | 'byra' | 'developer'
export type AuthorId = 'bokforing' | 'communityn' | 'alimpolat'

export interface Entry {
  slug: string
  title: string
  /** The card's text and the page's lead. */
  desc: string
  kind: Kind
  author: AuthorId
  status: 'live' | 'beta'
  personas: Persona[]
  /** Writes to the ledger (always as suggestions someone approves). */
  writes?: boolean
  /** When this entry's text was last gone through, YYYY-MM-DD. */
  updated: string
  version?: string
  /** The page's install box. */
  install?: string
  /** The page's Källa box (where its text or code can be read) and Mer box (more about it), as theirs. */
  source?: string
  more?: string
  featured?: boolean
  /** Words the search on the index also matches. */
  keywords?: string[]
}

export interface Author {
  id: AuthorId
  name: string
  /** Shown after "Byggt av <name> ·". */
  role: string
  lead: string
  place?: string
  link?: { href: string; label: string }
}

export const AUTHORS: Record<AuthorId, Author> = {
  bokforing: {
    id: 'bokforing',
    name: NAME,
    role: 'Teamet',
    lead: 'Vi bygger en svensk huvudbok som AI-agenter kan arbeta i. Koden är öppen, under AGPL-3.0.',
    link: { href: '/om', label: 'Om oss' },
  },
  communityn: {
    id: 'communityn',
    name: 'Communityn',
    role: 'Öppen källkod',
    lead: 'Kunskap om svensk bokföring för agenter, skriven av communityn bakom den öppna koden som appen bygger på. Fritt att använda under MIT-licensen, med eller utan bokföring.ai.',
    link: { href: '/instruktioner', label: 'Alla instruktioner' },
  },
  alimpolat: {
    id: 'alimpolat',
    name: 'Alim Polat',
    role: 'Grundare',
    lead: 'Bygger bankstatementsheet.com, som gör kontoutdrag i PDF till Excel, CSV och OFX och stämmer av resultatet mot utdragets egna siffror innan något lämnar tjänsten.',
    place: 'Stockholm',
    link: { href: 'https://bankstatementsheet.com', label: 'bankstatementsheet.com' },
  },
}

export const KINDS: Record<Kind, { one: string; title: string; lead: string }> = {
  mcp: { one: 'MCP-server', title: 'MCP-servrar.', lead: 'Servrar som en agent kan koppla in direkt.' },
  skill: { one: 'Skill', title: 'Skills.', lead: 'SKILL.md-paket för Claude, Codex och andra agenter.' },
  workflow: { one: 'Workflow', title: 'Workflows.', lead: 'Recept för n8n, Make eller ett eget schema.' },
}
export const PERSONAS: Record<Persona, string> = { founder: 'Grundare', finance: 'Ekonomi', byra: 'Byrå', developer: 'Utvecklare' }
export const ORDER: Kind[] = ['mcp', 'skill', 'workflow']

// How a person reaches the team's flows: our MCP server in Claude Code. In Claude, ChatGPT and the
// others it is a connector (/docs/api/connect-claude).
const CONNECT = `claude mcp add --transport http bokforing \\\n  "${MCP_URL}&client=claude-code"`
const UPDATED = '2026-12-12'

// The knowledge skills: the same files the app's agent reads; their text is on /instruktioner/<slug>.
const knowledge = (slug: string, title: string, desc: string, personas: Persona[], keywords: string[] = []): Entry => ({
  slug,
  title: `${slug}: ${title}`,
  desc,
  kind: 'skill',
  author: 'communityn',
  status: 'live',
  personas,
  updated: UPDATED,
  source: `/instruktioner/${slug}`,
  more: '/instruktioner#kunskap',
  keywords,
})

export const ENTRIES: Entry[] = [
  {
    slug: 'mcp-server',
    title: `MCP-servern för ${NAME}`,
    desc: 'Hela bokföringen som verktyg för agenter: verifikat, fakturor, leverantörer, moms, lön och rapporter. Inloggning med OAuth 2.1 och PKCE, eller med en API-nyckel. Läggs till som connector i Claude, ChatGPT och Grok, och i Claude Code och Cursor.',
    kind: 'mcp',
    author: 'bokforing',
    status: 'live',
    personas: ['developer', 'founder', 'byra'],
    writes: true,
    updated: UPDATED,
    install: CONNECT,
    more: '/docs/api/connect-claude',
    featured: true,
    keywords: ['oauth', 'connector', 'claude', 'chatgpt', 'cursor', 'api-nyckel'],
  },
  {
    slug: 'bank-statement-sheet-mcp',
    title: 'Bank Statement Sheet',
    desc: 'Läser kontoutdrag i PDF och ger tillbaka transaktionerna med ett besked om siffrorna går ihop. Varje omvandling räknas mot utdragets egna tryckta siffror: det löpande saldot där banken skriver ut ett, annars kontots summor. Stämmer summorna inte släpps inga rader alls, och en agent får be om dem särskilt. Tänkt som steget före bankimporten: CSV-filen som kommer ut läses in under Bankfil.',
    kind: 'mcp',
    author: 'alimpolat',
    status: 'beta',
    personas: ['developer', 'byra', 'finance'],
    writes: false,
    updated: UPDATED,
    version: '0.1.0',
    install: 'npx -y bank-statement-sheet-mcp',
    more: 'https://bankstatementsheet.com',
    keywords: ['pdf', 'kontoutdrag', 'csv', 'bank'],
  },
  knowledge(
    'swedish-year-end-closing',
    'bokslut för aktiebolag och enskild firma',
    'Svenskt bokslut för en agent. Lagrummen (BFL, ÅRL, K1, K2 och K3), stängningen steg för steg med BAS-kontonas nummer, varje bokslutspost, skatten (bolagsskatt, egenavgifter, räntefördelning, expansionsfond och periodiseringsfond), förenklat årsbokslut enligt K1, årsredovisning eller NE-bilaga, sista dagar för inlämning, SIE4-export och vad som skiljer K2 från K3.',
    ['finance', 'byra', 'founder'],
    ['bokslut', 'årsbokslut', 'k2', 'k3'],
  ),
  knowledge(
    'swedish-vat',
    'moms, EU-handel och omvänd skattskyldighet',
    'Svensk moms för en agent. Momssatserna, med den tillfälliga sexan på livsmedel, momsperioder och sista dagar, EU-handel (omvänd skattskyldighet för varor och tjänster, trepartshandel och OSS), moms vid import och export, representation med taket på 300 kr, blandad verksamhet med proportionellt avdrag (HFD 2023 ref. 45), jämkning av ingående moms och hur rutorna 05 till 62 i momsdeklarationen hör ihop med BAS 26xx.',
    ['finance', 'byra', 'founder', 'developer'],
    ['moms', 'reverse charge', 'oss'],
  ),
  knowledge(
    'swedish-tax-planning',
    'periodiseringsfond, 3:12 och koncernbidrag',
    'Skatteplanering i aktiebolag. Periodiseringsfond (IL 30 kap., högst 25 % i avsättning, åter senast det sjätte året, schablonintäkten), överavskrivningar (30- och 20-regeln, BAS 2150 och 8850), koncernbidrag (IL 35 kap., mer än 90 % ägt), 3:12-reglerna med gränsbelopp, K10, löneunderlag och 2026 års reform, gränserna för ränteavdrag och kapitalförsäkring.',
    ['founder', 'finance', 'byra'],
    ['skatt', 'k10', 'utdelning'],
  ),
  knowledge(
    'swedish-sru-filing',
    'SRU-filer till Skatteverket',
    'Så byggs SRU-filerna till Skatteverket. De två filerna INFO.SRU och BLANKETTER.SRU, fältkoderna för INK2, INK2R och INK2S, hur BAS-kontona förs över till SRU-koder, teckenkodningen ISO 8859-1, belopp i hela kronor utan öre, organisationsnummer med tolv siffror, blankettens perioder P1 till P4 och posterna #BLANKETT, #BLANKETTSLUT och #UPPGIFT.',
    ['developer', 'byra', 'finance'],
    ['ink2', 'deklaration'],
  ),
  knowledge(
    'swedish-sie-import-export',
    'SIE4 in och ut',
    'SIE4-formatet från grunden. Alla posttyper (#VER, #TRANS, #IB, #UB, #RES, #KONTO, #RAR, #FLAGGA, #KSUMMA och #SRU), typerna 1, 2, 3, 4E och 4I, att känna igen teckenkodningen (CP437, UTF-8 eller Latin-1) och laga trasiga tecken, att balansen går ihop, att ingående balans följer utgående, flytt av flera år och spårbarheten BFL kräver.',
    ['developer', 'byra'],
    ['sie', 'import', 'export', 'migrering'],
  ),
  knowledge(
    'swedish-project-accounting',
    'projektredovisning och vinstavräkning',
    'Projektredovisning på svenska. Projektkoder som dimension på bokföringsraderna, pågående arbeten, intäkter från fastprisuppdrag enligt K2 (huvudregel eller alternativregel) och K3 (successiv vinstavräkning), entreprenader, kontona BAS 1470, 1620, 2420, 2450 och 4970 och dimensionerna i SIE4 (#DIM 6 och #OBJEKT).',
    ['finance', 'byra', 'developer'],
    ['projekt', 'dimensioner'],
  ),
  knowledge(
    'swedish-payroll',
    'lön, arbetsgivaravgifter och förmåner',
    'Svensk lön för en agent. Arbetsgivardeklarationen (AGI), arbetsgivaravgifterna på 31,42 %, skatteavdrag efter tabell, förmåner (bil, kost och friskvård), semesterlöneskuld, OB och övertid, traktamente, utlägg och milersättning, F-skatt mot A-skatt, BAS-konton i 7000-serien, avdrag före och efter skatt, löneväxling och sjuklön.',
    ['finance', 'byra', 'founder'],
    ['lön', 'agi', 'förmåner'],
  ),
  knowledge(
    'swedish-invoice-compliance',
    'krav på fakturan, kreditfaktura och Peppol',
    'Vad en svensk faktura ska innehålla. Uppgifterna som 17 kap. 24 § mervärdesskattelagen (2023:200) kräver, förenklad faktura, kreditfaktura och ändringsfaktura, självfakturering, Peppol BIS 3.0 mot offentlig sektor och företag, ROT och RUT med fakturamodellen och BAS 1513, och omvänd skattskyldighet för bygg, EU-handel och elektronik.',
    ['finance', 'byra', 'founder'],
    ['faktura', 'peppol', 'rot', 'rut'],
  ),
  knowledge(
    'swedish-financial-reporting',
    'årsredovisning, Bolagsverket och INK2',
    'Den finansiella rapporteringen. Årsredovisning enligt K2 eller K3 (uppställning, noter, förvaltningsberättelse och underskrifter), inlämningen till Bolagsverket (sista dagar, förseningsavgift, iXBRL, revisionsplikt och tvångslikvidation) och blanketten INK2, med fälten i INK2R och INK2S och de skattemässiga justeringarna.',
    ['finance', 'byra', 'founder'],
    ['årsredovisning', 'bolagsverket', 'ink2'],
  ),
  knowledge(
    'swedish-asset-accounting',
    'anläggningstillgångar och avskrivningar',
    'Svensk anläggningsredovisning. Avskrivning enligt plan, överavskrivning (2150 och 8850), 30- eller 20-regeln mot restvärdesavskrivning på 25 %, BAS 10xx till 12xx och 78xx, registret enligt BFL och BFNAR 2013:2, förbrukningsinventarier under ett halvt prisbasbelopp, leasing i K2, K3 och IFRS 16, komponenter och försäljning med moms.',
    ['finance', 'byra', 'developer'],
    ['avskrivning', 'inventarier', 'leasing'],
  ),
  knowledge(
    'swedish-accounting-compliance',
    'grunderna i svensk bokföring',
    'Svensk bokföringsrätt för agenter. Bokföringslagen, BFNAR, BAS-kontoplanen, K2 och K3, momsdeklarationen, vem som är bokföringsskyldig, verifikationer, löpande bokföring och årsbokslut. Skrivet för utvecklare som bygger bokföringsprogram för Sverige.',
    ['developer', 'byra', 'finance'],
    ['bfl', 'bfnar', 'bas', 'verifikation'],
  ),
  {
    slug: 'lon-och-agi',
    title: 'Lön och AGI varje månad',
    desc: `Löneflödet som MCP-servern ger din agent. Går igenom månadens lönekörning, låter ${NAME} räkna skatteavdrag och arbetsgivaravgifter, lägger bokningen som förslag och tar fram underlaget till arbetsgivardeklarationen med rätt sista dag. AGI-filen lämnar du in på Skatteverkets webbplats, eftersom kopplingen dit inte finns här än.`,
    kind: 'skill',
    author: 'bokforing',
    status: 'live',
    personas: ['byra', 'finance', 'founder'],
    writes: true,
    updated: UPDATED,
    install: CONNECT,
    keywords: ['lön', 'agi', 'arbetsgivardeklaration', 'payroll-monthly'],
  },
  {
    slug: 'periodiseringsfond',
    title: 'Periodiseringsfond i årsbokslutet',
    desc: `Årsbokslutet för aktiebolag, med en kontroll först av att året går att stänga. Förslaget på bokslutsdispositioner kommer från ${NAME}: återföringar som måste göras, en avsättning på upp till 25 % av det skattemässiga överskottet och bolagsskatten på 20,6 % på det som blir kvar. Du väljer, och varje bokning väntar på ditt godkännande.`,
    kind: 'skill',
    author: 'bokforing',
    status: 'live',
    personas: ['founder', 'byra'],
    writes: true,
    updated: UPDATED,
    install: CONNECT,
    keywords: ['bokslut', 'skatt', 'year-end-close', 'tax-planning'],
  },
  {
    slug: 'manadsbokslut',
    title: 'Månadsbokslut som checklista',
    desc: 'Månadsflödet som MCP-servern ger din agent. Går igenom månaden mot bolagets egna siffror: allt bokfört med underlag, banken avstämd, luckor i verifikatserien förklarade och resultatet jämfört med förra månaden. Varje ändring är ett förslag du godkänner, och sist låser du själv månaden.',
    kind: 'skill',
    author: 'bokforing',
    status: 'live',
    personas: ['founder', 'byra', 'finance'],
    writes: true,
    updated: UPDATED,
    install: CONNECT,
    source: '/instruktioner#arbetsfloden',
    keywords: ['månadsavslut', 'avstämning', 'month-end-close'],
  },
  {
    slug: 'momsdeklaration',
    title: 'Momsdeklarationen, ruta för ruta',
    desc: 'Momsflödet som MCP-servern ger din agent. Tar fram underlaget ur huvudboken, stämmer av rutorna mot 26xx-kontona och mot förra perioden och pekar ut det som avviker. Varje bokning blir ett förslag du godkänner, och deklarationen lämnar du in på Skatteverkets webbplats, eftersom kopplingen dit inte finns här än.',
    kind: 'skill',
    author: 'bokforing',
    status: 'live',
    personas: ['founder', 'finance', 'byra'],
    writes: true,
    updated: UPDATED,
    install: CONNECT,
    source: '/instruktioner#arbetsfloden',
    keywords: ['moms', 'kvartalsmoms', 'skatteverket', 'quarterly-vat-review'],
  },
  {
    slug: 'revisorspaket-sie',
    title: 'Revisorspaket med SIE4 på schema',
    desc: 'Ett recept för ett paket till revisorn som bara läser: SIE4-filen, behandlingshistoriken och balans- och resultaträkningen hämtas från REST-API:t på schema och skickas med din egen e-posttjänst. Vill du ha allt i en zip med underlagen tar en agent fram den via MCP.',
    kind: 'workflow',
    author: 'bokforing',
    status: 'live',
    personas: ['byra', 'finance'],
    writes: false,
    updated: UPDATED,
    more: '/docs/api/reference/reports',
    keywords: ['revisor', 'sie', 'n8n', 'make'],
  },
  {
    slug: 'runway-till-slack',
    title: 'Runway till Slack varje morgon',
    desc: 'Ett recept för n8n eller ett eget schema: varje vardag klockan 08 hämtas nyckeltalen från REST-API:t, runway räknas från kassan och snittet av de tre senaste hela månadernas nettoutflöde, och en rad med trendpil postas i Slack. Bara läsning.',
    kind: 'workflow',
    author: 'bokforing',
    status: 'live',
    personas: ['founder'],
    writes: false,
    updated: UPDATED,
    more: '/docs/api/reference/reports',
    keywords: ['runway', 'slack', 'kassa', 'n8n'],
  },
]

export const entryBySlug = (slug: string) => ENTRIES.find((e) => e.slug === slug)
export const entriesBy = (author: AuthorId) => ENTRIES.filter((e) => e.author === author)
export const entryHref = (e: Pick<Entry, 'slug'>) => `/community/registry/${e.slug}`
export const authorHref = (id: AuthorId) => `/community/registry/byggt-av/${id}`

/** Three more for the foot of an entry's page: the same kind first, in the index's order. */
export function moreLike(e: Entry): Entry[] {
  const others = ENTRIES.filter((x) => x.slug !== e.slug)
  return [...others.filter((x) => x.kind === e.kind), ...others.filter((x) => x.kind !== e.kind)].slice(0, 3)
}

const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']
export function fmtDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return `${day} ${MONTHS[m - 1]} ${y}`
}
