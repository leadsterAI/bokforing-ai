import type { EntryBody } from '../types'

export default {
  tldr: 'Bokslutsflödet i MCP-servern för bokföring.ai börjar aktiebolagets årsbokslut med en kontroll av året. Förslaget på bokslutsdispositioner räknas fram av bokföring.ai: de återföringar som måste göras, en avsättning till periodiseringsfond på upp till 25 % av överskottet, räknat skattemässigt, och bolagsskatten på 20,6 % efter dispositionerna. Du bestämmer, och varje bokning väntar på ditt godkännande.',
  md: `## Vad det här är

Periodiseringsfonden sköts i bokslutsflödet, \`year-end-close\`, ett av arbetsflödena som [MCP-servern](/community/registry/mcp-server) för bokföring.ai ger en ansluten AI-assistent. Där är fonden en del av aktiebolagets årsbokslut, inte ett eget verktyg.

Agenten räknar inte själv: siffrorna kommer från bokföring.ai, agenten förklarar dem och du bestämmer. Inget bokförs innan du har godkänt det.

## Installera

I Claude Code:

\`\`\`
claude mcp add --transport http bokforing \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code"
\`\`\`

Skriv sedan \`/mcp\` och logga in med OAuth, så behövs ingen API-nyckel. Be därefter agenten om bokslutet, till exempel:

\`\`\`
Hur mycket kan vi sätta av till periodiseringsfond i bokslutet för 2026?
\`\`\`

Flödet hämtas från servern, och verktygen nedan heter \`bokforing_*\`. I claude.ai, ChatGPT och andra assistenter läggs servern till som en koppling: se [Koppla Claude](/docs/api/connect-claude) och [AI-assistenter](/ai-assistenter).

## Flödet

1. \`bokforing_get_agent_briefing\`: bolagsformen avgör vägen. I ett aktiebolag bokas bokslutsdispositioner och bolagsskatt, medan en enskild firma bara har periodiseringsfonden i NE-bilagan, där den aldrig bokförs.
2. \`bokforing_year_end_readiness\` kontrollerar året utan att ändra något. Obokförda transaktioner, utkast, luckor i nummerserien utan förklaring och en saldobalans som inte går ihop stoppar bokslutet och åtgärdas först.
3. \`bokforing_load_skill("year-end-close")\` hämtar bokslutets steg. Vill du väga dina val hämtas även \`tax-planning\`, som går igenom alternativen och vad de kostar.
4. \`bokforing_propose_dispositioner(fiscal_period_id)\` räknar fram ett förslag utan att skriva något. Ordningen är alltid densamma: först återföring av fonder som måste återföras, sedan överavskrivningar, avsättning till periodiseringsfond och särskild löneskatt, och sist bolagsskatten. Till varje del hör färdiga verifikatrader som går jämnt ut.
5. För varje disposition du accepterar lägger \`bokforing_create_voucher\` ett eget verifikat på balansdagen. När ett verifikat har godkänts räknas förslaget om, så att bolagsskatten alltid utgår från det som faktiskt är bokat.
6. Året stängs med \`bokforing_run_year_end\`, men inte förrän kontrollen visar grönt igen och du har sagt ett tydligt ja i samtalet.

Ett annat belopp än det föreslagna, eller en återföring du gör av fri vilja, bokar du på Bokslut-sidan i appen, som utgår från samma förslag.

## Reglerna i förslaget (AB, 2026)

- **Avsättning:** upp till 25 % av överskottet före avsättningen, räknat skattemässigt. Resultatet justeras då för underskottsavdrag, ej avdragsgilla kostnader, skattefria intäkter, årets återföringar, schablonintäkt och uppräkning.
- **Återföring:** varje fond ska återföras senast det sjätte beskattningsåret efter det år den sattes av, och den äldsta går först. Når en fond gränsen i år är återföringen markerad \`required: true\` och går inte att välja bort.
- **Schablonintäkt:** saldot på fonderna när beskattningsåret börjar multipliceras med statslåneräntan den 30 november året före, dock minst 0,5 %. För beskattningsår som slutar 2026 blir det 2,55 % och för dem som slutar 2027 2,88 %. Intäkten tas bara upp i deklarationen och bokförs inte.
- **Bolagsskatt:** 20,6 % på det som återstår efter dispositionerna.

## Exempel

Räkenskapsår 2026, skattemässigt överskott före avsättningen 620,000 kr, inga äldre fonder:

\`\`\`
Avsättning, högst:      620,000 × 25 %   = 155,000 kr
Bolagsskatt utan fond:  620,000 × 20,6 % = 127,720 kr
Bolagsskatt med fond:   465,000 × 20,6 % =  95,790 kr
Skatt som skjuts fram:                      31,930 kr

Verifikat 2026-12-31:
  Debet  8811 Avsättning till periodiseringsfond   155,000
  Kredit 2126 Periodiseringsfond 2026              155,000
\`\`\`

Skatten skjuts fram men försvinner inte: senast i bokslutet för 2032 återförs fonden, och då betalas skatt på den efter det årets skattesats. Så länge fonden står kvar tillkommer en schablonintäkt varje år: för 2027 är räntan 2,88 %, alltså 4464 kr i intäkt och med dagens bolagsskatt cirka 920 kr i skatt. Senare års ränta följer statslåneräntan i november året innan.

## Konton

| Avsättningsår | Konto | Återförs senast i bokslutet för |
|---|---|---|
| 2020 | 2120 | 2026 |
| 2021 | 2121 | 2027 |
| 2022 | 2122 | 2028 |
| 2023 | 2123 | 2029 |
| 2024 | 2124 | 2030 |
| 2025 | 2125 | 2031 |
| 2026 | 2126 | 2032 |

Ett konto per år gör att varje avsättning går att följa som en egen fond ända till året då den återförs. 2130-2139 är en extra serie (nr 2) med samma årtal. Överavskrivningar bokas på 2150 och hör inte hit.

## Behörigheter

För att läsa behövs \`reports:read\` och \`agent:read\`. Med \`bookkeeping:write\` kan agenten lägga verifikaten och bokslutet som förslag, och med \`pending_operations:approve\` kan du godkänna dem direkt i samtalet. Du kan också godkänna i appen, under Att göra › Inkorg › Godkänn.

## Begränsningar

- Fonder från beskattningsår som började före 2021 räknas upp när de återförs: 6 % om året började före 2019 och 4 % om det började 2019 eller 2020. Förslaget räknar in uppräkningen (INK2S punkt 4.6d) i bolagsskatten, men går avsättningsåret inte att avgöra ur bokföringen lämnas beloppet åt dig, med en varning.
- En återföring du inte måste göra, till exempel för att kvitta mot ett förlustår, kommer inte med i förslaget. Agenten kan väga den med \`tax-planning\`, men själva bokningen görs på Bokslut-sidan.
- Ingen skatteplanering mellan flera bolag, och ingen beräkning av K10.
- Deklarationen skickas inte härifrån: INK2 lämnar du själv, gärna med SRU-filerna från bokföring.ai. Det flödet tar fram är underlag för dig och revisorn, inte skatterådgivning.`,
  scopes: ['agent:read', 'reports:read', 'bookkeeping:write', 'pending_operations:approve'],
  tools: [
    'bokforing_get_agent_briefing',
    'bokforing_year_end_readiness',
    'bokforing_load_skill',
    'bokforing_propose_dispositioner',
    'bokforing_create_voucher',
    'bokforing_approve_pending_operation',
    'bokforing_run_year_end',
  ],
  faq: [
    {
      q: 'Är det agenten som räknar fram beloppen?',
      a: 'Nej. De kommer från `bokforing_propose_dispositioner`, den beräkning som även Bokslut-sidan i appen bygger på. Agenten visar förslaget, frågar hur du vill göra och lägger ditt val som ett förslag att godkänna. Beräkningen utgår från det som är bokfört, så den ger det slutliga svaret först när året är färdigbokat. Mitt i året är avsättningen den visar ett lägsta värde.',
    },
    {
      q: 'Hur stor avsättning får ett aktiebolag göra?',
      a: 'Upp till 25 % av överskottet före avsättningen, räknat skattemässigt (IL 30 kap. 5 §). För en enskild firma är taket 30 %, men den fonden förs bara in i NE-bilagan och bokförs aldrig.',
    },
    {
      q: 'Vilka konton bokas fonden på?',
      a: 'Varje avsättningsår har sitt konto i serien 2120-2129, med årtalets sista siffra sist: räkenskapsåret 2026 bokas på 2126. Avsättningen är debet 8811 Avsättning till periodiseringsfond och kredit 2126. Vid återföring debiteras fondens konto och krediteras 8819 Återföring från periodiseringsfond.',
    },
    {
      q: 'Hur länge får fonden stå kvar?',
      a: 'Som längst till det sjätte beskattningsåret efter avsättningen. Fonden från 2026 ska alltså återföras senast i bokslutet för 2032, och en fond från 2020 senast i bokslutet för 2026. Äldst går alltid först. Beslutar bolaget om likvidation, går det i konkurs eller upphör näringsverksamheten ska fonderna återföras tidigare.',
    },
    {
      q: 'Är fonden ett räntefritt lån från staten?',
      a: 'Inte helt. För varje år en fond finns kvar när beskattningsåret börjar läggs en schablonintäkt till i deklarationen: fondens saldo gånger statslåneräntan den 30 november året innan det kalenderår då beskattningsåret slutar, men minst 0,5 %. Räntan är 2,55 % för beskattningsår som slutar 2026 och 2,88 % för dem som slutar 2027. Intäkten bokförs inte utan är en justering i INK2S.',
    },
  ],
} satisfies EntryBody
