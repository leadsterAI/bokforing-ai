// The text of the article bokforing-for-tillvaxt; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'De flesta bokför för att lagen säger det. Underlagen ska sparas, momsen ska in och bokslutet ska göras. Men samma bokföring är också den mest kompletta och ordnade datan som bolaget har om sig självt, och den används sällan till något mer än just det.' },
  { h: 'Det som bara huvudboken vet' },
  { p: 'Siffrorna om bolaget ligger utspridda. Försäljningen syns i betaltjänsten, kunderna i CRM:et, pengarna i banken och lönerna i lönesystemet. Var för sig berättar de vad som hände. Bara huvudboken berättar vad det kostade, eftersom det är där moms, arbetsgivaravgifter, avskrivningar och periodiseringar hamnar, på samma konton och i samma perioder.' },
  { p: 'Problemet har varit att den är svår att läsa löpande, för en dashboard, ett skript eller en agent.' },
  { h: 'Varför den används så lite' },
  { p: 'Bokföringsprogrammen byggdes för att någon skulle klicka i dem. API:er kom senare, ofta som en tilläggstjänst, och det vanliga sättet att få ut siffror var en export till Excel. Så länge bokföringen mest var till för revisorn och Skatteverket frågade heller ingen efter mer. Det har ändrats nu när AI-assistenter kan använda verktyg, till exempel via MCP, och läsa bokföringen själva.' },
  { h: 'Siffror som finns att hämta' },
  {
    ul: [
      'Saldot på varje konto: banken på 1930, kundfordringarna på 1510, leverantörsskulderna på 2440.',
      'Resultatet för en period, och intäkter, kostnader och resultat månad för månad.',
      'Kundreskontran: obetalda fakturor, hur länge de har varit förfallna och vilka kunder som ligger efter.',
      'Resultatet per kostnadsställe, projekt eller kund, när raderna är märkta med en dimension.',
      'Likviditetsprognosen: vart banksaldot är på väg de kommande 13 veckorna.',
    ],
  },
  { p: 'Allt det finns i appen och i API:t, och samma siffror når en assistent via MCP-servern. För att läsa rapporter räcker en nyckel som inte får ändra något.' },
  { h: 'Sex saker att bygga' },
  { h3: '1. Runway i Slack' },
  { p: 'Ett flöde skriver kassan, burnen och runway i en kanal varje morgon, räknat ur huvudboken med tre anrop och ett kort skript. Hela receptet står i [Runway och burn](/blogg/runway-och-burn).' },
  { h3: '2. Marginalen per kund' },
  { p: 'Märk intäkterna och de direkta kostnaderna, som underkonsulter och fördelad lön, med kunden som dimension. Rapporten Resultat per dimension (`dimension-pnl`) visar sedan vad varje kund lämnar kvar, direkt ur bokföringen. Mer i [Bruttomarginal per kund](/blogg/bruttomarginal-per-kund).' },
  { h3: '3. Påminnelser om förfallna fakturor' },
  { p: 'Ett jobb som körs varje vardag hittar fakturorna som har passerat förfallodagen, skickar nästa påminnelse i trappan och lämnar över till en människa när trappan är slut. Själva utskicket gör ditt eget flöde, eftersom appen inte skickar påminnelser själv i dag. Receptet står i [Förfallna fakturor](/blogg/paminnelser-med-agent).' },
  { h3: '4. Priser som följer marginalen' },
  { p: 'Sjunker marginalen på en produkt eller en kund mer än några procentenheter kan ett flöde föreslå ett nytt pris i CRM:et. Beslutet fattar fortfarande en människa, men på riktiga siffror.' },
  { h3: '5. Koll på momsen' },
  { p: 'Ett flöde hämtar momsen för den pågående perioden varje vecka, jämför med ett rullande snitt och säger till med en länk till raderna när något avviker mer än 15 procent. Då bjuder deklarationen inte på överraskningar.' },
  { h3: '6. Ett månadsbrev till styrelsen' },
  { p: 'Intäkter, kostnader, resultat och kassa för månaden, hämtade ur huvudboken och skickade samma dag varje månad, så att styrelsen alltid läser samma siffror som bokföringen visar.' },
  { h: 'Reglerna och tillväxten i samma bokföring' },
  { p: 'Många tänker att bokföring som måste vara rätt inte ska användas till annat. Men bokföringslagen kräver att verifikationerna går att följa, att det bokförda står fast och att allt kan granskas. Vem som läser siffrorna reglerar den inte. Att en dashboard eller en agent läser ändrar ingenting i bokföringen.' },
  { p: 'Det som är bokfört ligger fast. En rättelse görs så att både det gamla och det nya syns, och loggen talar om vem som ändrade vad och när: en person, en API-nyckel eller en agent.' },
  { h: 'Råd på vägen' },
  {
    ul: [
      'Läs först, skriv sedan. En rapport är ett bättre första projekt än en agent, eftersom du lär dig vad som finns utan att något kan gå fel.',
      'Ge varje integration en egen nyckel med bara de behörigheter den behöver. En dashboard behöver bara läsa rapporter. Ska en nyckel både få föreslå och godkänna måste du bekräfta det särskilt när du skapar den.',
      'Låt det som skriver lägga förslag. Det en agent vill bokföra via MCP hamnar under Att göra › Inkorg › Godkänn, där en person säger ja.',
      'Bygg bara det som någon kommer att använda.',
    ],
  },
  { h: 'Börja här' },
  { p: 'Det enklaste första steget är kassaläget i Slack varje måndag. Det går att bygga på en eftermiddag, alla i kanalen ser det, och det visar snabbt vad mer ni vill ha. När det har rullat ett tag kan påminnelserna eller marginalen per kund komma härnäst.' },
  { note: 'I bokföring.ai räknas rapporterna fram ur huvudboken varje gång du frågar, så ett verifikat syns i siffrorna så fort det är bokfört. Bankraderna läses in från bankens kontoutdrag, eftersom bankkopplingen inte finns här än.' },
]

export default body
