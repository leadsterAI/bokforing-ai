import type { EntryBody } from '../types'

export default {
  tldr: 'Löneflödet i MCP-servern för bokföring.ai tar månadens lönekörning från kontroll till AGI. Skatteavdrag och arbetsgivaravgifter räknas av bokföring.ai, bokningen läggs som ett förslag och underlaget till arbetsgivardeklarationen tas fram med sitt sista datum. Med Skatteverket kopplat kan AGI:n skickas, men den räknas som inlämnad först när du har skrivit under med BankID.',
  md: `## Vad det är

Löneflödet är ett av arbetsflödena som [MCP-servern](/community/registry/mcp-server) för bokföring.ai ger en ansluten AI-assistent. Det tar månadens lön från kontrollen av lönekörningen till bokföring och arbetsgivardeklaration (AGI). Siffrorna räknas av bokföring.ai och förklaras av genomgången; agenten räknar aldrig skatt själv.

## Så går flödet

1. \`bokforing_get_agent_briefing\`: bolagsformen. Utan anställda finns ingen lön att köra. Ägaren till en enskild firma kan inte ta lön, och agenten förklarar eget uttag i stället.
2. \`bokforing_load_skill("payroll-monthly")\` hämtar månadens steg. Reglerna om skatteavdrag och arbetsgivaravgifter, förmåner, karens och semesterlöneskuld finns i [\`horizontal/swedish-payroll\`](/instruktioner/swedish-payroll), som hämtas på samma sätt.
3. Först gås körningen igenom: finns den, är alla med och är månadens engångsposter inlagda? \`bokforing_list_employees\` visar de anställda, \`bokforing_create_salary_run\` startar en körning, \`bokforing_set_run_salary\` sätter en lön som varierar (som ägarlön i ett aktiebolag), \`bokforing_register_absence\` lägger in frånvaro och \`bokforing_add_payslip_line\` rader som övertid, bonus eller traktamente. Det som inte syns i datan frågar agenten om.
4. \`bokforing_calculate_salary_run\` ger bruttolön, skatteavdrag efter den anställdes skattetabell, nettolön, arbetsgivaravgifter och semesterlöneskuld, och \`bokforing_get_salary_run\` visar siffrorna för var och en.
5. Bokföringen läggs med \`bokforing_book_salary_run\`, en högriskoperation som kräver ditt uttryckliga ja. I verifikatet går lönen som kostnad på 7210 (7220 för företagsledare), den avdragna skatten till 2710, arbetsgivaravgifterna till 7510 mot 2731, semesterlöneskulden till 2920 och 2940 och nettolönen mot bolagets bankkonto, oftast 1930.
6. \`bokforing_generate_agi\` föreslår AGI-underlaget. Med Skatteverket kopplat föreslår \`bokforing_agi_submit\` även inlämningen, som du skriver under med BankID när du har godkänt den. \`bokforing_agi_status\` visar sedan läget och kvittensnumret.
7. Till sist en sammanställning: vad som är bokfört, var AGI:n står, när den ska vara inne och vad som är kvar.

Du godkänner i appen under Att göra › Att godkänna, eller i chatten om kopplingen fick rätten Godkänn; där anropar agenten \`bokforing_approve_pending_operation\` först efter ditt ja.

## Manuell inlämning

Är Skatteverket inte kopplat hämtar du AGI-filen på lönekörningen och laddar upp den i Skatteverkets e-tjänst för arbetsgivardeklaration, där du också skriver under. Stegen i appen: [Kör lönen och lämna AGI](/lathund/kor-lonen).

## Installera

Lägg till servern i Claude Code:

\`\`\`
claude mcp add --transport http bokforing \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code"
\`\`\`

Skriv sedan \`/mcp\` och logga in med OAuth, så behövs ingen API-nyckel. Be därefter agenten om lönen, till exempel:

\`\`\`
Kör lönen för december och ta fram AGI:n
\`\`\`

Flödet hämtas från servern, och verktygen heter \`bokforing_*\` som i listan nedan. I claude.ai, ChatGPT och andra assistenter läggs servern till som en koppling: se [Koppla Claude](/docs/api/connect-claude) och [AI-assistenter](/ai-assistenter).

## Det här gör skillen inte

- Räknar aldrig ut skatt, avgifter eller förmånsvärden själv: skatt och avgifter kommer från bokföring.ai, förmånens värde från dig, och agenten flaggar det som ser orimligt ut.
- Inget bokförs eller skickas utan ditt godkännande, och AGI:n räknas som inlämnad först när du har skrivit under med BankID.
- Fyller inte i uppgifter som saknas: personnummer, skattetabell, timlön och belopp kommer från dig, den anställdes uppgifter eller beräkningen.
- Säger inte hur mycket ägaren bör ta ut i lön och svarar inte på frågor om 3:12 eller utdelning. Det beslutar du, gärna med en rådgivare.`,
  scopes: [
    'agent:read',
    'payroll:read',
    'payroll:write',
    'compliance:read',
    'skatteverket:write',
    'pending_operations:read',
    'pending_operations:approve',
  ],
  tools: [
    'bokforing_get_agent_briefing',
    'bokforing_load_skill',
    'bokforing_list_employees',
    'bokforing_create_salary_run',
    'bokforing_set_run_salary',
    'bokforing_register_absence',
    'bokforing_add_payslip_line',
    'bokforing_calculate_salary_run',
    'bokforing_get_salary_run',
    'bokforing_book_salary_run',
    'bokforing_generate_agi',
    'bokforing_agi_submit',
    'bokforing_agi_status',
    'bokforing_correct_salary_run',
    'bokforing_approve_pending_operation',
  ],
  faq: [
    {
      q: 'I vilket format tas AGI:n fram?',
      a: 'Som en XML-fil. `bokforing_generate_agi` lägger förslaget att skapa den för en lönekörning, och när du har godkänt ligger filen på körningen i bokföring.ai. Bokför körningen innan, så att deklarationen och bokföringen visar samma siffror.',
    },
    {
      q: 'Klarar flödet förmåner, sjukfrånvaro och bonus?',
      a: 'Ja. En förmån läggs in på den anställde, och för varje förmån som gäller lägger beräkningen till en skattepliktig rad, med det värde du anger. Sjukdagar, vab och föräldraledighet läggs in med `bokforing_register_absence`, och karensavdrag och sjuklön räknas ut av bokföring.ai. Bonus, övertid och liknande rader läggs till med `bokforing_add_payslip_line` så länge körningen är ett utkast. Saknas något i underlaget frågar agenten.',
    },
    {
      q: 'Kan flödet lämna in AGI:n?',
      a: 'Ja, när Skatteverket är kopplat och bolagets abonnemang omfattar inlämning. `bokforing_agi_submit` lägger inlämningen som ett förslag. Godkänner du det går underlaget iväg, och du får en länk där du skriver under med BankID. Först efter underskriften är AGI:n inlämnad. I annat fall hämtar du filen på lönekörningen och lämnar den via Skatteverkets e-tjänst.',
    },
    {
      q: 'Vad händer om en bokförd lönekörning är fel?',
      a: 'Ett löneverifikat som är bokfört ändras inte. I stället görs en rättelsekörning, med `bokforing_correct_salary_run` eller från körningen i appen. Den vänder originalet med storno och skapar en ny körning som utkast, med samma anställda och rader. Den nya körningen räknas och bokförs, och periodens AGI tas fram och lämnas in igen.',
    },
    {
      q: 'Fungerar det för en byrå med många bolag?',
      a: 'Ja. Din inloggning räcker till alla bolag du är medlem i. Agenten hämtar listan med `bokforing_list_companies` och skickar med `company_id` i varje anrop, och ett godkännande gäller alltid bolaget som förslaget hör till. Lönen körs för ett bolag och en månad åt gången.',
    },
  ],
} satisfies EntryBody
