// The text of the article bokforing-med-n8n-och-make; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app and its v1 spec (landing/public/api/v1/openapi.json): POST
// journal-entries (fiscal_period_id, entry_date, description, lines with account_number,
// debit_amount, credit_amount, line_description) as a draft until /commit; POST documents
// (multipart, journal_entry_id); transactions/{id}/link-journal-entry; inbox-items
// (unprocessed_only, convert with dry_run); supplier-invoices/{id}/approve; reports/kpi (period_id)
// and reports/monthly-breakdown; POST webhooks, 45 public event types, signed in
// X-Bokforing-Signature. The Stripe connection keeps the balance on 1686 and brings every balance
// movement to the transactions inbox each night, gross and fee as two rows, and books nothing.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Mellan handarbete och en egenbyggd integration ligger Make och n8n. Där drar du ihop ett flöde som tar emot webhooks och anropar bokföringens REST-API, och det går utan att du skriver kod.' },
  { p: 'Här är tre recept som fungerar mot API:t som det ser ut i dag. Anrop, fält och konton är kontrollerade mot koden.' },
  { h: 'När passar Make och n8n?' },
  {
    table: [
      ['Nivå', 'Verktyg', 'Passar för'],
      ['Chatt', 'Claude eller ChatGPT via MCP', 'Det du gör när det behövs, som att stänga månaden eller leta fel'],
      ['Flöden', 'Make, n8n', 'Schemalagda jobb och händelser mellan olika tjänster'],
      ['Egen kod', 'Mot REST eller MCP', 'Mycket data, egen logik eller särskilda krav'],
    ],
  },
  { p: 'Make och n8n är rätt när det handlar om ”när det här händer, gör det där i bokföringen”, utan en utvecklare. Hur chatten fungerar står i [Claude och ChatGPT i bokföringen](/blogg/claude-och-chatgpt-i-bokforingen).' },
  { h: 'Recept 1: Hur bokförs Stripe rätt?' },
  { p: 'Det ligger nära till hands att vänta på utbetalningen och bokföra intäkt, avgift och bank i ett och samma verifikat. Det blir fel. Stripe ger dig tre affärshändelser med tre olika underlag, och var och en bokförs för sig.' },
  {
    table: [
      ['Händelse', 'Datum', 'Underlag', 'Debet', 'Kredit'],
      ['En försäljning genom Stripe', 'Dagen för försäljningen', 'Kvittot eller fakturan du gav kunden', '1686 Stripe-saldot', '30xx Försäljning och 26xx Utgående moms'],
      ['Stripes avgifter', 'Månaden som fakturan gäller', 'Stripes faktura för månaden', '6570 Bankkostnader (kortavgifter), annat kostnadskonto och 2645 (Stripes övriga tjänster)', '1686 och 2614'],
      ['Utbetalning till banken', 'Dagen pengarna kommer in', 'Utbetalningen i Stripe och på kontoutdraget', '1930 Företagskonto', '1686'],
    ],
  },
  { p: '**Saldot hos Stripe är ett eget konto.** Se det som ett bankkonto. Oftast används 1686 Fordringar för kontokort och kuponger, och det är det konto som Stripe-kopplingen lägger upp. Tar du bara emot till exempel Klarna och Swish genom Stripe passar 1684 Kortfristiga fordringar hos leverantörer bättre. Välj ett av dem och håll dig till det.' },
  { p: '**Försäljningen bokförs den dag den sker.** Verifikatet innehåller försäljningen och momsen, ingenting annat, och underlaget är det kunden fick av dig. Du kan göra ett verifikat per betalning eller ett per dag, för Bokföringsnämnden låter likartade affärshändelser samma dag bokföras samlat ([BFNAR 2013:2](https://www.bfn.se/wp-content/uploads/2020/06/bfnar13-2-grund.pdf)). Stripes avgift hör inte hit, eftersom ditt kvitto inte säger något om vad Stripe tog.' },
  { p: '**Avgifterna bokförs från Stripes månadsfaktura.** Under månaden drar Stripe avgifterna från saldot, och i början av nästa månad kommer en faktura, som finns under Documents i Stripes dashboard. Den bokförs i månaden den gäller. Kortavgiften är en betaltjänst och därmed momsfri, så den går på 6570 utan moms. Billing, Invoicing, Tax och Radar köper du av Stripes irländska bolag med omvänd skattskyldighet: inköpet i ruta 21 och momsen i ruta 30 och 48. En avgift som dras i efterhand hör till den månad då tjänsten användes.' },
  { p: '**Med Stripe-kopplingen behöver du inte Make alls.** Varje natt hämtas saldots rörelser till inkorgen för transaktioner, med avgiften som en egen rad. Inget bokförs av sig självt. Betalningarna bokför du som försäljning, och utbetalningen som en överföring till 1930. Avgiftsraderna kopplar du till den bokförda månadsfakturan (`POST /transactions/{id}/link-journal-entry`), så att ingen avgift bokförs två gånger.' },
  { p: '**Bygger du det själv** blir det tre delar.' },
  { p: '**Del A, försäljningen varje morgon.** Låt flödet starta klockan 06.00, hämta gårdagens `charge`-rader från Stripe (`GET /v1/balance_transactions`) och summera bruttot per momssats. Momssatsen och vad som såldes tar du från din egen orderdata. Skapa sedan ett samlat verifikat:' },
  {
    code: `POST /api/v1/companies/{companyId}/journal-entries
Authorization: Bearer bokforing_sk_live_…
Idempotency-Key: stripe-forsaljning-2026-07-14
Content-Type: application/json

{
  "fiscal_period_id": "a8f1…",
  "entry_date": "2026-07-14",
  "description": "Stripe, försäljning 2026-07-14 (38 betalningar)",
  "lines": [
    { "account_number": "1686", "debit_amount": 46250, "credit_amount": 0, "line_description": "Stripe-saldot, brutto" },
    { "account_number": "3001", "debit_amount": 0, "credit_amount": 37000, "line_description": "Försäljning 25 %" },
    { "account_number": "2611", "debit_amount": 0, "credit_amount": 9250, "line_description": "Utgående moms 25 %" }
  ]
}`,
  },
  { p: 'Ladda upp dagens kvitton med `POST /documents` och `journal_entry_id` från svaret, och bokför sist med `POST /journal-entries/{id}/commit`. Det är först då verifikatet får sitt nummer.' },
  { p: '**Del B, utbetalningen.** Lyssna på Stripes webhook `payout.paid` och bokför 1930 i debet och 1686 i kredit på `arrival_date`, med `Idempotency-Key: stripe-utbetalning-{payout_id}`. Utbetalningen påverkar varken resultatet eller momsen.' },
  { p: '**Del C, avgifterna den 6:e varje månad.** Hämta förra månadens faktura från Stripe och bokför den på sista dagen i den månad den gäller:' },
  {
    code: `POST /api/v1/companies/{companyId}/journal-entries
Authorization: Bearer bokforing_sk_live_…
Idempotency-Key: stripe-avgifter-2026-07
Content-Type: application/json

{
  "fiscal_period_id": "a8f1…",
  "entry_date": "2026-07-31",
  "description": "Stripe, avgifter juli 2026 enligt månadsfaktura",
  "lines": [
    { "account_number": "6570", "debit_amount": 794, "credit_amount": 0, "line_description": "Kortavgifter, momsfri betaltjänst" },
    { "account_number": "6540", "debit_amount": 150, "credit_amount": 0, "line_description": "Stripe Invoicing" },
    { "account_number": "2645", "debit_amount": 37.5, "credit_amount": 0, "line_description": "Beräknad ingående moms, omvänd" },
    { "account_number": "2614", "debit_amount": 0, "credit_amount": 37.5, "line_description": "Utgående moms, omvänd" },
    { "account_number": "1686", "debit_amount": 0, "credit_amount": 944, "line_description": "Draget från Stripe-saldot" }
  ]
}`,
  },
  { p: '`Idempotency-Key` skickas som ett huvud. Skickar Stripe samma webhook två gånger får du samma svar tillbaka i stället för ett verifikat till. Säljer du till många länder blir den inbyggda kopplingen enklare än ett flöde med femton grenar.' },
  { h: 'Recept 2: Hur förbereds leverantörsfakturor från inkorgen?' },
  { p: 'En faktura som skickas till bolagets inkorgsadress hamnar i inkorgen och läses av automatiskt. Flödet gör i ordning den, och du tittar en gång.' },
  {
    ol: [
      '**Start.** Webhooken `document.uploaded`, eller `GET /inbox-items?unprocessed_only=true` på schema.',
      '**Hämta.** `GET /inbox-items/{id}` ger leverantör, belopp, datum och de rader som lästs av.',
      '**Avgör.** En känd leverantör och under 5000 kr går vidare. Allt annat blir bara en länk till dig.',
      '**Förhandsgranska.** Anropet `POST /inbox-items/{id}/convert?dry_run=true` visar fakturan som den skulle bli, med moms, valutakurs och konton, men sparar inget. Skicka resultatet till Slack.',
      '**Registrera.** Gör samma anrop utan `dry_run` och med en `Idempotency-Key`. Bokför bolaget leverantörsfakturor när de registreras skapas verifikatet direkt, så håll steg 3 strikt.',
      '**Attestera.** `POST /supplier-invoices/{id}/approve` när den som ska attestera har sagt ja.',
    ],
  },
  { p: 'Genom MCP heter stegen `bokforing_get_inbox_item` och `bokforing_create_supplier_invoice_from_inbox`, och där väntar registreringen på ditt godkännande under Att godkänna i appen. Lägg gärna in en spärr som aldrig registrerar en faktura över till exempel 50,000 kr av sig själv, så att inget flöde missar en utländsk leverantör med omvänd skattskyldighet.' },
  { h: 'Recept 3: Hur hamnar runway i Slack varje morgon?' },
  { p: 'Det är här Make och n8n gör sig bäst.' },
  {
    ol: [
      '**Start.** Varje vardag klockan 08.00.',
      '**Hämta.** `GET /api/v1/companies/{companyId}/reports/kpi?period_id={period}` ger kassa, kundfordringar, momsskuld och utvecklingen månad för månad. `reports/monthly-breakdown` ger resultaträkningen månad för månad.',
      '**Formatera.** Burn den här månaden mot förra, kassan just nu, runway i månader och en färgad prick (🟢 över 12 månader, 🟡 6–12, 🔴 under 6).',
      '**Jämför.** Spara dagens siffror i Make eller n8n och varna när burnen avviker mer än 15 procent från trenden.',
      '**Skicka** till #ekonomi.',
    ],
  },
  { p: 'Det tar en eftermiddag att bygga, och sedan slutar folk fråga efter runway i direktmeddelanden.' },
  { h: 'Webhooks eller schema?' },
  { p: 'Webhooks när något ska hända med en gång (recept 1B och 2). Bokföringen skickar 45 sorters händelser och signerar varje leverans med HMAC i huvudet `X-Bokforing-Signature`, så kontrollera signaturen i flödet. Schema när något ska köras på bestämda tider, vad som än har hänt (recept 1A, 1C och 3).' },
  { h: 'Vilka misstag är vanligast?' },
  {
    ul: [
      '**Dubbla verifikat.** Skicka alltid en `Idempotency-Key` som bygger på något som inte ändras, som id:t för en utbetalning eller ett datum.',
      '**Intäkten på utbetalningsdagen.** Utbetalningen är en överföring, och försäljningen hör till den dag den skedde.',
      '**Egen momslogik.** På leverantörsfakturor och konterade bankrader räknar bokföringen ut momsen själv.',
      '**Bortglömda utkast.** Ett utkast som aldrig bokförs finns inte i bokföringen och stoppar årsbokslutet.',
      '**Ingen felhantering.** Skicka en varning till Slack när ett flöde har gått fel tre gånger i rad.',
    ],
  },
  { h: 'Vad börjar jag med?' },
  { p: 'Har du Stripe, koppla det i appen först. Börja sedan med recept 3, som bara läser och inte kan skriva fel i huvudboken, och lägg till recept 2 när det har gått stabilt några veckor. MCP och Make kan gott arbeta i samma huvudbok samtidigt, och det är den tanken [Bokföring med AI](/blogg/bokforing-med-ai) bygger på.' },
  { p: 'Hela API:t, med webhooks, står i [API-dokumentationen](/docs/api). Nyckeln skapar du under Inställningar, API och MCP, och en webhook registrerar du med `POST /webhooks`. Mer om vad som går att bygga finns under [Utvecklare](/utvecklare).' },
]

export default body
