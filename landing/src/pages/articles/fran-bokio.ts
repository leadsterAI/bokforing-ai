// The text of the article fran-bokio; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app and our /byt/bokio page: the Bokio connection reads customers,
// suppliers, customer and credit invoices, supplier invoices and the receipts (src/lib/providers/bokio),
// needs Plus, Premium or Business and the SIE files first; the SIE import can take only the accounts a
// file uses (sie-preview-mappings.ts); Bokio's prices as read on bokio.se on 2026-12-10.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Bokio var tidigt med att göra bokföring enkel för svenska småföretag. Gratisplanen är borta, men enkelheten finns kvar, och för en enskild firma eller ett nystartat aktiebolag är det fortfarande ett bra program att börja i. Ett första program växer man dock ur, och det märks ofta ungefär när man börjar fundera på automation.' },
  { h: 'När bolaget har vuxit ur Bokio' },
  { p: 'Tre tecken brukar synas tydligt.' },
  {
    ol: [
      '**Bokföringen ska prata med andra system.** Stripe rakt in i bokföringen, en signal i Slack när burnen drar iväg, en agent som stämmer av. Hos Bokio är API:t ett tillägg för 89 kr i månaden, gratis medan det är i beta. Här är REST-API:t och MCP-servern själva grunden, och appen och era agenter arbetar i samma huvudbok.',
      '**Ni har blivit fler.** Hos Bokio kostar varje extra användare 49 kr i månaden. Här ingår hur många användare som helst, och varje API-nyckel får sina egna behörigheter.',
      '**Planen ni behöver kostar mer än alternativet.** Bokio Premium kostar 359 kr i månaden vid årsbetalning, du betalar kvartal eller år i förskott, och årsredovisningen görs av en annan tjänst för 1795 kr. Auto kostar 199 kr i månaden vid årsbetalning och 249 kr månad för månad, med fakturering, lön och årsredovisning. Open är gratis om du bokför själv.',
    ],
  },
  { p: 'Stämmer inget av det in på er, stanna kvar i Bokio. Det gör det det är byggt för, och gör det bra.' },
  { h: 'Det här är annorlunda när du kommer från Bokio' },
  { p: '**SIE-filen läses in först.** Kopplingen till Bokio hämtar kunder, leverantörer, kundfakturor, kreditfakturor och leverantörsfakturor, men inte verifikaten. Bokföringen kommer med SIE-filen, och den läser du in innan du kopplar Bokio. Kopplingen hämtar bara fakturor från år som redan finns i bokföringen, så ta med alla år först.' },
  { p: '**Bokio skriver med hela kontoplanen.** Filen räknar upp över tusen BAS-konton, också dem du aldrig har använt. Vid importen kan du välja att bara ta med de konton som filens saldon och verifikat använder.' },
  { p: '**Kvittona kommer med kopplingen.** När flytten är klar trycker du Hämta underlag, så läggs kvittona du har laddat upp i Bokio på sina verifikat.' },
  { p: 'Resten går till som när du [flyttar från Fortnox](/blogg/flytta-fran-fortnox).' },
  { h: 'Steg för steg' },
  { h3: '1. Ta ut filerna ur Bokio' },
  { p: 'Öppna Inställningar och Exportera data. Tryck på de tre prickarna vid räkenskapsåret och välj SIE 4, ett år i taget om du har flera. Under Exportera data finns också Kvitton, om du vill ha en egen kopia av underlagen. Gör det här medan planen fortfarande gäller.' },
  { h3: '2. Skapa kontot och läs in' },
  {
    ol: [
      '[Skapa ett konto](app:/register) med e-post. Auto är gratis de första 30 dagarna.',
      'Gå till Bokföring, Import och flytt, SIE-fil och läs in filerna, det äldsta året först.',
      'Skapa en integrationstoken med alla läsbehörigheter i Bokio under Inställningar, API Tokens. Företags-ID står i webbadressen när bolagets översikt är öppen i Bokio.',
      'Tryck Öppna under Hämta från annat system, välj Bokio och fyll i token och företags-ID. Välj vad som ska med och starta, så hämtas kunder, leverantörer och fakturor.',
      'Tryck Hämta underlag när flytten är klar, så läggs kvittona på de verifikat de hör till.',
    ],
  },
  { p: 'Kopplingen kräver Bokio Plus, Premium eller Business. Har du Basic läser du in kunder och leverantörer från CSV i stället.' },
  { p: 'Jämför sedan de utgående saldona mot Bokio på 1930 (bank), 1510 (kundfordringar), 2440 (leverantörsskulder), 3001 (försäljning) och 6000-serien.' },
  { h3: '3. Läs in banken och skattekontot' },
  { p: 'Bankkopplingen och kopplingen till Skatteverket finns inte här än. Till dess läser du in kontoutdraget och skattekontots händelser som filer under Bokföring, Import och flytt, och lämnar in moms och AGI på Skatteverkets webbplats. Kopplingen till Stripe och bolagets inkorgsadress finns inte heller här än, så leverantörsfakturor som kommer med mejl laddar du upp under Dokument › Inkommande. Egna flöden pekar du om mot API:t. Färdiga recept finns i [Bokföring med n8n och Make](/blogg/bokforing-med-n8n-och-make).' },
  { h3: '4. Kör parallellt och säg upp' },
  { p: 'Hos Bokio binder du dig inte längre än perioden du har betalat, men planen förnyas om du inte säger upp den. Kör gärna båda resten av perioden, säg upp i god tid före nästa och ta en sista export av SIE4 för alla år innan du stänger. Räkenskapsinformationen ska sparas i sju år, även för åren du inte flyttade. Ta därefter bort Bokio-nyckeln, för den behövs bara för att läsa.' },
  { h: 'Det här vinner du, och det här förlorar du' },
  { p: 'Bokio är gjort för att bokföring ska vara enkel. Vi har gjort den till något att bygga vidare på.' },
  {
    ul: [
      '**REST och MCP från början.** Bygg en runway-dashboard på en eftermiddag, se [Runway och burn direkt ur bokföringen](/blogg/runway-och-burn), eller låt Claude stänga månaden genom [MCP-servern](/blogg/mcp-server-for-bokforing).',
      '**Ett pris där allt ingår.** AI-kontering, API och årsredovisning finns i Auto. Se [jämförelsen med Bokio](/byt/bokio).',
      '**Öppen källkod.** Hela huvudboken är licensierad under AGPL och går att läsa och köra själv.',
    ],
  },
  { p: 'Det du förlorar är Bokios mycket enkla start. För den som aldrig har bokfört är den fortfarande svår att slå, och kvitton laddar du här upp från mobilen i stället för i en egen kvittoapp. Ett gratisalternativ med automatik finns inte heller, eftersom Open är manuellt.' },
  { h: 'När det inte lönar sig' },
  { p: 'Har du en enskild firma som inte ska växa, skickar fem fakturor i månaden och inte tänker koppla på något, stanna i Bokio. Tycker du att Bokio fungerar precis som det är finns det ingen anledning att byta heller.' },
  { h: 'Kom igång' },
  { p: '[Skapa ett konto](app:/register) och läs in en SIE4-fil från Bokio. Du behöver inte säga upp något än, bara känna efter hur det är när bokföringen går att bygga vidare på. Varför det spelar roll står i [Bokföring med AI](/blogg/bokforing-med-ai).' },
]

export default body
