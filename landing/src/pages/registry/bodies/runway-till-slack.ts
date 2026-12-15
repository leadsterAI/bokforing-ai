import type { EntryBody } from '../types'

export default {
  tldr: 'Ett recept för n8n eller en egen cron. Varje vardag klockan 08.00 hämtas nyckeltalen från REST-API:t, runway räknas fram ur kassan och det genomsnittliga nettoutflödet under de tre senaste hela månaderna, och resultatet postas som en rad i Slack med färg och trendpil. Receptet läser bara, så nyckeln behöver ingen skrivbehörighet.',
  md: `## Vad det här är

Det här är inget färdigt paket utan steg som du sätter ihop själv, i n8n eller med en egen cron. De bygger på dagens REST-API och läser bara: ingenting skrivs i bokföringen.

Alla anrop och fält är beskrivna i [API-dokumentationen](/docs/api), och maskinläsbart i \`https://app.bokföring.ai/api/v1/openapi.json\`.

## Vad som händer klockan 08.00

1. Flödet startas av en Schedule-trigger med \`0 8 * * 1-5\`, det vill säga måndag till fredag klockan 08.00.
2. \`GET /api/v1/companies/{companyId}/fiscal-periods\`: ta det räkenskapsår vars \`period_start\` och \`period_end\` omsluter dagens datum.
3. \`GET /api/v1/companies/{companyId}/reports/kpi?period_id=…\`: här finns bland annat \`cashPosition\` (det bokförda saldot på 19xx-kontona, eller på de konton bolaget har valt under Anpassa nyckeltal), \`totalRevenue\`, \`totalExpenses\`, \`period\` och \`months[]\`. I \`months[]\` har varje månad i räkenskapsåret en post, med intäkterna i \`income\` (klass 3), kostnaderna i \`expenses\` (klass 4 till 7) och skillnaden i \`net\`.
4. \`GET /api/v1/companies/{companyId}/cash-accounts\`: för varje bankkonto anger \`balance_updated_at\` när banken senast lämnade saldot.
5. Runway räknas fram i en Code-nod och jämförs med värdet från i går.
6. Slack får resultatet, från Slack-noden eller genom en POST mot en incoming webhook.

Varje anrop autentiseras med headern \`Authorization: Bearer bokforing_sk_…\`.

## Beräkningen

I \`months[]\` finns varje månad i räkenskapsåret från den första, även kommande månader, med nollor. Använd därför bara de hela månaderna före den som pågår:

\`\`\`js
// n8n Code-nod. "KPI" är HTTP Request-noden som hämtar /reports/kpi.
const kpi = $('KPI').first().json.data
const start = new Date(kpi.period.start)
const today = new Date()
// Antal hela månader sedan räkenskapsåret började.
const passed = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth()
const lastThree = kpi.months.slice(0, passed).slice(-3)
// Färre än tre: fyll på med förra årets KPI (previous_period_id från /fiscal-periods).
const burn = lastThree.length
  ? lastThree.reduce((sum, m) => sum + m.expenses - m.income, 0) / lastThree.length
  : null
const runway = burn > 0 ? kpi.cashPosition / burn : null

const memory = $getWorkflowStaticData('global')
const yesterday = memory.last ?? null
memory.last = { date: today.toISOString().slice(0, 10), cash: kpi.cashPosition, runway }

const color = runway === null || runway > 12 ? 'grön' : runway > 6 ? 'gul' : runway > 3 ? 'orange' : 'röd'
return [{ json: { cash: kpi.cashPosition, burn, runway, yesterday, color } }]
\`\`\`

Går bolaget med överskott, så att ingen kassa förbrukas, blir \`runway\` \`null\`. Tänk också på att n8n bara sparar workflow static data i skarpa körningar: kör du flödet för hand för att testa sparas inget värde till nästa dag.

## Slack-posten

\`\`\`
🟡 Runway: 8,7 månader
Kassa: 1,086,400 kr ↓ 41,250 sedan i går
Burn per månad: 124,800 kr, snitt av tre hela månader
Bankens saldo uppdaterat: i dag 06.12
Detaljer → app.bokföring.ai/kpi
\`\`\`

Mer än 12 månader ger grönt, mer än 6 gult, mer än 3 orange och 3 eller mindre rött. Vill du ha andra gränser ändrar du dem i Code-noden.

## API-nyckel

Nyckeln skapar du i appen under Agenter › Koppla en agent. Två behörigheter räcker: \`reports:read\` för räkenskapsår och nyckeltal, och \`transactions:read\` för bankkontona. Eftersom receptet bara läser fungerar en testnyckel (\`bokforing_sk_test_…\`) lika bra, för den ser samma riktiga data.

Föredrar du MCP finns samma siffror i \`bokforing_get_kpi_report\`, men där heter fälten \`cash_position\`, \`total_revenue\`, \`total_expenses\` och \`months\`.

## Begränsningar

- Kassan är det bokförda saldot, så banktransaktioner som ännu inte är bokförda finns inte med i \`cashPosition\`.
- Burn räknas som periodiserade kostnader i klass 4 till 7 minus intäkterna i klass 3. Avskrivningar kommer med trots att inga pengar går ut, medan finansiella poster och skatt i klass 8 inte kommer med. Läs siffran som en riktning, inte en exakt prognos.
- Pengar som är på väg in eller ut, som obetalda kundfakturor och leverantörsskulder, räknas inte in.
- Bara gårdagens värde sparas, och det ligger i n8n. För en längre historik kan varje körning skriva en rad i ett kalkylark eller en databas.`,
  scopes: ['reports:read', 'transactions:read'],
  tools: ['bokforing_get_kpi_report'],
  faq: [
    {
      q: 'Vad händer om banken inte har synkat?',
      a: 'balance_updated_at i GET /cash-accounts talar om när banken senast skickade saldot via bankkopplingen. Är det mer än ett dygn sedan skriver receptet det på en egen rad i Slack-posten. Runway bygger ändå på det bokförda saldot (cashPosition), så transaktioner som har hämtats men inte bokförts räknas inte med än.',
    },
    {
      q: 'Går det att följa flera bolag?',
      a: 'Ja. Nyckeln når varje bolag där dess användare är medlem, så länge du inte har begränsat den. Listan får du från GET /api/v1/companies, som kräver companies:read. Låt flödet gå en gång för varje companyId, med egna trösklar per bolag i Code-noden.',
    },
    {
      q: 'Kan posten utebli på helgerna?',
      a: 'Det gör den redan: 0 8 * * 1-5 betyder måndag till fredag. Ska den komma på lördagar också, ändra till 0 8 * * 1-6.',
    },
    {
      q: 'Går det att posta i Discord eller Teams?',
      a: 'Ja, för det sista steget är bara ett POST-anrop till en webhook. Ersätt Slack-noden med en nod för Discord eller Teams, eller med en HTTP Request-nod mot den webhook du vill. Allt annat i flödet är som förut.',
    },
    {
      q: 'Hamnar känsliga uppgifter i Slack?',
      a: 'Nej, bara tre summerade tal: kassa, burn och runway. Inga enskilda transaktioner, inga kundnamn och inga personnummer.',
    },
  ],
} satisfies EntryBody
