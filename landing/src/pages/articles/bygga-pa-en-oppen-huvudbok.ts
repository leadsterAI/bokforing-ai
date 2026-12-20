// The text of the article bygga-pa-en-oppen-huvudbok; its title, lead and date are in ../blogPosts.ts.
// Dev blog. Every fact follows the app's code and its own docs, which are newer than their article,
// checked 2026-12-12: the stack (package.json), docs/SELF-HOSTING.md (bootstrap.sql before the
// migrations, pg_cron needed by two migrations that no sidecar route replaces, the image built with
// docker/compose.build.yml), the scopes in src/lib/auth/scope-catalog.ts, the separation of duties in
// src/app/api/settings/api-keys/route.ts (API_KEY_SOD_CONFLICT until acknowledge_sod, stored with who
// and when), the OAuth consent in src/app/api/mcp-oauth/authorize (approve never ticked in advance),
// the staged envelope in src/lib/agent/tools/types.ts, risk tiers in
// src/lib/pending-operations/risk-tiers.ts (categorize is medium, lock_period high), ?stage=true in
// src/lib/api/v1/with-api-v1.ts and the error registry (2258 codes on /docs/api/errors).
// No repository address: ours is not public yet (LAUNCH.md).
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Det här är texten att börja med om du ska bygga något med bokföring.ai, inte bara titta på det utifrån. Den går igenom stacken, egen drift, nycklar och behörigheter, kontrollerna som sitter före varje skrivning och hur MCP och REST hänger ihop. Den utgår från att du har läst Bokföringen som API.' },
  { h: 'Stacken' },
  { p: 'Inget ovanligt, och det är med flit. Det som ska vara intressant i ett bokföringssystem är bokföringen.' },
  {
    code: `┌────────────────────────────────────────────────┐
│ Klienter: webbappen, Claude, Cursor, er server │
└────────────────────────────────────────────────┘
          │ REST                     │ MCP
          ▼                          ▼
┌────────────────────────────────────────────────┐
│ Next.js 16, App Router                         │
│ Behörigheter, OAuth 2.1, idempotens            │
└────────────────────────────────────────────────┘
                       ▼
┌────────────────────────────────────────────────┐
│ Kontroller före varje skrivning                │
│ Balans, BAS-konton, perioder, svensk moms      │
└────────────────────────────────────────────────┘
                       ▼
┌────────────────────────────────────────────────┐
│ Postgres hos Supabase: RLS, triggers, pg_cron  │
└────────────────────────────────────────────────┘`,
  },
  { p: 'Next.js 16 och React 19 ovanpå Postgres hos Supabase. Allt som skriver passerar samma kontroller, och reglerna om vem som får se vad ligger i databasen, inte bara i koden ovanför den. Varje ändring loggas, så att det går att se i efterhand vem som gjorde vad och när.' },
  { h: 'Egen drift' },
  { p: 'Koden är öppen under AGPL-3.0, och systemet går att köra på en egen server. Du behöver Docker med Compose v2 och ett Supabase-projekt. Gratisnivån räcker. Stegen nedan körs i kodens rotmapp:' },
  {
    code: `npm install -g supabase
supabase link --project-ref <ert-projekt>
psql "<anslutningssträng>" -v ON_ERROR_STOP=1 -f supabase/bootstrap.sql
supabase db push --include-all
./docker/setup.sh
docker compose -f docker-compose.yml \\
  -f docker/compose.build.yml up -d --build`,
  },
  { p: '`bootstrap.sql` körs en gång, före migreringarna: nyare Supabase-projekt ger nya tabeller inga rättigheter, och utan den svarar appen `permission denied`. Slå på `pg_cron` först, för två jobb körs bara i databasen: förfallna leverantörsfakturor och rensningen av personuppgifter i fakturautskicken.' },
  { p: '`setup.sh` kontrollerar förutsättningarna, frågar efter Supabase-adressen och nycklarna, skapar hemligheterna för schemalagda jobb och personnummer och skriver `.env`. Det sista kommandot bygger appen och startar den med en behållare för de schemalagda jobben. Koppla en egen e-posttjänst också, eftersom Supabases inbyggda har snäva gränser. Hela guiden står i `docs/SELF-HOSTING.md`.' },
  { h: 'Nycklar och behörigheter' },
  { p: 'Nycklar skapar du under Inställningar, API och MCP. En vanlig nyckel börjar med `bokforing_sk_` och en testnyckel med `bokforing_sk_test_`, som läser riktig data men gör varje skrivning till en dry-run. Någon separat sandlåda finns inte.' },
  { p: 'Behörigheterna är uppdelade efter vad nyckeln ska kunna göra. Det finns ingen administratörsbehörighet som öppnar allt. Några av dem:' },
  {
    table: [
      ['Behörighet', 'Ger'],
      ['`transactions:read`', 'Lista bankrader, med förslag på mall och kategori'],
      ['`transactions:write`', 'Kontera, koppla kvitton och koppla mot fakturor'],
      ['`reports:read`', 'Kontoplan, huvudbok, balans- och resultaträkning, moms och SIE-export'],
      ['`bookkeeping:write`', 'Stänga och låsa perioder, ingående balanser, bokslut och SIE-import'],
      ['`pending_operations:approve`', 'Godkänna eller avvisa förslag som väntar'],
      ['`webhooks:manage`', 'Lägga upp, ändra och ta bort webhooks'],
    ],
  },
  { p: 'En nyckel utan valda behörigheter får bara läsa. När Claude eller ChatGPT kopplas in med OAuth är allt din roll tillåter förbockat, utom att godkänna förslag, och varje rad går att bocka ur.' },
  { p: 'En nyckel som både kan lägga förslag och godkänna dem skulle kunna bokföra utan att någon tittar. Den kombinationen stoppas med `API_KEY_SOD_CONFLICT` tills någon skickar `acknowledge_sod: true`, och då sparas vem och när på nyckeln. Bockar du själv i Godkänn för en AI visar sidan samma varning.' },
  { h: 'Det som kontrollerna stoppar' },
  { p: 'Varje skrivning kontrolleras innan något sparas:' },
  {
    ul: [
      'Debet och kredit måste vara lika stora.',
      'Varje konto måste finnas i bolagets kontoplan.',
      'Perioden måste vara öppen. En låst period tar inte emot något.',
      'Momsen måste gå ihop med kontona den bokförs på.',
      'En `Idempotency-Key` som redan har använts ger tillbaka det första svaret i stället för att bokföra en gång till.',
    ],
  },
  { p: 'Ett fel kommer tillbaka som en av drygt 2200 felkoder. Varje kod pekar på sin rad i felkodslistan, och där det finns en känd lösning följer ett `recovery_hint` med, ibland också `valid_alternatives`, som nästa öppna period. En agent som får ett tips om nästa steg kan oftast rätta sitt eget anrop. De flesta skrivande endpoints tar `?dry_run=true`, men läs vad varje endpoint säger innan du räknar med det.' },
  { h: 'Förslag som väntar på godkännande' },
  { p: 'Allt som en agent skriver via MCP och som rör bokföringen blir ett förslag. Så här kan svaret se ut när en bankrad har konterats, förkortat:' },
  {
    code: `{
  "staged": true,
  "operation_id": "c41f9b2e-7a60-4d1c-9e35-58b0d2a7f913",
  "operation_number": 128,
  "risk_level": "medium",
  "message": "…",
  "preview": {
    "debit_account": "6540",
    "credit_account": "1930",
    "amount": 1245,
    "currency": "SEK"
  },
  "period_status": { "status": "open" }
}`,
  },
  { p: 'Du godkänner i chatten eller under Att göra › Inkorg › Godkänn. Nivån säger vad som står på spel: att kontera en bankrad är `medium`, att låsa en period eller lämna en deklaration `high`, och sådant godkänns ett i taget med en uttrycklig bekräftelse. Att en agent bokför själv togs bort i maj 2026.' },
  { p: 'Över REST bokför en skrivning direkt, så i din egen kod är det du som ansvarar för granskningen. Vill du ha förslag även där lägger du till `?stage=true` på en endpoint som kan lägga förslag. En endpoint som inte kan det svarar `STAGE_NOT_SUPPORTED` i stället för att bokföra.' },
  { h: 'REST eller MCP' },
  { p: 'REST passar kod som du själv skriver: schemalagda jobb, mottagare för webhooks och funktioner i din egen produkt. MCP passar när en AI styr. Båda går genom samma kontroller och lämnar samma spår i loggen.' },
  { p: 'MCP-servern har fler än 200 verktyg. I stället för att lära dig dem kan AI:n söka fram rätt verktyg med `bokforing_search_tools`, och hämta en instruktion steg för steg, som månadsavslutet, med `bokforing_load_skill`. Verktygen får namn som börjar med `bokforing_` när du kopplar in med adressen i guiden för Claude.' },
  { p: 'Det finns inga officiella SDK:er. API:t är vanlig REST, med en OpenAPI 3.1-spec att generera klienter från och en `llms.txt` för den som hellre låter en kodagent skriva klienten.' },
  { h: 'Var du fortsätter' },
  { p: 'Skapa en testnyckel och koppla in Claude med bara läsbehörighet, så känner du hur det är att låta en agent läsa en riktig bokföring. När du sedan bygger integrationen: läs API-dokumentationen och börja med `GET /api/v1/companies`. Ska du skapa bolag via API:t, som en plattform gör, läs Bokföring inbyggd i er SaaS-tjänst.' },
]

export default body
