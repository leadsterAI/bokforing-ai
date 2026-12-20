// The text of the article redovisningsbyra-med-ai; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Det mesta i den löpande bokföringen följer mönster. Bankrader ska få ett konto, kvitton ska kopplas till sina köp och momsen ska stämmas av. Just det arbetet gör AI nu snabbt och till en låg kostnad. För en byrå som lever på sålda timmar är det ett hot. För en byrå som tar betalt för annat är det en chans.' },
  { h: 'Det manuella blir billigt' },
  { p: 'En agent kan redan föreslå konto och moms för varje bankrad, leta fram kvittot som saknas och ta fram underlaget till momsdeklarationen. Konsulten granskar förslagen i stället för att mata in dem. Ett arbete som tog en förmiddag tar en kvart.' },
  { p: 'Det märker klienterna. Den som använder Claude eller ChatGPT till offerter och mejl frågar sig varför bokföringen fortfarande sköts för hand och kostar som förut. Kan byrån inte förklara det kommer klienten att leta vidare.' },
  { p: 'Därför faller priset på ren löpande bokföring, och det faller mer för varje moment som kan skötas automatiskt.' },
  { h: 'Vad byrån säljer när bokföringen går av sig själv' },
  { p: 'Lön, bokföring, bokslut och deklarationer finns kvar. Det som tillkommer ligger ovanpå.' },
  {
    ul: [
      'Ett eget varumärke. Inloggningen sker på en adress som tillhör byrån, med byråns logga. Agenterna och konsulterna sköter det löpande i bakgrunden. Artikeln om white label beskriver hur det går till.',
      'Lösningar åt klienten. Nästan alla klienter har något eget: ett kassasystem som ingen har kopplat ihop med bokföringen, ett månadsbrev till styrelsen, en kontroll som görs för hand. Byrån bygger lösningen mot API:t eller MCP-servern, tar betalt för bygget och tar en månadsavgift för att sköta den. För Shopify och WooCommerce finns färdiga kopplingar. Stripe och Zettle finns inte här än.',
      'Rådgivning på aktuella siffror. När bokföringen ligger i fas behöver konsulten inte resonera utifrån siffror som är några veckor gamla. Marginalen syns kund för kund när raderna är märkta med kunden, likviditetsprognosen visar 13 veckor framåt, och ett större inköp kan läggas in i prognosen för att se vad det gör med kassan.',
    ],
  },
  { p: 'Där finns byråns pengar framöver. Den löpande bokföringen blir en mindre del av omsättningen, och kunskapen och det som byggs blir en större.' },
  { h: 'Vad omställningen kräver' },
  {
    ul: [
      'Byråns namn i systemet. Byrån ska inte behöva ta fram ett eget program. Det räcker att klienterna möts av byråns domän, logga och namn.',
      'Förmåga att bygga. En väg är att en konsult lär sig n8n eller Make och tar fram flöden som kan säljas till fler klienter. Den andra är att samarbeta med en utvecklare, medan byrån behåller kontakten med klienten. Små byråer brukar välja samarbetet.',
      'Nya prismodeller. Det är den största förändringen, och den får ett eget avsnitt.',
    ],
  },
  { h: 'Pris efter värde, inte efter timmar' },
  { p: 'Den som tar betalt per timme tjänar mindre ju effektivare arbetet blir. Tre modeller som inte har den nackdelen:' },
  {
    table: [
      ['Modell', 'Fungerar när'],
      ['Ett fast månadspris per klient', 'Nästan all löpande bokföring sköts automatiskt. Vad plattformen kostar per klient vet byrån i förväg, och byråns eget arvode läggs på det.'],
      ['En procentsats av klientens omsättning, gärna med ett tak', 'Byrån sköter mycket av klientens ekonomi och påverkar resultatet.'],
      ['Ett pris för varje lösning som byggs, och en avgift varje månad för att hålla den igång', 'Lösningen görs åt en enda klient.'],
    ],
  },
  { p: 'Ofta blir det en blandning: ett fast pris för bokföringen och ett projektpris för det som byggs.' },
  { h: 'Bolagen som behöver er' },
  { p: 'Ett typiskt exempel är ett aktiebolag med allt från en handfull till några tiotal anställda. Försäljningen går genom en webbutik eller en betaltjänst, teamet pratar i Slack eller Teams, och ägarna tar för givet att systemen hänger ihop. De vill följa siffrorna under månaden, inte få en rapport flera veckor efter att den tagit slut. Råd och färdiga lösningar är de beredda att betala för. Handpåläggning som en maskin kunde ha gjort vill de inte betala för. Sådana bolag har i dag svårt att hitta en byrå som arbetar på deras sätt.' },
  { h: 'Ansvaret ligger kvar där det låg' },
  { p: 'AI ändrar inte vem som bär ansvaret. Lagen är densamma: varje affärshändelse ska ha en verifikation som går att spåra, och moms och arbetsgivardeklarationer ska vara korrekta. Skillnaden ligger i hur granskningen går till. Agenten förbereder varje post, och konsulten letar efter avvikelser och mönster i stället för att läsa allt.' },
  { p: 'Därför ska agentens arbete stanna som förslag tills en konsult har godkänt det, och i efterhand ska det gå att se vem som gjorde vilken ändring. I bokföring.ai blir allt som en agent vill bokföra via MCP-servern ett förslag under Att göra › Inkorg › Godkänn, om ingen har gett den rätt att godkänna själv. Behandlingshistoriken visar vilken person eller agent som gjorde varje ändring, och en agent står där med namnet på den person den arbetade åt.' },
  { h: 'Tre vägar som fungerar' },
  {
    ul: [
      'Specialisten. Byrån har valt ett område, som restauranger eller konsultbolag, och kan områdets system och fällor utan och innan. Färre klienter, men ett högre arvode per klient.',
      'Teknikbyrån. Det som byrån bygger är huvudsaken, och bokföringen kommer med på köpet. Byrån har ofta egna utvecklare.',
      'Volymbyrån. Byrån tar hand om väldigt många små bolag på samma sätt, med nästan inget manuellt arbete per bolag. Liten marginal på varje klient, men stor sammanlagt.',
    ],
  },
  { p: 'Tuffast får byrån som erbjuder lite av varje till alla och gör allt för hand.' },
  { h: 'Första stegen' },
  {
    ol: [
      'Flytta över ett par klienter och låt dem gå en hel månad i det nya arbetssättet. Se var agenterna sparar tid och var konsulterna behövs.',
      'Välj en klient och lös en sak åt den som återkommer varje vecka, till exempel ett kort brev om likviditeten varje måndag. Mät tiden, så har ni underlag för priset när nästa klient vill ha samma sak.',
      'Välj väg. Valet avgör vilka bolag ni söker upp, vad ni tar betalt för och vilka kompetenser ni rekryterar.',
    ],
  },
  { note: 'I bokföring.ai har byrån en egen översikt över alla klienter, med obokade rader, inkorgen och nästa deadline för varje bolag, och nyckeltalen för hela portföljen på en sida. Klienterna möter byråns domän, logga och namn när de loggar in.' },
]

export default body
