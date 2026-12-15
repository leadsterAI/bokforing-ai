// The text of the article claude-och-chatgpt-i-bokforingen; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: the MCP tools named here (bokforing_*, the namespace the site
// and the app hand out), vat_close_check's answer (period_label, blockers by kind, payment), the risk
// tiers (src/lib/pending-operations/risk-tiers.ts: create_customer low, categorize_transaction and
// create_invoice medium, the rest named here high; high is never approved in a batch), the grants
// (a rule an owner approves in the app, never an agent), Agenter › Koppla en agent, test keys
// (bokforing_sk_test_, every write a dry run) and GET /api/v1/api-key.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Så här kopplar du Claude eller ChatGPT till bokföringen, och så här ser det ut när de väl är inkopplade. Tre arbetsflöden, med riktiga kontonummer och de verktyg som faktiskt används.' },
  { h: 'REST-API och MCP är inte samma sak' },
  { p: 'Ett **REST-API** använder du från kod. Du skriver ett program, skickar ett anrop och läser svaret.' },
  { p: 'En **MCP-server** använder en agent mitt i ett samtal. Du skriver ”Stäng månaden”, och agenten väljer själv vilka verktyg som behövs, i vilken ordning och med vilka värden. Varje verktyg ser den som en funktion med en beskrivning: vad den gör, vad den vill ha och vad den lämnar tillbaka.' },
  { p: 'Vi har båda. REST-API:t används av egen kod och av verktyg som n8n och Make, och MCP-servern av Claude, ChatGPT, Grok, Cursor och andra assistenter som talar MCP.' },
  { h: 'Arbetsflöde 1: stäng månaden' },
  { p: 'Du skriver till Claude:' },
  { quote: 'Stäng april 2026 i bokföringen. Visa vad som är kvar innan vi låser perioden.' },
  { p: 'Claude hämtar arbetsflödet för månadsavslut med `bokforing_load_skill`, kör `bokforing_vat_close_check` och får ett svar ungefär som det här.' },
  {
    code: `{
  "period_label": "april 2026",
  "ready_to_close": false,
  "blockers": [
    { "kind": "uncategorized_transactions", "count": 3 },
    { "kind": "missing_high_value_receipts", "count": 2 }
  ],
  "payment": { "net_due": 18432, "direction": "pay" }
}`,
  },
  { p: 'Claude föreslår att börja med de tre bankraderna utan konto. Du säger ja, och Claude kör `bokforing_list_uncategorized_transactions` och `bokforing_suggest_categories` och lägger fram tre `bokforing_categorize_transaction`. I appen står tre rader med rimliga konton, 6212 telefon, 4010 inköp och 6071 representation, och du godkänner alla på en gång.' },
  { p: 'Sedan går Claude igenom momsen med `bokforing_vat_review_widget`. Du ser över siffrorna och godkänner, och sist lägger Claude fram `bokforing_lock_period`, som du bekräftar. Några minuter, för något som förut tog en eftermiddag.' },
  { h: 'Arbetsflöde 2: stäm av mot fakturorna' },
  { quote: 'Stäm av de tolv senaste inbetalningarna mot kundfakturorna.' },
  { p: 'Claude kör `bokforing_auto_match_period`, som hittar matchningar för inbetalningar som inte är kopplade, och läser de obetalda fakturorna med `bokforing_list_invoices`. Tio stämmer på kronan och läggs fram med `bokforing_match_transaction_to_invoice`. Två gör det inte, och då frågar Claude.' },
  { quote: 'Faktura 2026-018 är på 8750 kr, men inbetalningen är 8700 kr från en utländsk bank, som verkar ha tagit 50 kr i avgift. Ska skillnaden bokas som bankkostnad?' },
  { p: 'Du svarar ja, och huvudboken får de här raderna.' },
  {
    code: `1930 Företagskonto           +8700
6570 Bankkostnader              +50
1510 Kundfordringar           -8750`,
  },
  { p: 'Du godkänner allt vid en enda kontrollpunkt, och loggen visar vilken Claude-session som föreslog vad, när det skedde och att det var du som sa ja.' },
  { h: 'Arbetsflöde 3: runway varje måndag' },
  { quote: 'Räkna ut runway på de senaste 90 dagarnas burn och jämför med förra månaden.' },
  { p: 'Claude hämtar `bokforing_get_kpi_report`, räknar fram burnen och svarar.' },
  { quote: 'Burn 487,000 kr i månaden (förra månaden 521,000). Kassa 4,2 miljoner. Runway 8,6 månader, 0,7 månader längre än förra månaden. Vill du ha samma rapport varje måndag?' },
  { p: 'Själva schemat lägger du i ett verktyg du redan har, till exempel ett flöde i n8n. Bokföringen har gått från något du tar fram till något du läser medan det händer, och det är nivå 3 i [AI-bokföring 2026](/blogg/ai-bokforing-2026).' },
  { h: 'Så fungerar godkännandet' },
  { p: 'Varje verktyg som skriver svarar med ett förslag och en risknivå. Inget hamnar i huvudboken förrän en människa har godkänt det, vilken nivå det än har.' },
  {
    table: [
      ['Åtgärd', 'Risknivå'],
      ['Ta fram en rapport eller läsa data', 'ingen, bara läsning'],
      ['Lägga upp en kund', 'låg'],
      ['Kontera en bankrad', 'medel'],
      ['Skapa en faktura som utkast', 'medel'],
      ['Godkänna en leverantörsfaktura', 'hög'],
      ['Bokföra en lönekörning', 'hög'],
      ['Stänga en period', 'hög'],
      ['Göra årsbokslutet', 'hög'],
    ],
  },
  { p: 'Något läge där agenten godkänner sig själv finns inte. Det närmaste är en regel som en ägare godkänner i appen, för en viss motpart och upp till ett belopp. Det som har hög risk godkänns aldrig i klump, och det kräver en extra bekräftelse.' },
  { h: 'Så kopplar du Claude till bokföringen' },
  { p: 'Det enklaste sättet behöver ingen nyckel. Under Agenter, Koppla en agent i appen finns knappen Anslut till Claude, som öppnar Claude med kopplingens namn och adress ifyllda. Sedan loggar du in och godkänner, och då är det klart.' },
  { p: 'Ska din egen kod läsa och skriva i stället, med en API-nyckel, gör du så här.' },
  {
    ol: [
      '[Skapa ett konto](app:/register).',
      'Skapa en nyckel under Inställningar, API och MCP. En nyckel som börjar med `bokforing_sk_test_` läser ditt riktiga bolag men gör varje skrivning till en provkörning, så den är ofarlig medan du testar.',
      'Fråga API:t vad nyckeln får göra, med adressen i [API-dokumentationen](/docs/api).',
    ],
  },
  {
    code: `curl "$BAS/api/v1/api-key" \\
  -H "Authorization: Bearer bokforing_sk_test_..."`,
  },
  {
    ol: [
      'Svaret visar nyckelns läge, dess behörigheter och vilka bolag den når.',
      'Börja med att läsa, till exempel kontoplanen eller bankraderna utan konto, innan något får skriva.',
    ],
    start: 4,
  },
  { p: 'I ChatGPT lägger du till samma server som en app i utvecklarläget, och i Grok som en egen koppling. Under Agenter, Koppla en agent finns stegen för varje tjänst under Använder du något annat?, med rätt adress. Bygger du en egen klient står allt i [API-dokumentationen](/docs/api).' },
  { h: 'När du ska avstå' },
  { p: 'Släpp inte in en agent i bokföringen om du aldrig tänker läsa loggen. Ge heller inte samma nyckel rätt både att föreslå och att godkänna bara för att spara tid. Vi varnar och ber om en uttrycklig bekräftelse, men det är fortfarande du som bockar i rutan. Och koppla inte en agent till ett program som saknar fasta regler i grunden, för då litar du på att modellen aldrig gör fel.' },
  { p: 'Agenter i bokföringen fungerar bara när grunden är byggd för det, och det är hela poängen med [Bokföring med AI](/blogg/bokforing-med-ai). Vill du prova är det gratis att börja, koden är öppen och MCP-servern arbetar direkt i din huvudbok.' },
]

export default body
