// Articles on /blogg: title, lead and dates. The text of each is in
// articles/<slug>.ts, one file each, so the main bundle (which reads the titles) stays light.
// Each is our own text. Facts about SIE and the
// bokföringslag follow the repo's Swedish skills (.claude/skills/), checked
// 2026-12-10. The AI articles follow the app's MCP server, v1 API and agent
// workflows (src/lib/agent-skills/workflows), checked 2026-12-11.
// The byrå articles, checked 2026-12-11, follow the white label code
// (src/lib/branding, src/app/api/byra/brand: the byrå sets logo and app name,
// we set domain, font pair and colour), the client list, Registrering and
// kundkännedom (src/lib/clients), byrå billing per client company (no price in
// code, so none in the text), MCP proposals and the Behandlingshistorik.
// The growth articles, checked 2026-12-11, follow the v1 reports and measures
// (src/lib/measures: liquid_funds, operating_expenses, net_revenue), the
// 13-week likviditetsprognos (src/lib/forecast), Nyckeltal (src/lib/reports/
// kpi.ts: days of expenses, never runway in months), dimensions and Resultat
// per dimension (src/lib/dimensions), the overdue invoice list and the
// räntefaktura (src/lib/invoices). The app sends no reminders yet: the sender
// is switched off (src/lib/invoices/reminders-enabled.ts).
// The three move articles (Fortnox, Spiris, Bokio), checked 2026-12-12, follow the app's import
// guides on /lathund (lathundBodies.ts) and the move pages under /byt.
// Blocks: a paragraph, a list, a heading, a code example, a prompt or an address to copy into an AI, a note,
// a table, or the short version that opens a dev article. In running text, `backticks` mark a name or a
// value that is shown as code (BlogPost.tsx); the FAQ answers stay plain, since they go into structured data.

export type Block =
  | { p: string }
  | { h: string }
  // A step under a heading, as theirs (their h3).
  | { h3: string }
  // What you write to an assistant, or what it answers, set off as theirs (their blockquote).
  | { quote: string }
  | { ul: string[] }
  | { ol: string[]; start?: number }
  | { code: string }
  // An address to paste into an AI app: wraps, with a copy button under it, as theirs.
  | { address: string }
  | { prompt: string }
  | { note: string }
  // The short version at the top of an article, as theirs on the dev blog: bold words, then the rest.
  | { tldr: string; bold: string }
  // A table, as theirs on the dev blog: the first row is the head.
  | { table: string[][] }

export type Post = {
  slug: string
  // 'utvecklare' is the dev blog (/blog); the others are /blogg.
  topic: 'byta-system' | 'byra' | 'tillvaxt' | 'ai' | 'utvecklare'
  type: 'Pelarsida' | 'Artikel'
  title: string
  lead: string
  description: string
  date: string
  minutes: number
}

/** The dev blog's pillar for each of its articles (DevBlog.tsx groups by it; an article lists its own pillar first). */
export const DEV_PILLAR_OF: Record<string, 'kvittojakt' | 'api'> = {
  kvittojakten: 'kvittojakt',
  'ekonomiavdelning-i-claude': 'kvittojakt',
  'personlig-agent-som-bokforare': 'kvittojakt',
  'bokforingen-som-api': 'api',
  'bokforing-i-er-saas': 'api',
  'bygga-pa-en-oppen-huvudbok': 'api',
}

