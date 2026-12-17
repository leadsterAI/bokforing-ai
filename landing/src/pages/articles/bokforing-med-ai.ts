// The text of the article bokforing-med-ai; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: an agent's writes wait as proposals unless it was given the
// right to approve (the Godkänn scope); booked vouchers are never changed, a correction is a new
// voucher; the Behandlingshistorik log; VAT and AGI are filed on Skatteverket's site (no connection here yet); Stripe's balance is 1686.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'De första bokföringsprogrammen gjordes för revisorer, och nästa våg för småföretagare som hade fått nog av pärmar. Den som kommer nu görs för agenter. Dubbel bokföring fungerar som den har gjort sedan 1494, men vägen in är ett API som en språkmodell kan anropa i stället för ett formulär att fylla i.' },
  { h: 'Varför fungerar inte de gamla programmen för agenter?' },
  { p: 'Ett vanligt bokföringsprogram utgår från en människa som öppnar appen, läser ett kvitto, väljer i en lista och sparar. Skärmar, datamodell och behörigheter är byggda kring klick.' },
  { p: 'Försöker du automatisera ovanpå ett sådant program märker du snart att API:t kom till i efterhand. Fälten saknar beskrivning, samma sak har olika namn på olika ställen, och knappen Bokför har ingen motsvarighet i API:t. Att inget bokförs utan ett godkännande är rätt tänkt, men godkännandet borde vara ett anrop med en tydlig form, inte ett klick i ett fönster som råkar finnas.' },
  { h: 'Vad är det som har ändrats?' },
  { p: 'Tre saker föll på plats ungefär samtidigt.' },
  {
    ol: [
      '**Språkmodellerna blev goda nog.** Med kontoplanen och historiken framför sig konterar en modell en vanlig svensk leverantörsfaktura rätt för det mesta.',
      '**MCP blev standard.** [Model Context Protocol](https://modelcontextprotocol.io) gav agenter ett ordnat sätt att använda verktyg, så att ”stäng månaden” kan vara ett arbetsflöde och inte en lista att bocka av.',
      '**Öppen bankdata kom till Sverige.** Genom PSD2 kommer transaktionerna från banken samma dag, och ingen behöver längre ladda ner en CSV-fil.',
    ],
  },
  { p: 'Tillsammans betyder det att kontering, avstämning och deklarationer kan skötas av en agent som läser huvudboken och banken, föreslår och låter dig säga ja.' },
  { h: 'Vem gör vad?' },
  { p: 'Rollerna byter plats. Förut gjorde du arbetet, programmet kontrollerade formen och revisorn granskade. Nu gör agenten arbetet, huvudboken kontrollerar reglerna (att debet är lika med kredit, att perioden är öppen, att kontot finns och att momsen stämmer) och du godkänner vid kontrollpunkter, ofta många rader på en gång. Revisorn granskar loggen.' },
  { p: 'Det upplägget kräver att bokföringen är ett API från första början. Det är vad vi menar med en huvudbok med fasta regler: något som bara kan fyllas på, aldrig skrivas över, som nås med REST och MCP och har en logg som håller för bokföringslagen.' },
  { h: 'Hur ser det ut i vardagen?' },
  { h3: 'Kontering med historiken som stöd' },
  { p: 'När dagens kortbetalningar från Stripe läses in via API:t, säg 1495 kr med moms, jämför agenten med hur samma motpart har bokförts tidigare, ser efter momsen och föreslår ett verifikat på försäljningsdagen.' },
  {
    code: `Verifikat A 412
Datum: 2026-05-09
Text: Stripe-försäljning 2026-05-09 (samlat, underlag: Stripes betalningslista)
1686 Fordringar för kontokort och kuponger   +1495.00
3001 Försäljning inom Sverige, 25 % moms      -1196.00
2611 Utgående moms 25 %                        -299.00`,
  },
  { p: 'Saldot hos Stripe är ett eget konto, 1686, på samma sätt som ett bankkonto. När Stripe betalar ut till banken är det en överföring, 1930 mot 1686, och ingen ny intäkt. Allt det godkänner du i ett svep nästa morgon.' },
  { h3: 'Avstämning mot fakturorna' },
  { p: 'En inbetalning på 8750 kr paras ihop med faktura 2026-018, som har samma belopp. Agenten föreslår 1930 mot 1510, och när du har godkänt är fakturan betald och kundreskontran uppdaterad. Har en utländsk bank tagit 50 kr på vägen föreslår agenten hur skillnaden ska bokas, skriver varför och väntar på dig. Du tittar bara på undantagen.' },
  { h3: 'Momsen' },
  { p: 'När perioden är slut tar agenten fram rapporten, går igenom sådant som omvänd skattskyldighet och handel inom EU, gör i ordning deklarationen och lägger den för godkännande. När du har sagt ja lämnar du in den på Skatteverkets webbplats, eftersom kopplingen dit inte finns här än.' },
  { h: 'Varför är lagkraven grunden?' },
  { p: 'Det är lätt att tro att lagkraven blir mindre viktiga när en AI bokför. Det är tvärtom: det är de som gör upplägget möjligt. Bokföringslagen (1999:1078) kräver att verifikat bara ändras på ett spårbart sätt, att numren följer på varandra utan luckor och att allt går att följa från transaktion till deklaration. Det går alldeles utmärkt, men bara om huvudboken har fasta regler och aldrig skriver över något. En språkmodell ska aldrig själv ändra en siffra. Den föreslår, och huvudboken bestämmer.' },
  { p: 'Hos oss sker det i tre lager.' },
  {
    ol: [
      '**En huvudbok och en logg som bara fylls på.** Ett bokfört verifikat tas aldrig bort och skrivs aldrig över. En rättelse blir ett nytt verifikat.',
      '**Fasta regler.** Debet är lika med kredit, perioder kan låsas, momsen följer Skatteverkets regler och kontoplanen följer BAS.',
      '**Agenterna.** En agent och en människa läser och skriver genom samma API, och det en agent vill skriva väntar på en människas ja, om du inte själv har gett den rätt att godkänna.',
    ],
  },
  { p: 'Revisorn behöver inte längre fråga vem som bokförde något. Där står vilken agent som föreslog det och vem som godkände, och när. Mer finns på [säkerhetssidan](/sakerhet) och i [AI-bokföring 2026](/blogg/ai-bokforing-2026).' },
  { h: 'Vad kan man bygga ovanpå?' },
  { p: 'Huvudboken är det mest detaljerade bolaget har om sig självt. Där står vilken kund, vilken vara och vilken period varje krona hör till. Det som har fattats är ett API som agenter och dashboards kan läsa medan det händer. Med det på plats kan du bygga en [runway som räknas om varje dag](/blogg/runway-och-burn), en [agent som håller koll på förfallna fakturor](/blogg/paminnelser-med-agent) eller prova nya priser utifrån marginalen på varje leverans. Mer om det står i [Bokföringen som verktyg för tillväxt](/blogg/bokforing-for-tillvaxt).' },
  { h: 'Var börjar jag?' },
  { p: 'Du behöver ingen AI-strategi för att börja. Du behöver ett program där bokföringen är ett API från grunden, en flytt som inte tar tre månader (en SIE4-import tar oftast mindre än tio minuter, och du kan köra parallellt en månad om du vill) och ett sätt att godkänna som du litar på, med kontrollpunkter, en logg och rättelser som aldrig suddar ut historiken.' },
  { p: 'Sedan tar du in AI:n en bit i taget: först konteringen, sedan avstämningen och momsen, och till sist egna agenter ovanpå huvudboken. bokföring.ai är öppen källkod med REST och MCP och är gratis att börja med. Koden är licensierad under AGPL-3.0, och du kommer igång när du [skapar ett konto](app:/register).' },
]

export default body
