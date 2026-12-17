// The text of the article flytta-fran-fortnox; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: the Fortnox connection only reads, needs the paid Fortnox
// Integration, takes up to six years (the three latest chosen), registers, invoices, unpaid supplier
// invoices and the asset register, then the archive's documents; customers and suppliers can also
// come from CSV; the bank's history and consent length differ per bank and the app says when a
// consent runs out; Stripe's balance is its own account (1686); API keys under API och MCP with
// the scopes reports:read and bookkeeping:write; Auto at 199 kr a month yearly or 249 monthly.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Bestämt dig för att lämna Fortnox? Här är checklistan för själva flytten: vad du klickar på, i vilken ordning, och vad du ska kontrollera på vägen.' },
  { h: 'Det här tar du med dig' },
  {
    ol: [
      '**Bokföringen.** Verifikat, kontoplan och saldon finns i SIE4. Kunder, leverantörer och de enskilda fakturorna finns inte där: registren tar du ut som filer, och öppna fakturor följer med som saldon.',
      '**Underlagen.** Kvitton som bilder och leverantörsfakturor som PDF. Dem tar du ut ur Fortnox och laddar upp, så hamnar de på sina verifikat. Det är här det mesta av tiden går.',
      '**Integrationerna.** Shopify och WooCommerce har färdiga kopplingar här, Stripe och Zettle inte än. Andra flöden pekar du om mot vårt API, ofta på en kvart per flöde.',
    ],
  },
  { p: 'Bara bokföringen tar ungefär en halvtimme att flytta. Tar du med underlag och integrationer blir det några veckor i kalendern, men under två timmars eget arbete.' },
  { h: 'Steg 1. Öppna ett konto' },
  { p: '[Skapa ett konto](app:/register) med e-post och fyll i organisationsnummer, namn och räkenskapsår. Auto är gratis de första 30 dagarna, med AI-kontering. Efter det kostar Auto 199 kr i månaden om du betalar för ett år, eller 249 kr med månadsbetalning. Du kan också bokföra själv i Open, som är gratis. Själva flytten kostar ingenting.' },
  { h: 'Steg 2. Ta ut SIE-filerna ur Fortnox' },
  {
    ol: [
      'Tryck på företagsnamnet i Fortnox och välj Export.',
      'Välj SIE typ 4 för hela räkenskapsåret med alla serier, och ta en fil för varje år.',
      'Ta ut kunder och leverantörer som filer från registren, om de ska med.',
      'Läs in filerna här under Bokföring, Import och flytt: SIE-filen för det äldsta året först, sedan nästa. Registren släpper du i samma ruta.',
    ],
  },
  { p: 'Flytten direkt från Fortnox finns inte här än, så SIE-filen bär hela bokföringen. Den ska börja med `#FLAGGA 0`, ha `#SIETYP 4` och väger oftast mellan 100 kB och några MB. Hur formatet ser ut står i [SIE4-filen förklarad](/blogg/sie4-forklarad).' },
  { h: 'Steg 3. Kontrollera importen' },
  { p: 'Se över resultatet: hur många verifikat, konton, kunder och fakturor som kom in, och om något fick en anmärkning. Jämför sedan de utgående saldona på 1930 (bank), 1510 (kundfordringar), 2440 (leverantörsskulder), 3001 (försäljning) och 7010 (löner). De ska vara lika på öret. Är de inte det, ta reda på varför innan du går vidare.' },
  { h: 'Steg 4. Läs in banken och skattekontot' },
  { p: 'Bankkopplingen finns inte här än. Till dess tar du ut kontoutdraget som fil ur internetbanken och läser in det under Bokföring, Import och flytt, Bankfil, oftast på företagskontot 1930. Raderna hamnar under Pengar, Bankrader, och en rad som redan finns läses inte in igen. Hur det går till står i [lathunden](/lathund/koppla-banken).' },
  { p: 'Kopplingen till Skatteverket finns inte här än. Skattekontots händelser laddar du ner på Skatteverkets Mina sidor och läser in på samma sätt, och moms och AGI lämnar du in på Skatteverkets webbplats, med underlaget härifrån. Du kan börja bokföra innan det här är gjort.' },
  { h: 'Steg 5. Peka om integrationerna' },
  { p: 'Under Inställningar, Kopplingar slår du på Shopify och WooCommerce. Kopplingarna till Stripe och Zettle finns inte här än. Till dess bokförs Stripe med ett eget flöde mot API:t, som i [Bokföring med n8n och Make](/blogg/bokforing-med-n8n-och-make).' },
  { p: 'Till Make, n8n eller din egen kod behövs en API-nyckel, som du skapar under Inställningar, API och MCP. En dashboard som bara läser klarar sig med `reports:read`, medan en integration som bokför verifikat behöver `bookkeeping:write`. Byt sedan Fortnox-nyckeln mot den nya och adressen mot vår, som står i [API-dokumentationen](/docs/api). Färdiga recept finns i [Bokföring med n8n och Make](/blogg/bokforing-med-n8n-och-make).' },
  { h: 'Steg 6. Kör parallellt, säg sedan upp' },
  { p: 'Under övergångsmånaden bokför du allt nytt här och för in samma sak i Fortnox en gång i veckan. När månaden är slut ska resultaträkningarna vara lika. Är de det kan Fortnox sägas upp. Är de inte det har du en hel månad att hitta felet, utan att något går förlorat.' },
  { p: 'Ta en egen kopia innan du säger upp: en SIE4-fil för varje räkenskapsår, och underlagen under Export, Filexport, Ladda ner filer. Kopian är inget val, för bokföringslagen kräver att räkenskapsinformationen sparas i sju år, även den du aldrig flyttade. Hur lång uppsägningstiden är står i ditt avtal med Fortnox, och under den behöver du inte bokföra där.' },
  { h: 'Det här har du vunnit' },
  {
    ul: [
      '**En runway-dashboard** som du bygger på en eftermiddag. Läs [Runway och burn direkt ur bokföringen](/blogg/runway-och-burn).',
      '**En MCP-server för Claude och Cursor**, så att en agent kan stänga månaden och stämma av. Läs [MCP-server för bokföring](/blogg/mcp-server-for-bokforing).',
      '**Öppen källkod under AGPL**, som du kan läsa och köra själv.',
      '**Ett pris** där API, MCP och AI-kontering redan ingår. Se [priserna](/priser) och [jämförelsen med Fortnox](/byt/fortnox).',
    ],
  },
  { p: 'Hela bytet steg för steg står i [Byta bokföringsprogram](/blogg/byta-bokforingsprogram), och varför det spelar roll i [Bokföring med AI](/blogg/bokforing-med-ai).' },
  { h: 'Kom igång' },
  { p: '[Skapa kontot](app:/register) och läs in en SIE4-fil för det senaste räkenskapsåret. En import går att ångra utan kostnad, så det enda du sätter på spel är en halvtimme.' },
]

export default body