export const POSTS: Post[] = [
  {
    slug: 'bokforingen-som-api',
    topic: 'utvecklare',
    type: 'Pelarsida',
    title: 'Bokföringen som API',
    lead: 'Dubbel bokföring efter svenska regler, med öppen källkod under AGPL, ett REST-API och en MCP-server. Här är vad som gäller för allt du bygger, och var du börjar.',
    description: 'Vad bokföring.ai erbjuder den som bygger: REST-API och MCP-server på samma huvudbok, nycklar och OAuth, dry-run, idempotens, förslag som en person godkänner, webhooks och SIE4.',
    date: '2026-12-12',
    minutes: 5,
  },
  {
    slug: 'kvittojakten',
    topic: 'utvecklare',
    type: 'Pelarsida',
    title: 'Kvittojakten: låt AI:n hitta kvittona som saknas',
    lead: 'Kvittojakten skickar din AI efter underlagen som bokföringen saknar: i mejlen, i leverantörernas portaler och bland kvittobilderna på din Mac. Den föreslår varje koppling, och du godkänner.',
    description: 'Så fungerar Kvittojakten: AI:n får en lista över verifikat utan underlag, letar i mejl, portaler och bilder och lägger varje koppling som ett förslag du godkänner.',
    date: '2026-12-12',
    minutes: 7,
  },
  {
    slug: 'personlig-agent-som-bokforare',
    topic: 'utvecklare',
    type: 'Artikel',
    title: 'Gör din personliga AI-agent till din bokförare',
    lead: 'dots och Muse har just kommit till EU. Koppla din personliga AI-agent till bokföringen, ge den en prompt och godkänn det den förbereder. Så gör du i båda, prompterna och reglerna vi håller oss till.',
    description: 'Så kopplar du OpenAI:s dots eller Metas Muse till bokföring.ai via MCP: adresserna, prompten för en första genomgång, ett schema varje måndag och reglerna som gör att inget bokförs utan ditt godkännande.',
    date: '2026-12-12',
    minutes: 5,
  },
  {
    slug: 'ekonomiavdelning-i-claude',
    topic: 'utvecklare',
    type: 'Artikel',
    title: 'En ekonomiavdelning i Claude',
    lead: 'En bokförare, en kvittojägare och en controller, som tre schemalagda prompter i Claude kopplade till bokföring.ai. Kopiera prompterna, lägg dem på schema och godkänn själv det de förbereder.',
    description: 'Tre roller i Claude som sköter bokföringen åt dig: bokföraren, kvittojägaren och controllern. Prompterna, schemat och reglerna, med allt som förslag du godkänner i bokföring.ai.',
    date: '2026-12-12',
    minutes: 7,
  },
  {
    slug: 'bokforing-i-er-saas',
    topic: 'utvecklare',
    type: 'Artikel',
    title: 'Bokföring inbyggd i er SaaS-tjänst',
    lead: 'Vad som krävs för att lägga svensk bokföring i er egen tjänst i dag: bolag som skapas med ett anrop, nycklar med avgränsade behörigheter, webhooks, och det som fortfarande ligger på er.',
    description: 'Så bygger ni in bokföring i en SaaS-tjänst: bolag via POST /api/v1/companies, nycklar och behörigheter, testnycklar, webhooks, BankID-stegen som kunden gör själv och gränssnittet ni bygger.',
    date: '2026-12-12',
    minutes: 4,
  },
  {
    slug: 'bygga-pa-en-oppen-huvudbok',
    topic: 'utvecklare',
    type: 'Artikel',
    title: 'Att bygga på en öppen svensk huvudbok',
    lead: 'En rundtur för utvecklare: stacken, egen drift med Docker, nycklar och behörigheter, och det som kontrollerna aldrig släpper igenom, vem som än skriver.',
    description: 'Så är bokföring.ai byggt för den som bygger: Next.js och Postgres, egen drift med Docker och Supabase, nycklar och behörigheter, kontrollerna före varje skrivning, förslag som väntar på godkännande och när du väljer REST eller MCP.',
    date: '2026-12-12',
    minutes: 5,
  },
  {
    slug: 'byta-bokforingsprogram',
    topic: 'byta-system',
    type: 'Pelarsida',
    title: 'Byta bokföringsprogram 2026: hela bytet, steg för steg',
    lead: 'Ett byte av bokföringsprogram kräver sällan mer än två timmars eget arbete, utspritt över några veckor. Här är vad som följer med, vad du ska kontrollera och hur det går till.',
    description: 'Så byter du bokföringsprogram steg för steg: när det är dags, SIE-filen och kopplingarna, banken och Skatteverket, parallellkörningen och när du kan säga upp det gamla.',
    date: '2026-12-10',
    minutes: 4,
  },
  {
    slug: 'installera-som-app',
    topic: 'byta-system',
    type: 'Artikel',
    title: 'Så installerar du bokföring.ai som app på datorn',
    lead: 'Ingen nedladdning och ingen installationsfil. Webbläsaren gör bokföring.ai till ett program med egen ikon och eget fönster, på Mac, Windows, iPhone och iPad.',
    description: 'Installera bokföring.ai som app från Chrome, Edge eller Safari: egen ikon i Dock eller aktivitetsfältet, eget fönster och alltid samma version som på webben.',
    date: '2026-12-12',
    minutes: 3,
  },
  {
    slug: 'sie4-forklarad',
    topic: 'byta-system',
    type: 'Artikel',
    title: 'SIE4-filen förklarad: det här står i den',
    lead: 'SIE är formatet som gör att svensk bokföring kan flytta mellan program. Så här läser du en SIE4-fil, och här är det som brukar gå fel.',
    description: 'Vad en SIE4-fil innehåller, rad för rad: kontoplan, balanser, verifikat och transaktioner. Plus teckenkodningen, #FLAGGA och vad filen inte tar med sig.',
    date: '2026-12-10',
    minutes: 5,
  },
  {
    slug: 'flytta-fran-spiris',
    topic: 'byta-system',
    type: 'Artikel',
    title: 'Flytta från Spiris, tidigare Visma eEkonomi',
    lead: 'Spiris är det nya namnet på Visma eEkonomi. Därifrån flyttar bokföringen med SIE-filer, och kunder och fakturor kan hämtas genom en koppling. Så går det till, och det här följer inte med.',
    description: 'Så flyttar du från Spiris (Visma eEkonomi): SIE4-filer år för år, kopplingen för kunder och fakturor, underlagen som inte följer med och avstämningen efteråt.',
    date: '2026-12-12',
    minutes: 5,
  },
  {
    slug: 'flytta-fran-fortnox',
    topic: 'byta-system',
    type: 'Artikel',
    title: 'Flytta från Fortnox: vad som följer med, och vad du gör före',
    lead: 'Från Fortnox går flytten genom en koppling i stället för filer. Verifikat, kunder, leverantörer, fakturor och underlag hämtas direkt. Här är vad du förbereder och vad du kontrollerar efteråt.',
    description: 'Så flyttar du bokföringen från Fortnox: tillägget som krävs, vilka år och register som följer med, underlagen, parallellkörning och avstämningen innan Fortnox sägs upp.',
    date: '2026-12-12',
    minutes: 4,
  },
  {
    slug: 'fran-bokio',
    topic: 'byta-system',
    type: 'Artikel',
    title: 'Från Bokio: när bolaget har vuxit ur sitt första program',
    lead: 'Bokio passar många bolag i början. När fler personer, en byrå eller egna AI-agenter ska in i bokföringen kan det vara dags att byta. Så flyttar du, och det här behöver du först.',
    description: 'Så flyttar du från Bokio: planen som kopplingen kräver, SIE-filer för verifikaten, kunder, fakturor och underlag via kopplingen, och vad du gör efteråt.',
    date: '2026-12-12',
    minutes: 4,
  },
  {
    slug: 'redovisningsbyra-med-ai',
    topic: 'byra',
    type: 'Pelarsida',
    title: 'Redovisningsbyrån när AI gör grovjobbet',
    lead: 'När agenterna konterar och stämmer av flyttar byråns värde till granskningen, rådgivningen och det byrån bygger åt klienterna. Så ser förändringen ut, och så kommer ni igång.',
    description: 'Vad AI förändrar för en redovisningsbyrå: det manuella blir billigt, tre tjänster att sälja i stället, pris efter värde och ansvaret som ligger kvar.',
    date: '2026-12-11',
    minutes: 5,
  },
  {
    slug: 'white-label-for-byraer',
    topic: 'byra',
    type: 'Artikel',
    title: 'White label för redovisningsbyråer: så fungerar det',
    lead: 'Med white label är det byrån klienten möter, inte vi. Här är inställningarna, vägen in för en ny klient, vem som ansvarar för vad och var affären finns.',
    description: 'White label för redovisningsbyråer: domän, logga och appnamn, hur en ny klient läggs upp, kundkännedomen, personuppgifterna och om vi skulle försvinna.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'bokforing-for-tillvaxt',
    topic: 'tillvaxt',
    type: 'Pelarsida',
    title: 'Bokföringen som verktyg för tillväxt',
    lead: 'Huvudboken är den mest kompletta bilden av bolaget som finns. Kan den läsas medan det händer kan den styra priser, likviditet och uppföljning, och inte bara deklarationerna.',
    description: 'Därför är huvudboken bolagets bästa data, vad du kan läsa ur den direkt, sex saker att bygga ovanpå och hur reglerna och tillväxten går ihop.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'runway-och-burn',
    topic: 'tillvaxt',
    type: 'Artikel',
    title: 'Runway och burn: räkna dem ur huvudboken',
    lead: 'Hur länge räcker pengarna? Svaret finns redan i bokföringen. Så räknar du runway och burn ur huvudboken, och så får du siffran varje vecka utan ett kalkylark.',
    description: 'Formeln för runway och burn, vad Nyckeltal och likviditetsprognosen redan visar, tre mått att hämta ur API:t, ett färdigt skript och misstagen att undvika.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'paminnelser-med-agent',
    topic: 'tillvaxt',
    type: 'Artikel',
    title: 'Förfallna fakturor: låt en agent sköta påminnelserna',
    lead: 'En agent kan gå igenom kundfakturorna varje morgon och skicka rätt påminnelse i rätt tid. Bokföringen har uppgifterna om vem som ska betala vad, och resten bygger du själv.',
    description: 'Så bygger du en agent för påminnelser: trappan i tre steg, reglerna för avgift och ränta, förfallna fakturor ur API:t och ett skript med eget minne.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'bruttomarginal-per-kund',
    topic: 'tillvaxt',
    type: 'Artikel',
    title: 'Bruttomarginal per kund: vad varje kund lämnar kvar',
    lead: 'Du vet vad varje kund betalar, men inte alltid vad den lämnar kvar. Märk intäkterna och de direkta kostnaderna med kunden, så räknas marginalen ut kund för kund.',
    description: 'Så räknar du bruttomarginal per kund i bokföringen: vad som är en direkt kostnad, en dimension för kunden, märkningen av intäkter och kostnader och rapporten.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'bokforing-med-ai',
    topic: 'ai',
    type: 'Pelarsida',
    title: 'Bokföring med AI: när agenten gör jobbet',
    lead: 'När agenter gör bokföringsarbetet ser en huvudbok med fasta regler till att lagen följs. Så fungerar det, och det här behöver du för att komma igång.',
    description: 'Så fungerar bokföring när AI-agenter gör arbetet: varför de gamla programmen inte räcker, vem som gör vad, hur kontering, avstämning och moms går till och varför lagkraven är grunden.',
    date: '2026-12-11',
    minutes: 5,
  },
  {
    slug: 'mcp-server-for-bokforing',
    topic: 'ai',
    type: 'Artikel',
    title: 'MCP-server för bokföring: vad det är och vad det ändrar',
    lead: 'Med MCP kan en AI-agent använda bokföringen som verktyg med en bestämd form. Här finns fler än 200 sådana, och allt som skrivs väntar på ditt ja.',
    description: 'Vad en MCP-server är, varför MCP och inte bara REST, vilka verktyg som finns, hur förslag och godkännande fungerar, varför du börjar med läsrätt och hur du kopplar in den.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'claude-och-chatgpt-i-bokforingen',
    topic: 'ai',
    type: 'Artikel',
    title: 'Claude och ChatGPT i bokföringen: tre arbetsflöden',
    lead: 'Claude eller ChatGPT kopplas till bokföringen med MCP. Här är tre arbetsflöden med riktiga kontonummer, så går godkännandet till, och så kommer du igång.',
    description: 'Claude och ChatGPT i bokföringen: skillnaden mellan REST och MCP, tre arbetsflöden (månadsavslut, avstämning, runway), risknivåerna i godkännandet och hur du kopplar in assistenten.',
    date: '2026-12-11',
    minutes: 4,
  },
  {
    slug: 'bokforing-med-n8n-och-make',
    topic: 'ai',
    type: 'Artikel',
    title: 'Bokföring med n8n och Make: tre recept som håller',
    lead: 'Tre recept för Make och n8n mot vårt API: Stripe bokfört rätt, leverantörsfakturor från inkorgen och runway i Slack varje morgon.',
    description: 'Tre recept för n8n och Make mot bokföringens API: Stripe bokfört i tre affärshändelser, leverantörsfakturor från inkorgen med förhandsgranskning och runway i Slack varje morgon.',
    date: '2026-12-11',
    minutes: 7,
  },
  {
    slug: 'ai-bokforing-2026',
    topic: 'ai',
    type: 'Artikel',
    title: 'AI-bokföring 2026: tre nivåer och vad de kräver',
    lead: 'Ordet används om allt från ett förslag på konto till en agent som sköter hela månaden. Här är tre nivåer, vad som skiljer dem och vad systemet måste klara på varje.',
    description: 'Vad AI-bokföring betyder 2026: förslag på konto, hela arbetsflöden och bokföringen som byggsten. Vad det inte är, varför det fungerar nu och hur du börjar.',
    date: '2026-12-12',
    minutes: 4,
  },
]

export const postHref = (p: Post) => (p.topic === 'utvecklare' ? `/blog/${p.slug}` : `/blogg/${p.slug}`)
export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug)
