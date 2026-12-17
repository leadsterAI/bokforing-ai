// The text of the article bokforingen-som-api; its title, lead and date are in ../blogPosts.ts.
// Dev blog. Laid out as theirs (the same sections, in the same order and about as long), in our own
// words. Checked 2026-12-13 against the app's v1 API (530 endpoints, OpenAPI 3.1), the error
// registry (2200+ codes), the MCP server (200+ tools, OAuth 2.1), 45 public webhook event types and
// the event feed, test keys (bokforing_sk_test_, every write a dry run), POST /api/v1/companies, and
// what has shipped since their article: Peppol both ways, K10 as an SRU file, the MCP tasks extension.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Bokföringsprogram byggdes för redovisningskonsulter. Vi bygger bokföring för det som körs ovanpå dem: agenter som stänger månaden, flöden som jagar obetalda fakturor och dashboards för runway som läser direkt ur huvudboken.' },
  { p: 'Inget av det kräver en ny sorts bokföring. Dubbel bokföring har fungerat sedan 1494. Det nya är att huvudboken kan vara ett API i första hand, i stället för ett gränssnitt med ett API fastskruvat på sidan.' },
  { h: 'Vad bokföring.ai är' },
  { p: 'En svensk huvudbok med dubbel bokföring och tre egenskaper som spelar roll.' },
  {
    ol: [
      '**API först.** Varje skrivning går genom samma kontroller, oavsett om den kommer från ett klick, ett schemalagt jobb, ett REST-anrop eller ett MCP-verktyg. De få saker som bara går att göra i appen, som att bjuda in en medlem, är undantag.',
      '**En kärna med fasta regler.** Debet är lika med kredit, kontona finns, perioder låses och de svenska momsreglerna gäller, utan någon språkmodell i kedjan. Agenterna föreslår och kärnan avgör.',
      '**En logg som bara fylls på.** Varje ändring blir en händelse i en logg som inte går att skriva om, så det agenter gör kan alltid följas. Du ser vilken session som föreslog vad, vem som godkände det och när.',
    ],
  },
  { p: 'Det här får du:' },
  {
    ul: [
      '**Ett REST-API** under `/api/v1`, med fler än 500 endpoints, en OpenAPI 3.1-specifikation och fler än 2200 felkoder med fast form.',
      '**En MCP-server** med fler än 200 verktyg, som du ansluter med OAuth 2.1 eller med en API-nyckel.',
      '**Webhooks** för 45 sorters händelser, och en händelselogg att fråga om en leverans skulle utebli.',
      '**SIE4 in och ut**, för att flytta hit från andra svenska program.',
      '**Öppen källkod** under AGPL-3.0, för hela kärnan.',
    ],
  },
  { h: 'Varför MCP ändrar integrationen' },
  { p: 'Vilket REST-API som helst går att anropa från en AI-app, om du skriver koden runt omkring. Med MCP hittar klienten verktygen själv medan den arbetar, läser hur de ser ut och kedjar ihop dem på egen hand.' },
  { p: 'Skriv ”stäng april 2026” till Claude, så gör agenten följande:' },
  {
    ol: [
      'Anropar `bokforing_year_end_readiness` för att hitta det som står i vägen.',
      'Går igenom bankraderna utan konto med `bokforing_list_uncategorized_transactions` och `bokforing_suggest_categories`.',
      'Lägger fram `bokforing_categorize_transaction` för var och en.',
      'Kör `bokforing_vat_review_widget` för momsperioden.',
      'Anropar `bokforing_lock_period`.',
    ],
  },
  { p: 'Du skrev ingen integrationskod. Huvudboken kontrollerade varje steg, du godkände vid kontrollpunkterna och loggen har hela sessionen. Mer i [MCP-server för bokföring](/blogg/mcp-server-for-bokforing) och [Claude och ChatGPT i bokföringen](/blogg/claude-och-chatgpt-i-bokforingen).' },
  { h: 'Vad folk bygger på den' },
  {
    ul: [
      '**Dashboards för runway och burn** som läser `bokforing_get_kpi_report` eller rapporterna i API:t. Se [Runway och burn](/blogg/runway-och-burn).',
      '**Flöden för påminnelser** som läser kundreskontran på schema. Se [Förfallna fakturor](/blogg/paminnelser-med-agent).',
      '**Marginal per kund** med hjälp av dimensioner. Se [Bruttomarginal per kund](/blogg/bruttomarginal-per-kund).',
      '**Bokföring inuti en annan produkt.** Se [Bokföring inbyggd i er SaaS-tjänst](/blog/bokforing-i-er-saas), med det som fortfarande är ert ansvar.',
    ],
  },
  { p: 'Allt det med vanliga verktyg som TypeScript, Python, Make, n8n, Claude och Cursor.' },
  { h: 'Så integrerar du' },
  { h3: 'REST' },
  { p: 'Skapa en nyckel med de behörigheter du behöver under **Inställningar, API och MCP**, och börja med att fråga vilka bolag den når.' },
  { code: 'curl "$BAS/api/v1/companies" \\\n  -H "Authorization: Bearer bokforing_sk_live_..."' },
  { p: 'Allt annat ligger under ett bolags id, som `/api/v1/companies/{companyId}/transactions`, `/reports/general-ledger` och `/invoices`. Skrivningar tar en `Idempotency-Key`, de flesta kan provköras med dry-run, och fel kommer tillbaka med fast form, en länk till dokumentationen och, där en lösning är känd, ett tips om nästa steg.' },
  { p: 'Använd nycklar som börjar med `bokforing_sk_test_` medan du bygger. De gör varje skrivning till en provkörning men läser ditt riktiga bolag. Någon separat sandlåda finns inte.' },
  { h3: 'MCP' },
  { p: 'I claude.ai eller Claude Desktop lägger du till en egen koppling till MCP-serverns adress och loggar in med OAuth 2.1. Enklast är knappen Anslut till Claude under Agenter, Koppla en agent, som fyller i namn och adress åt dig. På inloggningssidan väljer du för varje bolag om agenten får läsa och skriva, bara läsa eller inte nå det alls.' },
  { p: 'Kodagenter som Claude Code och Cursor ansluter till samma server, med inloggning eller en nyckel.' },
  { code: `{
  "mcpServers": {
    "bokforing": {
      "type": "http",
      "url": "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing"
    }
  }
}` },
  { p: 'Verktygen heter `bokforing_*`, oavsett vilken klient som frågar. Varje skrivning som rör bokföringen läggs fram som ett förslag, och det godkänner du innan något bokförs.' },
  { h3: 'Inbyggt' },
  { p: 'För SaaS-tjänster och byråer som vill ha bokföringen inuti sin egen produkt. `POST /api/v1/companies` skapar ett bolag med BAS-kontoplan, första räkenskapsår och skattedatum i ett enda anrop, och byråer får white label ovanpå (se [/byraer](/byraer)). Läs [Bokföring inbyggd i er SaaS-tjänst](/blog/bokforing-i-er-saas) först. Vill du bygga ett eget gränssnitt på den öppna huvudboken, läs [Att bygga på en öppen svensk huvudbok](/blog/bygga-pa-en-oppen-huvudbok).' },
  { h: 'Så skiljer det sig' },
  {
    table: [
      ['Egenskap', 'Vanliga program', 'bokföring.ai'],
      ['API', 'Delvis, och tillagt i efterhand', 'Från grunden, och nästan allt går att göra med ett anrop'],
      // A no-break hyphen: the first column is narrow at 985 px.
      ['MCP‑server', 'Ovanligt', 'Fler än 200 verktyg'],
      ['Logg', 'Ofta ofullständig', 'Varje ändring loggas, och loggen går inte att skriva om'],
      ['Källkod', 'Stängd', 'Öppen, AGPL-3.0'],
      ['Egen drift', 'Går inte', 'Går'],
    ],
  },
  { h: 'Det som har landat, och det som återstår' },
  { p: 'På plats finns webhooks med leveranslogg och nya försök, bolag som skapas genom API:t och K10-underlaget som SRU-fil. E-faktura via Peppol finns inte här än. Det som återstår:' },
  {
    ol: [
      '**Långa MCP-körningar** för bokslut och stora avstämningar. MCP:s tillägg för långa uppgifter finns redan, och fler verktyg flyttar dit.',
      '**Fler integrationer** byggs efter vad de som bygger frågar efter.',
    ],
  },
  { p: 'Hittar du något som saknas, skriv till oss. Beskriv vad du vill bygga, så kan vi säga om det finns redan.' },
  { h: 'Var du börjar' },
  { p: 'Läs [API-dokumentationen](/docs/api) eller översikten på [/utvecklare](/utvecklare). [Skapa ett konto](app:/register), där ett nytt bolag börjar med 30 dagars provperiod. Koppla sedan in Claude med bara läsrätt i tjugo minuter och se hur det känns när en agent kan läsa en huvudbok. Nästa artikel i serien är [Att bygga på en öppen svensk huvudbok](/blog/bygga-pa-en-oppen-huvudbok).' },
]

export default body
