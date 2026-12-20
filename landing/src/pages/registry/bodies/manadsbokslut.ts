import type { EntryBody } from '../types'

export default {
  tldr: 'Månadsflödet i MCP-servern för bokföring.ai bockar av månaden mot bolagets egna siffror: varje rad bokförd och styrkt, banken avstämd, luckor i verifikationsnumren förklarade och resultatet jämfört med månaden innan. Allt som ändras blir förslag du godkänner, och sist låser du månaden själv.',
  md: `## Vad det är

Månadsflödet är ett av arbetsflödena som [MCP-servern](/community/registry/mcp-server) för bokföring.ai ger en ansluten AI-assistent. Det arbetar sig igenom månadsavslutet punkt för punkt, med bolagets verkliga siffror. Checklistan ligger på servern (\`month-end-close\`) och tar hänsyn till bolagets bokföringsmetod, moms och anställda. Agenten följer den i stället för att hitta på en egen.

## Så går flödet

1. \`bokforing_get_agent_briefing\` och \`bokforing_list_fiscal_periods\` slår fast bolaget, räkenskapsåret och vilken månad som ska stängas.
2. \`bokforing_load_skill("month-end-close")\` hämtar checklistan, och den gås igenom med bolagets siffror.
3. Allt i månaden ska vara bokfört. Rader utan verifikat (\`bokforing_list_uncategorized_transactions\`) tas om hand i arbetsflödet \`bookkeep\`. En rad som inte är en affärshändelse, som en dubblett, markeras som ignorerad med \`bokforing_ignore_transaction\` och ett skäl. Underlag som saknas letas upp i din mejl med \`kvittojakten\` eller blir en fråga till dig.
4. Bankkontona och skattekontot stäms av enligt arbetsflödet \`reconcile-month\`, med \`bokforing_get_reconciliation_status\`.
5. \`bokforing_list_voucher_gaps\` visar luckor i verifikationsnumren. En lucka förklaras med \`bokforing_explain_voucher_gap\`, men bara när orsaken kan visas.
6. Momsen: redovisar bolaget per månad visar \`bokforing_vat_close_check\` om deklarationen kan lämnas. Slutar månaden ett kvartal går momsen vidare till [momsflödet](/community/registry/momsdeklaration).
7. Resultaträkningen (\`bokforing_get_income_statement\`) ställs mot förra månaden, och saldobalansen (\`bokforing_get_trial_balance\`) måste gå jämnt ut. Det som avviker blir frågor till dig.
8. Låsningen är sista steget, och den gör du själv. Flödet säger vilket datum du sätter i "Bokföring låst t.o.m." under Inställningar › Bokföring › Periodlåsning. Det påminner också om att en rättelse i en låst månad bara går med storno och ett nytt verifikat, sedan du har flyttat tillbaka datumet.
9. Till sist får du besked: klar att låsa, eller en lista över exakt det som hindrar.

## Installera

Lägg till servern i Claude Code:

\`\`\`
claude mcp add --transport http bokforing \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code"
\`\`\`

Skriv sedan \`/mcp\` och logga in med OAuth, så behövs ingen API-nyckel. Be därefter agenten om månaden, till exempel:

\`\`\`
Gör månadsavslutet för november
\`\`\`

Flödet hämtas från servern, och verktygen heter \`bokforing_*\` som i listan nedan. I claude.ai, ChatGPT och andra assistenter läggs servern till som en koppling: se [Koppla Claude](/docs/api/connect-claude) och [AI-assistenter](/ai-assistenter).

## Det här gör skillen inte

- Bokför inget utan att du har godkänt det, och varje rättelse är ett förslag för sig.
- Rör inte räkenskapsåret. Att låsa eller stänga ett år hör till [bokslutet](/community/registry/periodiseringsfond).
- Bokför aldrig förbi ett låst eller stängt datum, utan säger till och stannar.
- Hittar inte på bokningar för att få månaden att se klar ut. Det som saknar underlag eller har oklart syfte samlas under "behöver ditt svar".
- Momsdeklarationen görs inte här utan i [momsflödet](/community/registry/momsdeklaration).

## En begränsning

Låsdatumet gäller allt som ligger före det, så månaderna måste låsas i tur och ordning. Står en äldre månad fortfarande öppen får du veta det, med förslaget att börja där.`,
  scopes: [
    'agent:read',
    'transactions:read',
    'transactions:write',
    'reports:read',
    'bookkeeping:write',
    'pending_operations:read',
    'pending_operations:approve',
  ],
  tools: [
    'bokforing_get_agent_briefing',
    'bokforing_list_fiscal_periods',
    'bokforing_load_skill',
    'bokforing_list_uncategorized_transactions',
    'bokforing_ignore_transaction',
    'bokforing_get_reconciliation_status',
    'bokforing_list_voucher_gaps',
    'bokforing_explain_voucher_gap',
    'bokforing_vat_close_check',
    'bokforing_get_income_statement',
    'bokforing_get_trial_balance',
    'bokforing_list_pending_operations',
    'bokforing_approve_pending_operation',
  ],
  faq: [
    {
      q: 'Behöver jag godkänna allt?',
      a: 'Ja. Allt som skrivs blir först ett förslag som du kan se. Säger du ja i chatten, och kopplingen fick rätten Godkänn, godkänner agenten med `bokforing_approve_pending_operation`; annars godkänner du själv i appen under Att göra › Inkorg › Godkänn. En högriskoperation kräver också `confirmed: true`.',
    },
    {
      q: 'Vad gör flödet om banken inte stämmer?',
      a: 'Avstämningen sker enligt serverns arbetsflöde för månadens avstämning. En skillnad som ingen kan förklara bokas aldrig bort: du får se raderna bakom den, och flödet stannar för just det kontot. Ser banken inaktuell ut ber agenten dig synka banken i appen först, och utan kopplad bank frågar den efter saldot på kontoutdraget.',
    },
    {
      q: 'Vad skiljer att låsa månaden från att låsa perioden?',
      a: 'Låsdatumet, "Bokföring låst t.o.m.", gäller hela bolaget: inget som är daterat den dagen eller tidigare går att bokföra eller ändra, och alla tidigare månader omfattas. `bokforing_lock_period` fryser i stället ett helt räkenskapsår, och själva årsstängningen görs i bokslutet med `bokforing_run_year_end`. Månadsflödet låser ingenting: datumet sätter du, och året sköts i bokslutet.',
    },
    {
      q: 'Passar det en byrå med många klienter?',
      a: 'Ja. Med en inloggning når du alla bolag där du är medlem. Agenten hämtar dem med `bokforing_list_companies` och skickar med `company_id` i varje anrop, och ett godkännande går alltid till bolaget som förslaget gäller. Ett bolag och en månad stängs åt gången.',
    },
  ],
} satisfies EntryBody
