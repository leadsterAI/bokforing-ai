import type { EntryBody } from '../types'

export default {
  tldr: 'Momsflödet i MCP-servern för bokföring.ai bygger momsdeklarationen på huvudboken, prövar varje ruta mot 26xx-kontona och mot perioden innan och pekar ut det som inte stämmer. Varje bokning är ett förslag som väntar på dig, och till Skatteverket går ingenting förrän du har sagt ja och skrivit under med BankID.',
  md: `## Vad det är

Momsflödet är ett av arbetsflödena som [MCP-servern](/community/registry/mcp-server) för bokföring.ai ger en ansluten AI-assistent. Det bygger momsdeklarationen på bolagets huvudbok och kontrollerar siffrorna innan något bokförs eller skickas. Det fungerar för månads-, kvartals- och årsmoms, och momsperioden läses från bolagets inställningar.

Instruktionerna om rutorna, omvänd skattskyldighet, EU-handel, import och representation ligger på servern och hämtas när de behövs. De följer därför produkten och gäller just ditt bolag.

## Så går flödet

1. \`bokforing_get_agent_briefing\`: bolagsform, bokföringsmetod och om Skatteverket är kopplat. Flödet finns bara för momsregistrerade bolag; är bolaget inte registrerat tar det slut här.
2. \`bokforing_load_skill("quarterly-vat-review")\` hämtar genomgången, med rutorna och de vanligaste felen. Reglerna finns i [\`horizontal/swedish-vat\`](/instruktioner/swedish-vat), som hämtas på samma sätt. Rutor och momsregler tas aldrig ur minnet.
3. Är allt i perioden bokfört? Svaret kommer från \`bokforing_vat_close_check\`: \`ready_to_close\`, momsperioden, sista dagen och det som hindrar, som \`uncategorized_transactions\`, \`unapproved_supplier_invoices\`, \`bank_unreconciled\`, \`missing_high_value_receipts\` eller \`reverse_charge_input_missing\`. Obokförda rader går först till arbetsflödet \`bookkeep\` och en bankdifferens till \`reconcile-month\`.
4. Rutorna hämtas med \`bokforing_get_vat_report\` och ställs mot det som står på 26xx-kontona och mot perioden innan. Med \`bokforing_query_journal\` och \`bokforing_get_general_ledger\` letar agenten upp verifikaten bakom varje avvikelse.
5. Resultatet redovisas ruta för ruta, och det som sticker ut kommer med sina verifikat.
6. Momsredovisningen bokas före inlämningen: \`bokforing_book_vat_settlement\` lägger verifikatet som för periodens moms till 2650 (1650 vid återbetalning) som ett förslag du godkänner.
7. Vill du lämna in och är Skatteverket kopplat: \`bokforing_vat_declaration_validate\` provkör deklarationen hos Skatteverket och kontrollerar att den är komplett, \`bokforing_vat_declaration_status\` visar om perioden redan är deklarerad och \`bokforing_vat_declaration_submit\` lägger inlämningen som ett förslag. Efter ditt godkännande skriver du under med BankID. Saknas kopplingen gör du inlämningen själv.

Du godkänner i appen under Att göra › Att godkänna, eller i chatten om kopplingen fick rätten Godkänn; där anropar agenten \`bokforing_approve_pending_operation\` först efter ditt ja. En högriskoperation, som inlämningen, kräver också \`confirmed: true\`.

## Installera

Lägg till servern i Claude Code:

\`\`\`
claude mcp add --transport http bokforing \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code"
\`\`\`

Skriv sedan \`/mcp\` och logga in med OAuth, så behövs ingen API-nyckel. Be därefter agenten om momsen, till exempel:

\`\`\`
Gör momsdeklarationen för tredje kvartalet
\`\`\`

Flödet hämtas från servern, och verktygen heter \`bokforing_*\` som i listan nedan. I claude.ai, ChatGPT och andra assistenter läggs servern till som en koppling: se [Koppla Claude](/docs/api/connect-claude) och [AI-assistenter](/ai-assistenter).

## Det här gör skillen inte

- Bokför inget på egen hand. Allt som skrivs blir ett förslag som du ser innan det godkänns.
- Skickar inget till Skatteverket förrän du har sagt ja och skrivit under med BankID.
- Gissar aldrig vilken ruta något hör till och hittar inte på momsregler.
- Rör inte en låst period. En rättelse som gäller en låst momsperiod görs i en öppen period.
- Skickar inte den periodiska sammanställningen för EU-försäljning, men påminner om att den lämnas separat.

## En begränsning

Siffrorna blir aldrig bättre än bokföringen bakom dem. Finns obokförda bankrader, oattesterade leverantörsfakturor eller en skillnad mot banken i perioden är rutorna bara preliminära. Det får du veta, och inget lämnas in.`,
  scopes: [
    'agent:read',
    'reports:read',
    'compliance:read',
    'bookkeeping:write',
    'skatteverket:write',
    'pending_operations:read',
    'pending_operations:approve',
  ],
  tools: [
    'bokforing_get_agent_briefing',
    'bokforing_load_skill',
    'bokforing_vat_close_check',
    'bokforing_get_vat_report',
    'bokforing_query_journal',
    'bokforing_get_general_ledger',
    'bokforing_get_vat_settlement_proposal',
    'bokforing_book_vat_settlement',
    'bokforing_vat_declaration_validate',
    'bokforing_vat_declaration_status',
    'bokforing_vat_declaration_submit',
    'bokforing_approve_pending_operation',
  ],
  faq: [
    {
      q: 'Hur redovisas Stripes avgifter i momsdeklarationen?',
      a: 'Två sorters avgifter hanteras olika. Avgiften för kortbetalningarna är en betaltjänst och därmed momsfri (10 kap. 33 § mervärdesskattelagen). Den bokförs på 6570 Bankkostnader och påverkar ingen ruta. Programvaran, som Billing, Tax och Radar, köper du av Stripes irländska bolag, och där gäller omvänd skattskyldighet: inköpet hör till ruta 21, den utgående momsen till ruta 30 (2614) och lika stor ingående moms till ruta 48 (2645). Båda sorterna står var för sig på Stripes månadsfaktura. Ruta 60 är momsen på varor som importeras från länder utanför EU, så Stripe hamnar aldrig där.',
    },
    {
      q: 'Vad menas med blockern `reverse_charge_input_missing`?',
      a: 'Att omvänd skattskyldighet bara är bokförd till hälften. Har bolaget full avdragsrätt ska ett köp av tjänster från ett annat EU-land ge lika stora belopp på 2614, utgående moms i ruta 30, och på 2645, ingående moms i ruta 48. Fattas den ena halvan, eller har den utgående momsen bokats på 2611 och hamnat i ruta 10, säger `bokforing_vat_close_check` till. Fältet `check_code` på blockern visar vilken kontroll det gäller, till exempel `RC_INPUT_VAT_MISMATCH`, och kontrollen står också i `declaration_checks`. Felet rättas med en ny bokning som väntar på ditt godkännande.',
    },
    {
      q: 'Skickar flödet deklarationen till Skatteverket?',
      a: 'Endast när du ber om det och bolaget har kopplat Skatteverket. Deklarationen provkörs först mot Skatteverkets kontroll, och sedan läggs inlämningen som ett förslag med hög risk. Efter ditt godkännande kommer en länk där du skriver under med BankID, och inte förrän då är den inlämnad. Har bolaget ingen koppling, eller ingår inte inlämning till Skatteverket i abonnemanget, lämnar du siffrorna som flödet har gått igenom på skatteverket.se. Deklarationen kan också laddas ner som fil i appen.',
    },
    {
      q: 'Vad krävs för att komma igång?',
      a: 'En AI-assistent som klarar MCP, till exempel Claude Code, och ett konto hos bokföring.ai. Du loggar in med OAuth via `/mcp`, och den som saknar konto skapar ett i samma steg, med BankID eller e-post. Med en inloggning når du varje bolag där du är medlem, men flödet tar ett bolag och en momsperiod åt gången.',
    },
  ],
} satisfies EntryBody
