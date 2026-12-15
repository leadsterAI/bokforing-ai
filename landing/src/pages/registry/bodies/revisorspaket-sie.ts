import type { EntryBody } from '../types'

export default {
  tldr: 'Ett recept som bara läser: på schema hämtas SIE4-filen, behandlingshistoriken och balans- och resultaträkningen i PDF från REST-API:t och mejlas till revisorn med din egen e-posttjänst. Behöver revisorn allt i ett arkiv, med underlagen, bygger en agent zip-filen via MCP-servern med bokforing_audit_package.',
  md: `## Vad det här är

Det här är ingen färdig mall att importera, utan steg som du sätter upp själv. De bygger på dagens REST-API, behöver bara behörigheten \`reports:read\` och ändrar ingenting i huvudboken.

## Stegen

Låt stegen gå på schema, gärna klockan 08.00 den första vardagen varje månad:

1. \`GET /api/v1/companies/{companyId}/fiscal-periods\`: hämta räkenskapsårets \`id\`. En SIE-export gäller alltid ett helt räkenskapsår, med det som har bokförts hittills. En enskild månad går inte att ta ut.
2. \`GET …/reports/sie-export?period_id=…\`: ger SIE4-filen i UTF-8, med kontoplanen, ingående och utgående balanser, resultatet och varje verifikation. Behöver revisorns program CP437 lägger du till \`encoding=cp437\`.
3. \`GET …/reports/behandlingshistorik?period_id=…&from_date=…&to_date=…\`: ger behandlingshistoriken i JSON för valfria datum inom räkenskapsåret, till exempel hela förra månaden.
4. \`GET …/reports/balance-sheet/pdf?period_id=…&to_date=…\` och \`GET …/reports/income-statement/pdf?period_id=…&from_date=…&to_date=…\`: balansräkningen och resultaträkningen i PDF.
5. Ta fram en SHA-256-summa för SIE-filen, skriv den i mejlet och skicka filerna med din egen e-posttjänst.

Samma sak som skript:

\`\`\`bash
BASE="https://app.bokföring.ai/api/v1/companies/$COMPANY_ID"
AUTH="Authorization: Bearer $API_KEY"   # bokforing_sk_...

curl -s -H "$AUTH" "$BASE/fiscal-periods"
curl -s -H "$AUTH" -o bokforing.se \\
  "$BASE/reports/sie-export?period_id=$PERIOD_ID"
curl -s -H "$AUTH" -o behandlingshistorik.json \\
  "$BASE/reports/behandlingshistorik?period_id=$PERIOD_ID&from_date=2026-11-01&to_date=2026-11-30"
curl -s -H "$AUTH" -o balansrakning.pdf \\
  "$BASE/reports/balance-sheet/pdf?period_id=$PERIOD_ID&to_date=2026-11-30"
curl -s -H "$AUTH" -o resultatrakning.pdf \\
  "$BASE/reports/income-statement/pdf?period_id=$PERIOD_ID&from_date=2026-01-01&to_date=2026-11-30"
shasum -a 256 bokforing.se
\`\`\`

Nyckeln skapar du i appen under Agenter › Koppla en agent, med \`reports:read\` som enda behörighet. API:t ger behandlingshistoriken i JSON. Vill revisorn ha den i PDF, CSV eller Excel hämtar du den i appen. Alla anrop finns under [Rapporter](/docs/api/reference/reports) i API-dokumentationen.

## Allt i en zip: bokforing_audit_package

Ska revisorn få allt på en gång kan en agent som är kopplad till [MCP-servern](/community/registry/mcp-server) bygga hela arkivet för räkenskapsåret. Verktyget heter \`bokforing_audit_package\`, tar ett \`fiscal_period_id\` och ger en zip-fil med den här strukturen:

\`\`\`
bokforing.se    # SIE4
rapporter/      # saldobalans, resultat- och balansräkning, huvudbok (JSON och CSV),
                # grundbok och momsdeklaration (JSON), bokslutsbilagor (PDF)
dokument/       # underlagen till verifikationerna
bilagor/        # underlag till kontoavstämningarna
revision/       # behandlingshistorik och systemdokumentation
LÄSMIG.txt
\`\`\`

Bara bolagets ägare eller en administratör kan ta fram paketet, och agentens länk för nedladdning gäller en timme. Med underlagen får paketet bli högst 50 MB. Är det för stort kan agenten ta det utan underlag (\`include_documents: false\`), eller så hämtar du hela arkivet i appen.

Zip-filen sparas hos oss, men huvudboken lämnas orörd och inget förslag läggs upp för godkännande.

## Begränsningar

- Paketet tar bara med det som är bokfört, så utkast och banktransaktioner som väntar på bokföring saknas.
- Ett räkenskapsår per anrop. Runt nyår skickar du därför två år, det nya och det gamla, tills det gamla har stängts.
- Moms och bokslut räknas inte fram här. För det finns [Momsdeklarationen, ruta för ruta](/community/registry/momsdeklaration) och [Månadsbokslut som checklista](/community/registry/manadsbokslut).
- Receptet ser inte om revisorn öppnar det som skickas.`,
  scopes: ['reports:read'],
  tools: ['bokforing_list_fiscal_periods', 'bokforing_audit_package'],
  faq: [
    {
      q: 'Vad ingår i paketet till revisorn?',
      a: 'REST-receptet ger tre saker: SIE4-filen med årets bokföring hittills, behandlingshistoriken i JSON samt balans- och resultaträkningen i PDF. Via MCP bygger bokforing_audit_package en zip för hela räkenskapsåret, med SIE4-filen, rapporterna (saldobalans, resultaträkning, balansräkning och huvudbok i JSON och CSV, grundbok och momsdeklaration i JSON, bokslutsbilagor i PDF), underlagen, behandlingshistoriken och systemdokumentationen. Agentens länk till zip-filen gäller en timme.',
    },
    {
      q: 'Räcker det inte med SIE-filen?',
      a: 'Nej. Enligt bokföringslagen (5 kap. 11 §) ska det finnas systemdokumentation och behandlingshistorik, så att man kan se hur posterna har hanterats. SIE4-filen innehåller verifikationerna. Behandlingshistoriken berättar vem som gjorde vad och när, som bokföringar, rättelser och ändringar, även när det skedde med en API-nyckel eller genom en MCP-koppling.',
    },
    {
      q: 'Behövs n8n eller Make?',
      a: 'Nej. Allt som behövs är ett par GET-anrop med API-nyckeln och ett mejl, så det går lika bra i n8n, Make, som cron-jobb på en server eller i ett eget skript.',
    },
    {
      q: 'Hur skickar jag paketet säkert?',
      a: 'Det avgör din e-posttjänst, eftersom det är den som skickar: där ställer du in signering och kryptering. Tänk på att SIE-filen rymmer hela årets bokföring. Kan revisorn ta emot det är en delad mapp med behörighetskontroll säkrare än en bilaga i mejlet.',
    },
    {
      q: 'Vad gäller om året inte är låst än?',
      a: 'Det är normalt under året. Filen visar bokföringen som den såg ut när den hämtades, och med SHA-256-summan i mejlet går det att se exakt vilken version revisorn fick. Ska bara låsta år skickas, läs locked_at och is_closed i svaret från GET /fiscal-periods och avbryt när locked_at är tomt och is_closed är false.',
    },
  ],
} satisfies EntryBody
