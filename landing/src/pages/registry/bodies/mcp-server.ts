import type { EntryBody } from '../types'

export default {
  tldr: 'En MCP-server som ger AI-agenter hela den svenska bokföringen, med över 400 verktyg för verifikat, fakturor, leverantörer, moms, lön och rapporter. Inloggning med OAuth 2.1, PKCE och dynamisk klientregistrering. Läggs till som connector i ChatGPT, Grok, Claude.ai och Claude Desktop, och med ett kommando eller en fil i Claude Code och Cursor.',
  md: `## Servern i korthet

Över 400 verktyg finns att anropa för en MCP-klient. Här är ett urval, sorterat efter område:

| Område | Exempel på verktyg | Behörighet |
|---|---|---|
| Transaktioner | \`bokforing_list_uncategorized_transactions\`, \`bokforing_categorize_transaction\`, \`bokforing_match_transaction_to_invoice\` | \`transactions:read\` / \`:write\` |
| Fakturor | \`bokforing_create_invoice\`, \`bokforing_send_invoice\`, \`bokforing_credit_invoice\` | \`invoices:draft\` / \`:write\` |
| Leverantörer | \`bokforing_list_suppliers\`, \`bokforing_create_supplier_invoice_from_inbox\`, \`bokforing_approve_supplier_invoice\` | \`suppliers:read\` / \`:write\` |
| Rapporter | \`bokforing_get_trial_balance\`, \`bokforing_get_balance_sheet\`, \`bokforing_get_income_statement\`, \`bokforing_get_vat_report\`, \`bokforing_vat_close_check\`, \`bokforing_get_kpi_report\` | \`reports:read\` |
| Bokslut | \`bokforing_year_end_readiness\` (läser), \`bokforing_run_year_end\`, \`bokforing_close_period\`, \`bokforing_explain_voucher_gap\` | \`reports:read\` / \`bookkeeping:write\` |
| Lön | \`bokforing_create_salary_run\`, \`bokforing_calculate_salary_run\`, \`bokforing_book_salary_run\`, \`bokforing_generate_agi\` | \`payroll:read\` / \`:write\` |
| Skatteverket | \`bokforing_vat_declaration_submit\`, \`bokforing_agi_submit\` | \`skatteverket:write\` |
| Godkännande | \`bokforing_list_pending_operations\`, \`bokforing_approve_pending_operation\` | \`pending_operations:read\` / \`:approve\` |
| Revision | \`bokforing_audit_package\`, \`bokforing_export_sie\`, \`bokforing_query_journal\` | \`reports:read\` |

Ett skrivverktyg som rör bokföringen lägger bara upp ett förslag, en \`pending_operation\`, som visar vad som skulle bokföras. Förslaget väntar på ett ja, i appen under Att göra › Att godkänna eller uttryckligen i chatten. Det som aldrig når bokföringen, som att ladda upp ett underlag, görs direkt. En inlämning till Skatteverket blir dessutom av först när du har signerat med BankID.

Kopplingen får de behörigheter du lämnar ikryssade när du ger åtkomst, aldrig fler än din roll i bolaget tillåter, och den når alla dina bolag om du inte begränsar den. Agenten listar dem med \`bokforing_list_companies\` och väljer bolag med \`company_id\`. Utan det gäller det förvalda bolaget.

Behåll \`tool_namespace=bokforing\` i adressen, som i alla adresser på den här sidan: då heter verktygen \`bokforing_*\`.

## Installera i Claude.ai eller Claude Desktop

Knappen i [guiden för att koppla Claude](/docs/api/connect-claude) fyller i allt åt dig. För hand:

1. Gå till Settings › Connectors i Claude och välj Add custom connector.
2. Ange adressen \`https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-connector&auth=required\`. Utan \`auth=required\` fyller rutan i ”None” som inloggning, och inloggningen kommer aldrig upp.
3. Logga in hos bokföring.ai i fliken som öppnas och ge kopplingen åtkomst.
4. Slå sedan på connectorn i de chattar där Claude ska nå bokföringen.

## Installera i ChatGPT

1. I ChatGPT på webben (Plus, Pro eller Business) går du till Inställningar › Säkerhet och inloggning och aktiverar Utvecklarläge.
2. Under Plugins väljer du + och skapar en ny app i utvecklarläge, med \`https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=chatgpt\` som adress.
3. Öppna en ny chatt och välj appen via + › Utvecklarläge. ChatGPT ber dig logga in första gången.

## Installera i Grok

1. Gå till Connectors på grok.com och välj New Connector › Custom.
2. Ange adressen \`https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=grok&auth=required\`. Utan \`auth=required\` uppfattar Grok servern som öppen, och inloggningen sätts aldrig i gång.
3. Grok registrerar sig och skickar dig till inloggningen hos bokföring.ai, där du ger åtkomst.
4. Slå på connectorn i en ny chatt, så kan Grok börja använda den.

## Installera i Claude Code

Ett kommando lägger till servern:

\`\`\`bash
claude mcp add --transport http bokforing \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code"
\`\`\`

Logga sedan in med \`/mcp\`. Någon API-nyckel behövs inte. Arbetsflödena följer med servern: agenten hämtar dem med \`bokforing_load_skill\`, till exempel \`month-end-close\` eller \`year-end-close\`, och \`bokforing_list_skills\` visar alla.

## Installera i Cursor

Lägg servern i \`~/.cursor/mcp.json\` för alla projekt, eller i \`.cursor/mcp.json\` för ett enda:

\`\`\`json
{
  "mcpServers": {
    "bokforing": {
      "url": "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=cursor"
    }
  }
}
\`\`\`

Första gången Cursor ansluter öppnas inloggningen i webbläsaren. Fler klienter, som Gemini och Copilot Studio, finns på [AI-assistenter](/ai-assistenter).

## Med API-nyckel

Kör agenten på en maskin utan webbläsare, till exempel i en CI-körning, skickar du en API-nyckel som bearer-token. Det är samma nyckel som REST-API:t tar:

\`\`\`bash
claude mcp add --transport http bokforing \\
  "https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing&client=claude-code" \\
  --header "Authorization: Bearer $API_KEY"
\`\`\`

Claude Desktop kan också köra en lokal brygga över stdio med nyckeln. Appen visar den färdiga inställningen under Agenter › Koppla en agent.

Där skapar du också nyckeln, som börjar med \`bokforing_sk_\`. Behörigheterna väljer du per nyckel och område, från transaktioner och fakturor till löner, agentförslag och Skatteverket, och de avgör vilka verktyg nyckeln kan anropa. En testnyckel, \`bokforing_sk_test_…\`, läser bolagets riktiga data men gör varje skrivning till en provkörning, och en skrivning som inte går att provköra nekas.

## Revision och behandlingshistorik

Ska ett räkenskapsår till revision, eller behöver du visa den spårbarhet som bokföringslagen kräver, packar \`bokforing_audit_package({ fiscal_period_id })\` året i en zip-fil med:

- SIE 4-filen för året
- rapporterna: saldobalans, resultat- och balansräkning och huvudbok i JSON och CSV, grundbok och momsdeklaration i JSON, och bokslutsbilagorna
- underlagen och ett manifest över dem
- behandlingshistoriken för året
- systemdokumentationen för året

Bara bolagets ägare eller en administratör kan ta fram paketet, och länken för nedladdning gäller en timme. Hur det går till revisorn på schema står i [Revisorspaket med SIE4 på schema](/community/registry/revisorspaket-sie).

## Sånt servern inte gör

- Den kör aldrig andras kod. Skills och arbetsflöden som du skriver själv utförs av agenten på din sida, aldrig på vår server.
- Den bokför inget på egen hand. Inget verifikat blir bokfört förrän en person med behörighet att godkänna har sagt ja, i appen eller i chatten.
- Den släpper aldrig in en koppling i ett bolag där användaren bakom den inte är medlem. Servern prövar medlemskapet vid varje anrop.

## Versionering

Hur en klient hittar inloggningen och registrerar sig bygger på tre standarder: RFC 8414 för auktoriseringsserverns metadata, RFC 9728 för den skyddade resursens metadata och RFC 7591 för dynamisk klientregistrering. Återkallelse av en token följer RFC 7009. Koden är öppen under AGPL-3.0.`,
  scopes: [
    'transactions:read',
    'transactions:write',
    'invoices:draft',
    'invoices:write',
    'suppliers:read',
    'suppliers:write',
    'reports:read',
    'bookkeeping:write',
    'payroll:read',
    'payroll:write',
    'skatteverket:write',
    'pending_operations:read',
    'pending_operations:approve',
  ],
  tools: [
    'bokforing_list_uncategorized_transactions',
    'bokforing_categorize_transaction',
    'bokforing_create_invoice',
    'bokforing_get_vat_report',
    'bokforing_auto_match_period',
    'bokforing_export_sie',
  ],
  faq: [
    {
      q: 'Vad gör MCP-servern?',
      a: 'Den låter en AI-agent läsa och arbeta i bolagets svenska bokföring över HTTP, från kunder och fakturor till verifikat, moms, lön och SIE-export. Över 400 verktyg täcker bokföring, fakturor, leverantörer, moms, lön och rapporter. Agenten loggar in med OAuth 2.1, PKCE och dynamisk klientregistrering, eller använder en API-nyckel.',
    },
    {
      q: 'Hur fungerar inloggningen med OAuth?',
      a: 'Klienten läser .well-known/oauth-protected-resource för att hitta vår auktoriseringsserver och registrerar sig där av sig själv (RFC 7591, på /api/mcp-oauth/register). Därefter skickas du till /api/mcp-oauth/authorize i webbläsaren, loggar in på bokföring.ai och väljer vad kopplingen får göra. Klienten hämtar sedan sin access token från /api/mcp-oauth/token och visar med PKCE (S256) att det är samma klient som började. Den som är ny hos oss skapar ett konto mitt i inloggningen, med BankID eller e-post.',
    },
    {
      q: 'Vilka AI-klienter kan använda den?',
      a: 'Callback-adresserna för claude.ai och Claude Desktop, ChatGPT i utvecklarläge, Grok, Cursor, Gemini och Copilot Studio är godkända på förhand, och lokala adresser (localhost), som Claude Code använder, likaså. Bygger du en egen klient med en publik HTTPS-adress för callback lägger du in den i appen under Agenter › Koppla en agent, vid OAuth-klienter för egna appar. Kan klienten inte logga in med OAuth skickar den i stället en API-nyckel som bearer-token.',
    },
    {
      q: 'Vad får kopplingen göra?',
      a: 'När du ger åtkomst ser du behörigheterna grupperade per område, som transaktioner, avstämning, fakturor, leverantörer, rapporter, bokföring, löner, agentförslag och Skatteverket. För de kända klienterna, som Claude och ChatGPT, är allt ikryssat utom Godkänn. Du kan kryssa ur mer eller trycka på Endast läs. Mer än din roll i bolaget tillåter kan du inte ge: är du läsare kan kopplingen bara läsa. Kopplingen tar du bort under Agenter › Koppla en agent.',
    },
    {
      q: 'Kan agenten bokföra direkt i huvudboken?',
      a: 'Nej. Ett skrivverktyg som rör bokföringen lägger upp ett förslag med förhandsvisning, och det bokförs först när det godkänns. Det gör du i appen under Att göra › Att godkänna, eller i chatten, där agenten anropar bokforing_approve_pending_operation efter att du uttryckligen har sagt ja. Det senare kräver behörigheten pending_operations:approve, och åtgärder med hög risk kräver även confirmed: true. Att ge en koppling rätt att både lägga upp och godkänna förslag kräver ett uttryckligt medgivande, som loggas. Ett bokfört verifikat tas aldrig bort: en rättelse läggs upp med bokforing_correct_entry (storno och en rättad post) eller bokforing_reverse_journal_entry.',
    },
  ],
} satisfies EntryBody
