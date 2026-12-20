// The text of the article mcp-server-for-bokforing; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app's MCP server: over 200 tools, the specialised ones found with
// bokforing_search_tools and the workflows loaded with bokforing_load_skill; a write answers with a
// staged proposal (staged, operation_id, risk_level, actor, approve, preview); agent auto-commit was
// dropped in May 2026 (20260505190027); a key that both stages and approves is a flagged conflict;
// tools a key has no scope for are not listed (isListedFor); the consent screen's three choices per
// company, approval off by default; resources under bokforing://; the tasks extension.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Läser du bara en sak om hur bokföring.ai är byggt, läs den här. MCP är skillnaden mellan en AI som vet saker om din bokföring och en AI som kan sköta den.' },
  { h: 'Vad är MCP?' },
  { p: 'Model Context Protocol är ett öppet protokoll som Anthropic släppte 2024, och som sedan december 2025 förvaltas av Agentic AI Foundation inom Linux Foundation. Med det kan en AI-assistent använda verktyg och läsa data i andra system på ett ordnat sätt.' },
  { p: 'Protokollet har tre delar. Verktyg (tools) är funktioner som agenten kan anropa, var och en med namn, beskrivning och en exakt form för vad den tar emot och svarar. Resurser (resources) är data som agenten kan läsa. Mallar (prompts) är färdiga instruktioner som assistenten kan visa som knappar. För bokföringen är det verktygen som betyder mest, för det är med dem arbetet görs.' },
  { h: 'Varför MCP och inte bara REST?' },
  { p: 'Ett REST-API går att anropa från en AI med lite kod runt omkring, och det fungerar. Men API:t är gjort för en annan sorts användare.' },
  {
    table: [
      ['Skillnad', 'REST', 'MCP'],
      ['Byggt för', 'Kod som någon skriver', 'En AI som arbetar'],
      ['Hitta rätt anrop', 'Någon läser dokumentationen', 'Agenten läser beskrivningarna medan den arbetar'],
      ['Välja vad som görs', 'Bestäms i koden i förväg', 'Agenten väljer efter din fråga'],
      ['Långa körningar', 'Du bygger egen väntan och kontroll', 'Stöd för förlopp finns i protokollet'],
    ],
  },
  { p: 'Det som avgör är att agenten själv ser vilka verktyg som finns och vad de vill ha. Frågar du ”varför ser momsen konstig ut den här månaden?” letar den upp rätt verktyg, utan att någon har byggt ett flöde för just den frågan.' },
  { h: 'Vad bokföring.ai har' },
  { p: 'Det är fler än 200 verktyg, från bankrader och fakturor till moms, lön och bokslut. De vanligaste ligger framme, och resten når agenten med en sökning. Några exempel per område:' },
  {
    ul: [
      '**Bankrader** `bokforing_list_uncategorized_transactions`, `bokforing_suggest_categories`, `bokforing_categorize_transaction`, `bokforing_match_transaction_to_invoice`',
      '**Fakturor** `bokforing_create_invoice`, `bokforing_send_invoice`, `bokforing_mark_invoice_as_paid`, `bokforing_credit_invoice`',
      '**Moms och rapporter** `bokforing_get_vat_report`, `bokforing_vat_review_widget`, `bokforing_get_trial_balance`, `bokforing_get_kpi_report`',
      '**Perioder och bokslut** `bokforing_close_period`, `bokforing_lock_period`, `bokforing_year_end_readiness`, `bokforing_run_year_end`',
      '**Lön** `bokforing_create_salary_run`, `bokforing_calculate_salary_run`, `bokforing_generate_agi`',
    ],
  },
  { p: 'De mer specialiserade verktygen hittar agenten med `bokforing_search_tools`. Färdiga arbetsflöden, som månadsavslutet och genomgången av momsen, finns som instruktioner som agenten hämtar med `bokforing_load_skill`.' },
  { h: 'Varje skrivning väntar på dig' },
  { p: 'Det här är det viktigaste av allt. Ett verktyg som skriver i bokföringen svarar aldrig ”klart, jag har bokfört det”. Det lägger i stället fram ett förslag:' },
  {
    code: `{
  "staged": true,
  "operation_id": "3b1f0c7e-…",
  "risk_level": "medium",
  "actor": { "type": "api_key", "label": "Claude (Anthropic)" },
  "approve": {
    "tool": "bokforing_approve_pending_operation",
    "args": { "operation_id": "3b1f0c7e-…" }
  },
  "preview": {
    "debit_account": "6212",
    "credit_account": "1930",
    "amount": 499,
    "date": "2026-04-14"
  }
}`,
  },
  { p: 'Inget kommer in i huvudboken förrän en människa har sagt ja, i chatten eller under Att göra › Inkorg › Godkänn i appen. Loggen sparar vilken agent som föreslog vad och vem som godkände det, så det går alltid att se hur ett verifikat kom till.' },
  { p: 'Risknivån visar vad som står på spel. Att kontera en bankrad är medel, att låsa en period eller bokföra en lönekörning är hög, och det som har hög risk godkänns aldrig i klump. Någon inställning där agenten bokför själv finns inte: den togs bort i maj 2026, och fälten för den finns inte ens kvar i databasen.' },
  { p: 'Samma tanke gäller behörigheterna. En nyckel som både får lägga förslag och godkänna dem flaggas som en konflikt, och den rätten ger du bara om du verkligen vill släppa på uppdelningen.' },
  { h: 'Börja med att bara låta den läsa' },
  { p: 'Det här är det bästa rådet vi har. Ge agenten bara läsrätt, till exempel `transactions:read`, `reports:read` och `invoices:read`. Utan skrivrätt syns inte ens skrivverktygen för den. Koppla in Claude eller Cursor och fråga saker som ”visa kontoplanen”, ”hur ser råbalansen ut för april?” eller ”vilka bankrader saknar underlag?”.' },
  { p: 'Låt det vara så i en månad. Då ser du hur agenten tänker och var den går fel, innan den får skriva.' },
  { h: 'Så kopplar du in den' },
  { p: 'Enklast är att gå till Agenter, Koppla en agent i appen och trycka Anslut till Claude. Claude öppnas med kopplingens namn och adress ifyllda, och du loggar in med ditt eget konto, så det finns ingen nyckel att hålla reda på. Vid inloggningen väljer du för varje bolag Läsa och skriva, Bara läsa eller Ingen åtkomst, och rätten att godkänna är avslagen tills du själv slår på den. ChatGPT, Grok och andra assistenter når samma server.' },
  { p: 'Adressen, om assistenten frågar efter den:' },
  { code: 'https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing' },
  { p: 'Kodagenter som Claude Code och Cursor, och automatiseringar i n8n, når samma verktyg med samma behörigheter. En nyckel skapar du under Inställningar, API och MCP. En nyckel som börjar med `bokforing_sk_test_` läser ditt riktiga bolag men gör varje skrivning till en provkörning, eftersom det inte finns någon separat sandlåda.' },
  { h: 'Vad det gör möjligt' },
  { p: 'Tre saker som blev möjliga med MCP. Mer om dem står i [Claude och ChatGPT i bokföringen](/blogg/claude-och-chatgpt-i-bokforingen).' },
  {
    ol: [
      'Stäng månaden med en enda mening. Agenten tar stegen, och du godkänner.',
      'Förstå varför en månad ser märklig ut. Agenten tar fram rapporterna och förklarar skillnaden.',
      'Stäm av genom undantagen. Agenten föreslår de matchningar som går ihop, och du tittar bara på resten.',
    ],
  },
  { p: 'Det fungerar eftersom bokföring.ai är ett API ända från början, med MCP lagt ovanpå. Det är vad [Bokföring med AI](/blogg/bokforing-med-ai) menar med huvudboken som grund att bygga på.' },
  { h: 'Det som finns på plats' },
  { p: 'Servern stöder MCP:s tillägg för långa uppgifter, så att ett anrop som tar tid ger agenten något att följa. Den har också resurser under `bokforing://`, som det aktiva bolaget och dess sammanhang, som agenten kan läsa direkt. MCP-servern ingår i alla abonnemang, och själva assistenten betalar du till den som gör den.' },
]

export default body
