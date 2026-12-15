// The text of the article ai-bokforing-2026; its title, lead and date are in ../blogPosts.ts.
// Builds on the AI articles above (bokforing-med-ai, mcp-server-for-bokforing) and the plans on /priser.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'AI-bokföring betyder olika saker beroende på vem du frågar. I praktiken finns det tre nivåer under samma ord, och det är lätt att köpa den ena när du ville ha den andra.' },
  { h: 'En definition' },
  { p: 'AI-bokföring är när en AI gör arbetet i bokföringen, som kontering, avstämning och moms, medan ett system med fasta regler kontrollerar att varje verifikat balanserar, att perioden är öppen och att momsen går ihop. Allt loggas, och en människa godkänner förslagen i stället för att mata in raderna.' },
  { h: 'Nivå 1: förslag på konto' },
  { p: 'Du öppnar en bankrad eller en faktura, programmet föreslår konto och moms, och du godkänner. Det finns i de flesta moderna program och sparar några sekunder per rad, men du gör fortfarande arbetet, rad för rad.' },
  { h: 'Nivå 2: hela arbetsflöden' },
  { p: 'Här tar AI:n ett helt arbete i taget, och du tittar på det som sticker ut.' },
  {
    ul: [
      'Avstämningen. Banken matchas mot kund- och leverantörsfakturorna för hela månaden, och du ser undantagen.',
      'Momsen. Rutorna tas fram ur huvudboken, och du granskar och skriver under med BankID.',
      'Lönen. Lönekörningen läggs upp, skatten och avgifterna räknas av systemet, och du godkänner och lämnar arbetsgivardeklarationen.',
    ],
  },
  { p: 'Arbetet byter karaktär. Du slutar producera bokföring och börjar granska den.' },
  { h: 'Nivå 3: bokföringen som byggsten' },
  { p: 'Här blir huvudboken en källa för andra flöden. Ett flöde som påminner kunder om förfallna fakturor, ett som skriver kassaläget i Slack varje måndag, eller ett som visar marginalen kund för kund. Det mäts inte i sparade minuter, utan i vad du kan bygga som inte gick förut. Exempel finns i artiklarna om påminnelser, runway och bruttomarginal per kund.' },
  { h: 'Det här är det inte' },
  {
    ul: [
      'En chattbot ovanpå ett gammalt program. AI:n behöver ett API som tar emot strukturerade förslag och kontrollerar dem mot fasta regler, inte en ruta att skriva i.',
      'En AI som skriver direkt i huvudboken. AI:n föreslår, systemet kontrollerar och en människa godkänner. Annars blir varje missförstånd ett verifikat som måste rättas.',
      'Ett sätt att slippa reglerna. Bokföringslagen kräver en obruten serie av verifikationer och att en rättelse syns. Det klarar systemet bara om det är byggt så från början.',
    ],
  },
  { h: 'Varför det går nu' },
  {
    ul: [
      'Språkmodellerna har blivit bra nog att läsa en faktura och en kontoplan och förklara sitt förslag, så att en människa kan bedöma det.',
      'MCP blev en standard. Model Context Protocol ger en AI-assistent ett ordnat sätt att använda bokföringen som ett verktyg, i stället för att bara veta om den.',
      'Bankerna är öppna. Med PSD2 kommer transaktionerna in direkt från banken varje dygn, i stället för när någon laddar ner en fil.',
    ],
  },
  { h: 'Så börjar du' },
  {
    ol: [
      'Flytta in historiken med SIE4-filer från ditt nuvarande program, eller med kopplingen till Fortnox, Bokio eller Spiris.',
      'Koppla banken och låt AI:n föreslå konteringar. Förslagen utgår från hur samma motpart har bokförts tidigare, och du godkänner.',
      'Lägg till nivå 2 där den gör mest nytta, oftast avstämningen eller momsen.',
    ],
  },
  { p: 'Nivå 3 följer av sig själv när du ser huvudboken som en källa till data. Artikeln om Claude och ChatGPT i bokföringen visar fem saker att börja med.' },
  { h: 'Vad systemet behöver klara' },
  { p: 'Nivå 1 klarar de flesta program, för det räcker med förslag och en knapp för att godkänna. Sedan växer kraven. En MCP-server gör att assistenter och flöden når samma verktyg, och öppen källkod låter dig läsa hur kontrollerna fungerar:' },
  {
    table: [
      // No-break spaces: a head like "Nivå 2" must not split in a narrow column.
      ['Krav', 'Nivå\u00a01', 'Nivå\u00a02', 'Nivå\u00a03'],
      ['Ett API från grunden', 'Behövs inte', 'Krävs', 'Krävs'],
      ['Regler i systemet, inte i AI:n', 'Behövs inte', 'Krävs', 'Krävs'],
      ['En logg som inte skrivs över', 'Behövs inte', 'Krävs', 'Krävs'],
      ['MCP-server', 'Behövs inte', 'Hjälper', 'Krävs'],
      ['Öppen källkod', 'Behövs inte', 'Hjälper', 'Hjälper'],
    ],
  },
  { p: 'Stannar du på nivå 1 spelar valet av system mindre roll. Vill du växa in i nivå 2 och 3 avgörs det redan när du väljer. bokföring.ai är byggt för nivå 3, med REST-API, MCP-server och en huvudbok där inget skrivs över, och du kan börja på nivå 1 och växa i samma system.' },
]

export default body
