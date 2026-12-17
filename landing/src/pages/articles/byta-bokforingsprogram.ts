// The text of the article byta-bokforingsprogram; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: Fortnox, Björn Lundén and Briox serve the books over their
// connection (sieViaApi in src/lib/providers/catalog.ts), Spiris and Bokio need SIE files first; the
// three latest years are chosen; the source number is kept on each voucher; the import suggests a
// BAS 2026 account for each account in the file; Ingående lönesaldon; Ångra import.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Att byta bokföringsprogram ska inte vara krångligare än att byta e-postprogram, och för de flesta bolag är det inte det heller. Här går vi igenom resten: vad som kan ställa till det, vad som inte gör det och hur du tar bytet i din egen takt.' },
  { h: 'Tekniken är det lätta' },
  { p: 'SIE4 är en svensk standard från 1990-talet som alla bokföringsprogram kan skriva och läsa. Ett helt räkenskapsår ryms i en fil på några hundra kilobyte, och den läses in på några sekunder. Från Fortnox, Björn Lundén och Briox behövs inte ens filen, för där hämtar kopplingen bokföringen åt dig.' },
  { p: 'Det som är värt att fundera på är vad du byter till. De äldre programmen är gjorda för en människa som klickar sig igenom formulär. Här är huvudboken ett API från första raden, med fasta regler i databasen och en MCP-server för agenter, så att människor och program kan läsa och skriva på samma villkor. Varför det spelar roll står i [Bokföring med AI](/blogg/bokforing-med-ai).' },
  { h: 'När det är dags att byta' },
  {
    ol: [
      '**Du ville automatisera men kom inte vidare.** Stripe skulle in i bokföringen av sig själv, eller Claude skulle stämma av månaden, men API:t kom i efterhand och dokumentationen fanns inte.',
      '**Du betalar för varje del.** Fakturering, lön, API, kvittotolkning och årsredovisning är ofta egna tillägg. [Priskalkylatorn](/priskalkylator) räknar med leverantörernas egna listpriser.',
      '**Ditt första program räcker inte längre.** När ni blir fler kostar varje användare extra, API:t finns bara på de dyrare planerna och kopplingarna blir handpåläggning.',
    ],
  },
  { p: 'Känner du inte igen något av det behöver du kanske inte byta. Gör du det är det värt en eftermiddag att prova.' },
  { h: 'Guider för varje program' },
  {
    ul: [
      '[Flytta från Fortnox: vad som följer med, och vad du gör före](/blogg/flytta-fran-fortnox)',
      '[Flytta från Spiris, tidigare Visma eEkonomi](/blogg/flytta-fran-spiris)',
      '[Från Bokio: när bolaget har vuxit ur sitt första program](/blogg/fran-bokio)',
    ],
  },
  { p: 'Vill du förstå själva formatet, läs [SIE4-filen förklarad](/blogg/sie4-forklarad). Saknar du känslan av ett program som är installerat på datorn kan du [installera bokföring.ai som app](/blogg/installera-som-app).' },
  { h: 'Så går bytet till' },
  {
    ol: [
      '**Skapa ett konto.** Med e-post är du inne på några minuter.',
      '**Hämta bokföringen.** Från Briox hämtar kopplingen räkenskapsåren åt dig, de tre senaste som förval. Från andra program tar du ut SIE4-filer och läser in dem.',
      '**Hämta registren.** Kopplingen till Bokio eller Briox tar med kunder, leverantörer och fakturor, som SIE4 inte bär; Bokio kopplar du efter SIE-importen. Från andra program läser du in registren som filer. Det gamla numret sparas på varje verifikat.',
      '**Läs in banken.** Ta ut kontoutdraget som fil ur internetbanken och läs in det. Bankkopplingen finns inte här än.',
      '**Stäm av de utgående saldona.** Saldot på 1930 ska stämma med banken och med det gamla programmet, på öret.',
      '**Kör parallellt en månad.** Bokför i båda programmen under övergången. Alla gör inte det, men det är lugnande om något skulle ha gått snett i importen.',
      '**Moms och AGI.** Underlaget tas fram här och lämnas in på Skatteverkets webbplats, eftersom kopplingen dit inte finns här än.',
      '**Säg upp det gamla.** När en hel momsperiod har gått utan skillnader kan du stänga det gamla i lugn och ro.',
    ],
  },
  { p: 'Det egna arbetet under de veckorna brukar stanna under två timmar.' },
  { h: 'Det här är bra att tänka på' },
  { p: '**Kontoplanen.** Den kommer med SIE4-filen. Har ni hittat på egna kontonummer vid sidan av BAS är bytet ett bra läge att rensa, och importen föreslår ett konto ur BAS 2026 för vart och ett i filen.' },
  { p: '**Integrationerna.** Shopify och WooCommerce har färdiga kopplingar. Stripe, Zettle och bolagets inkorgsadress finns inte här än, så leverantörsfakturor på mejl laddar du upp under Dokument › Inkommande. Andra flöden, som lönesystem och Make, pekar du om mot det nya API:t.' },
  { p: '**Öppna fakturor.** I SIE4 finns bara saldot på 1510. Kopplar du det gamla programmet, vilket går från Bokio och Briox här, hämtas de enskilda fakturorna, så att en inbetalning hittar rätt faktura även efter bytet.' },
  { p: '**När på året.** Ett byte vid årsskiftet gör det första bokslutet enklare. Byter du mitt i året följer årets ingående balanser och verifikat med i SIE-filen, och byter du lönesystem samtidigt lägger du in de anställdas ingående lönesaldon.' },
  { h: 'Det här behöver du inte oroa dig för' },
  { p: '**Revisorn** arbetar med SIE4-filen och underlagen, vilket program du än använder. Många byråer ser gärna att en klient byter till ett program där varje ändring loggas, för det gör granskningen enklare.' },
  { p: '**Kunderna** ser bara fakturorna. Ser mallen ut som förut märker de inte att programmet bakom är ett annat.' },
  { p: '**Leverantörerna** märker inget heller. De mejlar fakturorna dit de alltid har gjort, och ni laddar upp dem under Dokument › Inkommande.' },
  { p: '**Tidigare år** behöver du inte läsa in om du inte vill. Kopplingen tar tre år som förval, för analys och rapporter, men det du lämnar kvar ska ändå sparas i sju år, i det gamla programmet eller som en egen kopia.' },
  { h: 'Det här får du efteråt' },
  {
    ul: [
      '**API och MCP** att bygga automationer, agenter och dashboards på. Läs [Bokföring med AI](/blogg/bokforing-med-ai).',
      '**Runway och marginal per kund** direkt ur huvudboken. Läs [Bokföringen som verktyg för tillväxt](/blogg/bokforing-for-tillvaxt).',
      '**Öppen källkod** under AGPL, som du kan läsa, ändra och köra själv.',
      '**En MCP-server** som Claude och Cursor kan använda. Läs [MCP-server för bokföring](/blogg/mcp-server-for-bokforing).',
    ],
  },
  { h: 'Börja här' },
  { p: '[Skapa ett konto](app:/register) och koppla ditt nuvarande program, eller läs in en SIE4-fil. Stämmer saldona och känns det bättre kan du köra parallellt i en månad och sedan säga upp det gamla. Stämmer något inte har du inte förlorat något: importen går att ångra, och det gamla programmet fungerar som vanligt tills du säger upp det.' },
  { p: 'Det dyra med ett byte är sällan bytet, utan åren man väntade med det.' },
]

export default body
