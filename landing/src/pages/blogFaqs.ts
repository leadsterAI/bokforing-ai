// "Vanliga frågor" under each article, as theirs: three to six questions, in
// our own words. Every answer says only what the article itself says
// (articles/<slug>.ts) or what the app does, checked 2026-12-12: the import and
// export dialogs (src/app/(dashboard)/import, the CP437 box), the migration's
// invoice scope (src/extensions/general/arcim-migration/lib/invoice-scope.ts),
// the plans on /priser and the guides on /lathund.
// Read by the article page and, at build time, by vite.config.ts for the
// page's FAQPage structured data, so it never weighs on the main bundle.

export type Faq = [question: string, answer: string]

export const FAQS: Record<string, Faq[]> = {
  'byta-bokforingsprogram': [
    [
      'Hur lång tid tar ett byte?',
      'Att läsa in en SIE-fil tar några minuter per år. Det som tar tid är avstämningen, och en månad med båda programmen parallellt om ni vill vara säkra. Den månaden bokför ni som vanligt och jämför rapporterna när den är slut.',
    ],
    [
      'Försvinner historiken när vi byter?',
      'Nej, om ni tar med den. En SIE4-fil bär hela bokföringen för ett räkenskapsår, och ni läser in så många år ni vill. Underlagen ligger inte i filen, så dem tar ni ut för sig och sparar i sju år.',
    ],
    [
      'Vad händer med obetalda kund- och leverantörsfakturor?',
      'SIE-filen har bara saldot på kundfordringar och leverantörsskulder, inte fakturorna. Från Fortnox, Bokio och Spiris hämtas fakturorna genom en koppling, så att betalningarna kan matchas mot dem. Annars lägger ni in de öppna fakturorna själva.',
    ],
    [
      'Kan vi byta mitt i räkenskapsåret?',
      'Ja. Många väljer ett kvartalsskifte så att en momsperiod inte delas mellan två program, men det är inget krav. SIE-filen tar med årets verifikat fram till dagen ni exporterar, och bokslutet görs i det program ni bokför i när året är slut.',
    ],
  ],
  'sie4-forklarad': [
    [
      'Vad skiljer SIE typ 1, 2, 3 och 4?',
      'Typ 1 har årssaldon per konto och typ 2 lägger till saldon per period. Typ 3 lägger till saldon per objekt, som projekt och kostnadsställen. Typ 4 har allt det och dessutom varje verifikat med sina rader. När bokföringen ska flytta är det typ 4 ni vill ha, som en exporterad 4E-fil.',
    ],
    [
      'Följer kvitton och fakturor med i filen?',
      'Nej. SIE4 är bokföringen som text, utan bilder och PDF:er. Underlagen tar ni ut för sig ur det gamla programmet. Flyttar ni från Fortnox eller Bokio kan kopplingen hämta dem och lägga dem på rätt verifikat.',
    ],
    [
      'Kan jag rätta en SIE4-fil för hand?',
      'Det går, eftersom filen är vanlig text, men det är lätt att göra fel. En editor som sparar om filen i en annan teckenkodning förstör å, ä och ö, och har filen en kontrollsumma stämmer den inte längre. Rätta hellre i programmet och exportera en ny fil.',
    ],
    [
      'Vilken teckenkodning ska filen ha?',
      'Standarden säger PC8, en teckentabell från DOS-tiden. Många program skriver ändå UTF-8, så vår import läser kodningen ur själva tecknen. Vår export är UTF-8, och en ruta i exporten gör den till PC8 för äldre program som visar å, ä och ö fel.',
    ],
  ],
  'flytta-fran-fortnox': [
    [
      'Behöver jag exportera SIE-filer ur Fortnox?',
      'Inte för flytten. Kopplingen hämtar räkenskapsåren direkt från Fortnox, de tre senaste som förval och upp till sex i en körning. En SIE4-fil per år är ändå bra att spara som en extra kopia innan Fortnox-kontot stängs.',
    ],
    [
      'Vad händer med kundfakturorna?',
      'Kopplingen hämtar kundfakturorna från åren du tar med, och alla som fortfarande är obetalda, som riktiga fakturor. Då kan inbetalningen matchas mot rätt faktura när kunden betalar. Av leverantörsfakturorna hämtas de obetalda som förval.',
    ],
    [
      'Följer kvittona och underlagen med?',
      'Ja, om kopplingen får läsa Fortnox arkiv. Då läggs kvitton och fakturor på de verifikat de hör till. Utan den behörigheten tar du ut filerna ur Fortnox och laddar upp dem själv.',
    ],
    [
      'Kan jag byta mitt i året?',
      'Ja. Kopplingen tar med årets verifikat fram till i dag, och du kan bokföra vidare i Fortnox under övergången: nya verifikat hämtas varje natt. Många byter vid ett kvartalsskifte så att momsperioden inte delas, men det behövs inte.',
    ],
  ],
  'flytta-fran-spiris': [
    [
      'Fungerar det likadant från Visma Administration?',
      'För bokföringen, ja: båda skriver SIE4. Skillnaden är kopplingen. Mot Spiris, där Visma eEkonomi numera heter Bokföring & Fakturering, kan kunder, leverantörer och fakturor hämtas direkt. Från skrivbordsprogrammet Visma Administration tar du bara med SIE-filerna.',
    ],
    [
      'Vad händer med lagret och orderna?',
      'Fakturerar du från Vismas ordersystem, gör klart de öppna orderna innan du flyttar. Här finns kundorder men inget lagerregister, så lagret får ligga kvar i Visma eller flytta till ett eget lagersystem. Lagrets värde följer med i bokföringen genom SIE4-filen.',
    ],
    [
      'Måste jag säga upp Spiris med en gång?',
      'Nej. Uppsägningen gäller först från slutet av den period du har betalat, så lägg parallellmånaden inom den. Efter det har administratören kvar en läsversion av bokföringen, där du kan exportera SIE, skriva ut fakturor och rapporter och ladda ner underlag och SIE-filer som en zip.',
    ],
    [
      'Spelar det roll vilket program vår revisor använder?',
      'Nej. Byråns verktyg, till exempel Byråstöd från Visma, är byråns eget. Revisorn arbetar med er SIE4-fil och era underlag, var de än kommer ifrån, och kan också få en egen inloggning med just den behörighet som behövs.',
    ],
  ],
  'fran-bokio': [
    [
      'Är Bokio ett dåligt val?',
      'Nej. För ett litet bolag med en person i bokföringen fungerar det bra, och det är lätt att komma igång. Skälen att byta brukar komma senare, när fler ska in i bokföringen eller när en AI-agent ska sköta det löpande arbetet.',
    ],
    [
      'När är det dags att byta?',
      'När fler ska in och titta, när en byrå ska ta bokslutet, eller när ni vill bygga på bokföringen med API och MCP. Hos oss kostar användare inget extra, och API och MCP ingår i alla abonnemang.',
    ],
    [
      'Vilken Bokio-plan behöver jag för flytten?',
      'Plus, Premium eller Business, eftersom kopplingen bygger på Bokios egna integrationer och Basic saknar dem. Kopplingen hämtar kunder, leverantörer, fakturor och underlag, och verifikaten kommer med SIE4-filerna.',
    ],
    [
      'Får vi samma automatiska kontering som i Bokio?',
      'Ni får en egen. AI-konteringen föreslår konto på varje rad, med källan och hur säker den är, och ni godkänner. Den ingår i Auto, 199 kr i månaden med årsbetalning. Open är gratis men utan AI-kontering.',
    ],
  ],
  'redovisningsbyra-med-ai': [
    [
      'Försvinner redovisningsbyråerna när AI tar över bokföringen?',
      'Nej, men arbetet ändras. Den löpande bokföringen blir billigare per klient, och värdet flyttas till råd, lösningar åt klienten och granskning. Byråer som tar betalt för det växer, medan den som lever på timmar för manuell inmatning får det svårare.',
    ],
    [
      'Vad betyder white label för klienten?',
      'Att klienten loggar in på en adress som tillhör byrån och möts av byråns logga och namn. Vi sköter plattformen under ytan. Klienten ser byrån, och byrån ser alla sina klienter på en sida.',
    ],
    [
      'Måste vi kunna programmera för att bygga lösningar?',
      'Inte för att börja. Med n8n eller Make bygger en konsult de flesta flöden utan kod. För egna agenter eller mer avancerad logik behövs en utvecklare, och många mindre byråer väljer att samarbeta med en.',
    ],
    [
      'Vad kostar det för en byrå?',
      '199 kr i månaden per löpande klient i planen Start, med egen domän och white label och inget minsta antal klienter. Årskunder, där byrån bara gör bokslutet, kostar ingenting. Byråns eget arvode läggs ovanpå.',
    ],
  ],
  'white-label-for-byraer': [
    [
      'Vem äger relationen till klienten?',
      'Byrån. Avtalet, priset och fakturan kommer från byrån, och det är byrån klienten ringer när något krånglar. Klienten loggar in på byråns domän och ser byråns logga och namn.',
    ],
    [
      'Vem ansvarar för personuppgifterna?',
      'Klienten är personuppgiftsansvarig för sin bokföring. Byrån är personuppgiftsbiträde på klientens uppdrag, och vi är byråns underbiträde. Varje led behöver ett biträdesavtal, och vårt avtal med byrån finns under DPA.',
    ],
    [
      'Vad händer när en klient lämnar byrån?',
      'Klientens bokföring kan tas ut som SIE4, med hela arkivet av underlag, när som helst. Sedan läses den in i nästa system som vid vilken flytt som helst. Inget är inlåst, varken hos byrån eller hos oss.',
    ],
    [
      'Vad kostar det för byrån?',
      'Avgiften tas per klientbolag, inte per användare: 199 kr i månaden per löpande klient i planen Start, och årskunder kostar ingenting. Byrån sätter sitt eget pris mot klienten, och mellanskillnaden stannar hos byrån.',
    ],
  ],
  'bokforing-for-tillvaxt': [
    [
      'Varför räkna på bokföringen och inte på betaltjänsten eller CRM:et?',
      'Betaltjänsten vet vad ni har tagit betalt och CRM:et vem ni sålde till. Bara huvudboken vet vad det kostade, eftersom moms, arbetsgivaravgifter, avskrivningar och periodiseringar hamnar där, på samma konton och i samma perioder.',
    ],
    [
      'Behöver vi ett datalager?',
      'Inte för att börja. Rapporterna går att läsa direkt via API:t och MCP-servern, så en dashboard eller ett skript hämtar siffrorna där. Ett datalager blir intressant först när ni vill väga ihop många källor över lång tid.',
    ],
    [
      'Är det riskfritt att låta automationer läsa bokföringen?',
      'Ja, med en egen nyckel per integration och bara de behörigheter den behöver. En dashboard får en nyckel som bara läser rapporter. Det en agent vill bokföra hamnar under Att godkänna, och loggen visar vem som ändrade vad.',
    ],
    [
      'Hur färska är siffrorna?',
      'Rapporterna räknas fram ur huvudboken varje gång någon frågar, så ett verifikat syns så fort det är bokfört. Bankraderna läses in från bankens kontoutdrag, eftersom bankkopplingen inte finns här än.',
    ],
  ],
  'runway-och-burn': [
    [
      'Vad är runway?',
      'Hur många månader pengarna räcker om allt fortsätter som nu. Ni delar likvida medel, alltså kassan och bankkontona, med burn per månad: vad bolaget i snitt har förlorat i månaden de senaste tre månaderna.',
    ],
    [
      'Varför räkna på bokföringen och inte på bankkontot?',
      'Banken visar när pengarna gick ut, inte vilken period de gäller. En licens som betalas för ett helt år i januari är en kostnad för hela året. I huvudboken ligger varje kostnad på rätt konto och i rätt period, så burn räknad där blir rätt.',
    ],
    [
      'Måste jag kunna programmera?',
      'Inte mycket. Ett flöde i n8n eller Make kan hämta de tre måtten ur API:t varje måndag och skriva runway i Slack utan kod. Vill ni spara historik och få varningar räcker ett kort skript som körs på schema.',
    ],
    [
      'Hur ofta uppdateras siffran?',
      'Måtten räknas fram vid varje anrop, så ett verifikat syns så fort det är bokfört. Bankraderna är så färska som det senaste kontoutdraget ni har läst in, eftersom bankkopplingen inte finns här än. Runway blir aldrig färskare än bokföringen, så håll de obokade raderna få.',
    ],
  ],
  'paminnelser-med-agent': [
    [
      'Vad är en påminnelseagent?',
      'Ett flöde eller en assistent som varje vardag hittar fakturorna som har passerat förfallodagen och tar nästa steg i er påminnelsetrappa, utan att någon behöver komma ihåg det. På engelska kallas det ofta dunning.',
    ],
    [
      'Skickar bokföring.ai påminnelserna?',
      'Inte i dag. Appen ger er uppgifterna: vilka fakturor som är förfallna, vad som återstår och kundens e-postadress. Själva utskicket gör ert flöde, från den mejltjänst ni redan har, och flödet håller själv reda på vad som har gått ut.',
    ],
    [
      'Får påminnelser skickas automatiskt?',
      'Ja. Reglerna gäller vad påminnelsen kräver och vilka avgifter ni tar ut, inte vem som skickar den. En påminnelseavgift kräver att ni kom överens om den senast när skulden uppstod, och om inkasso bestämmer en person.',
    ],
    [
      'Ska vi ta ut dröjsmålsränta?',
      'Det väljer ni. Utan annat avtal är räntan Riksbankens referensränta plus åtta procentenheter, från förfallodagen. Under Fakturor, Dröjsmålsränta räknar appen räntan på fakturor som betalats sent och gör ett utkast till räntefaktura per kund.',
    ],
    [
      'Vad händer när en kund svarar?',
      'Agenten ska aldrig svara själv. Den skickar bara påminnelser enligt trappan, och allt som kommer tillbaka går till en människa. Kunder med egna betalrutiner lägger ni på en lista över undantag.',
    ],
  ],
  'bruttomarginal-per-kund': [
    [
      'Vad är bruttomarginal per kund?',
      'Intäkten från en kund minus de kostnader som bara finns för att den kunden finns, i procent av intäkten. För ett konsultbolag är det främst konsulternas tid, för ett SaaS-bolag drift och support, och för en e-handel varorna och frakten.',
    ],
    [
      'Varför räcker det inte med betaltjänsten eller CRM:et?',
      'Betaltjänsten har intäkterna men inte kostnaderna, och CRM:et har kunden men inte siffrorna. Bara huvudboken har både intäkter och kostnader märkta med samma kund, så det är där marginalen räknas.',
    ],
    [
      'Måste varje verifikat märkas med kunden?',
      'Varje rad som hör till en viss kund, ja, med en dimension som heter Kund och har nummer 8, SIE:s nummer för kund. Mycket går av sig självt: fakturan märker sina rader, en leverantör kan ha kunden förvald, och märkningen föreslås igen när samma motpart dyker upp.',
    ],
    [
      'Vad gör vi med kostnader som inte går att fördela?',
      'Låt dem vara. Marknadsföring, lokaler, administration och ledningens löner hör till bolaget som helhet, inte till en kund. Tar ni med dem ser alla kunder sämre ut än de är, och det blir svårare att se vilka som lönar sig.',
    ],
  ],
  'bokforing-med-ai': [
    [
      'Vad betyder bokföring med AI i praktiken?',
      'Att en AI-assistent gör rutinarbetet i en riktig huvudbok: den föreslår konto och moms för bankraderna, parar ihop kvitton och tar fram momsen. Du läser förslagen och säger ja eller nej. Jobbet flyttar till assistenten, men besluten stannar hos dig.',
    ],
    [
      'Förlorar jag kontrollen när en AI bokför?',
      'Nej. Allt en assistent vill bokföra blir ett förslag under Att godkänna, och systemet stoppar verifikat som inte balanserar och ändringar i låsta perioder. Loggen visar vem som gjorde vad, och assistentens ändringar står där bredvid människornas.',
    ],
    [
      'Vad krävs för att börja?',
      'Ett konto och en SIE4-fil från det program ni har i dag, eller en koppling till Fortnox, Bokio eller Spiris. Open kostar ingenting, och i Auto ingår AI-kontering. Er egen assistent kopplar ni in via MCP i alla abonnemang.',
    ],
    [
      'Vem ansvarar för bokföringen när en AI gör jobbet?',
      'Företaget, precis som när en byrå gör det. Därför ligger besluten hos en människa: att något bokförs, bedömningarna, inlämningen, betalningarna och när en månad låses.',
    ],
  ],
  'mcp-server-for-bokforing': [
    [
      'Vad är MCP?',
      'Model Context Protocol, en öppen standard för hur en AI-assistent kopplar in sig i ett annat system. Systemet talar om vilka verktyg det har, och assistenten väljer bland dem när du frågar. Ungefär ett API byggt för agenter.',
    ],
    [
      'Varför inte bara använda REST-API:t?',
      'REST passar kod du skriver själv. För en assistent är MCP enklare, eftersom verktygen beskriver sig själva: den ser vilka uppgifter varje verktyg behöver och vad det svarar, utan att någon skriver kod runt API:t. Båda går mot samma huvudbok och samma regler.',
    ],
    [
      'Kan assistenten bokföra utan mig?',
      'Inte om du inte vill. Allt som ska bokföras blir ett förslag under Att godkänna. Rätten att godkänna är avslagen från början, och först om du slår på den kan assistenten godkänna sina egna förslag i chatten.',
    ],
    [
      'Vilka assistenter fungerar?',
      'Claude kopplar du in med en länk. ChatGPT, Gemini, Grok, Le Chat och Perplexity tar adressen som en egen koppling, och Microsoft 365 Copilot går via Copilot Studio. Kodagenter som Claude Code och Cursor, och flöden i n8n, når samma verktyg.',
    ],
  ],
  'claude-och-chatgpt-i-bokforingen': [
    [
      'Måste jag kunna programmera för att koppla in Claude?',
      'Nej. I Claude räcker en länk, och i ChatGPT lägger du in adressen som en egen app och loggar in. Sedan skriver du på vanlig svenska, till exempel ”Vilka kundfakturor är förfallna?”, och assistenten väljer själv verktygen.',
    ],
    [
      'Kan AI:n bokföra något utan mitt godkännande?',
      'Nej, om du inte själv ger den rätten. Det den vill ändra blir ett förslag under Att godkänna i appen. Frågor som bara läser, som rapporter och listor, svarar den på direkt.',
    ],
    [
      'Vad händer om assistenten gör fel?',
      'Systemet kontrollerar varje förslag innan något sparas. Ett verifikat som inte balanserar, en ändring i en låst period eller ett konto som inte finns i kontoplanen stoppas, och du ser varje förslag innan det blir ett verifikat.',
    ],
    [
      'Fungerar det med andra assistenter?',
      'Ja. Frågorna fungerar likadant i varje assistent som kan kopplas in med MCP, som Gemini, Grok och Le Chat. Verktygen, behörigheterna och godkännandena är desamma.',
    ],
  ],
  'bokforing-med-n8n-och-make': [
    [
      'n8n eller Make, vilket ska jag välja?',
      'Mot bokföringen gör de samma sak: anropar REST-API:t och tar emot webhooks. n8n går att köra på en egen server och har en nod för MCP. Make har färre tekniska val. Välj det som resten av era flöden redan bygger på.',
    ],
    [
      'Hur bokförs Stripe rätt?',
      'Saldot hos Stripe är ett eget konto, oftast 1686. Försäljningen bokförs den dag den sker, med kvittot eller fakturan som underlag. Avgifterna bokförs en gång i månaden från Stripes faktura, i den månad den gäller, och utbetalningen är en överföring till 1930. Kortavgiften är momsfri, och Stripes övriga tjänster köps med omvänd skattskyldighet.',
    ],
    [
      'Behöver jag kunna programmera?',
      'Nej. Flödena byggs med noder i n8n och moduler i Make. Det hjälper att veta vad ett anrop, ett huvud och en webhook är, men kod behöver du inte skriva. Vill du ha mer logik räcker ofta ett uttryck i ett fält.',
    ],
    [
      'Vad händer om flödet går fel mitt i?',
      'Varje skrivning kontrolleras innan den sparas, så ett verifikat som inte balanserar eller hamnar i en låst period stoppas med en felkod. Skicka en Idempotency-Key med varje skrivning, så kan flödet köras om utan att något görs två gånger.',
    ],
  ],
  'bokforingen-som-api': [
    [
      'Är det här ett API ovanpå ett vanligt bokföringsprogram?',
      'Nej. Huvudboken är byggd för att program och agenter ska arbeta i den, och appen är ett av dem. Appen, REST-API:t och MCP-servern skriver genom samma kontroller, så det du kan göra på skärmen kan du göra med ett anrop.',
    ],
    [
      'Varför bara Sverige?',
      'Svensk bokföring har sina egna regler: bokföringslagen, BAS-kontoplanen, Skatteverkets deklarationer och BankID. De går inte att föra över rakt av till andra länder, och vi gör hellre ett land ordentligt.',
    ],
    [
      'Vilken licens har koden?',
      'AGPL-3.0. Du får läsa, köra och ändra koden. Bygger du en tjänst på en ändrad version ska ändringarna vara öppna för dem som använder tjänsten.',
    ],
    [
      'Finns det ett SDK?',
      'Inte ett officiellt. API:t är vanlig HTTP med en OpenAPI 3.1-specifikation, och llms.txt låter en kodagent skriva en typad klient åt dig. För agenter finns MCP-servern.',
    ],
  ],
  kvittojakten: [
    [
      'Ser AI:n mina lösenord?',
      'Nej. Den skriver aldrig ett lösenord eller en kod. Möter den en inloggning hos en leverantör ber den dig logga in i webbläsaren och väntar tills du är klar.',
    ],
    [
      'Kan den koppla ett kvitto utan att fråga?',
      'Nej. Varje koppling, ett dokument till ett verifikat eller en bankrad, läggs fram som ett förslag. I Claude godkänner eller nekar du varje förslag med ett klick, och i andra AI-verktyg väntar den på ett tydligt ja.',
    ],
    [
      'Laddas mina bilder upp?',
      'Bara de som svarar mot en rad i arbetslistan. AI:n läser texten i bilderna på din egen Mac och jämför handlare, summa och datum. En bild som inte svarar mot något laddas aldrig upp.',
    ],
    [
      'Fungerar det utanför Claudes skrivbordsapp?',
      'Mejlen söks där din AI har mejlen kopplad, också i ChatGPT och Grok. Portalerna kräver en webbläsare som AI:n kan styra, som den i Claudes skrivbordsapp eller Claude i Chrome. Bilderna kräver ett skal på din egen Mac.',
    ],
    [
      'Vilka brevlådor söker den i?',
      'Varje brevlåda som är kopplad till din AI, Gmail eller Outlook. Den kopplingen ser bara din AI, så Kvittojakten börjar med att kontrollera att den når en brevlåda, och säger var du kopplar in den om den inte gör det.',
    ],
    [
      'Vad hittar den inte?',
      'Kvitton i brevlådor den inte når, portaler som stoppar den med en robotkontroll och papperskvitton som ingen har fotograferat. Lön, skatt och bankavgifter letar den inte efter alls. Det den inte hittar får en rad om vad du kan göra själv.',
    ],
  ],
  'personlig-agent-som-bokforare': [
    [
      'Vilken agent ska jag välja?',
      'Den du redan använder till allt annat. Bokföringen är densamma oavsett agent, och reglerna och det agenten ska minnas ligger i bokföring.ai, inte i chatten. Du kan byta senare utan att börja om.',
    ],
    [
      'Kan agenten bokföra något själv?',
      'Inte om du låter Godkänn vara urbockad när du kopplar in bokföring.ai. Då blir allt den gör förslag, och inget bokförs förrän du har godkänt det.',
    ],
    [
      'Fungerar det med Claude, Gemini eller Grok?',
      'Ja. Alla agenter som kan lägga till en MCP-server kan bli din bokförare på samma sätt. Under Koppla en agent i bokföring.ai väljer du din agent och får stegen för den. För Claude finns en hel artikel: En ekonomiavdelning i Claude.',
    ],
    [
      'Måste det vara bokföring.ai?',
      'Nej. Vilket ekonomisystem som helst med en MCP-server går att koppla in på samma sätt. Vad agenten kan göra beror sedan på vilka verktyg systemet har.',
    ],
    [
      'Vad kostar det?',
      'dots ingår i ChatGPT:s betalda planer, och vad Muse kostar ser du hos Meta. bokföring.ai är gratis att börja med, och Auto är gratis i 30 dagar.',
    ],
    [
      'Har agenten alltid rätt?',
      'Nej. Därför läser du förslagen innan du godkänner dem. Be den fråga när den är osäker i stället för att gissa.',
    ],
  ],
  'ekonomiavdelning-i-claude': [
    [
      'Kan Claude bokföra eller betala något själv?',
      'Inte om du låter Godkänn vara urbockad när du kopplar in den. Då blir varje bokföring ett förslag som väntar på dig. Betalningar signerar du alltid själv, i banken.',
    ],
    [
      'Kan den lämna in momsen?',
      'Inte utan dig. Controllern förbereder deklarationen så att du kan granska den, och du lämnar in den själv på Skatteverkets webbplats.',
    ],
    [
      'Har den alltid rätt?',
      'Nej, och därför läser du innan du godkänner. Prompterna säger åt den att skriva upp det den är osäker på i stället för att gissa. Säger du ”kom ihåg det till nästa gång” sparas rättelsen i bokföring.ai, och alla roller följer den.',
    ],
    [
      'Varför väntade en schemalagd körning på mig?',
      'På schema finns ingen som svarar, så ett steg som ska fråga dig först, som att vidarebefordra ett kvitto, får vänta eller hoppas över. Du kan tillåta vidarebefordran för uppgiften, eller låta den fråga och svara på morgonen.',
    ],
    [
      'Varför körs controllern varje vecka och inte varje månad?',
      'Deadlines kommer inte på samma dag varje månad. Controllern körs varje måndag och tittar själv på bolagets nästa deadlines: ska momsen in inom 14 dagar, eller är det en vecka kvar till lönedagen, förbereder den det.',
    ],
  ],
  'bokforing-i-er-saas': [
    [
      'Varför ska en SaaS-tjänst ha bokföring inbyggd?',
      'För att den håller kvar kunderna: den som har sina verifikat i ett system byter sällan bort det. Har er tjänst svenska småföretag eller frilansare som kunder kan bokföringen bli en del av det de betalar för.',
    ],
    [
      'Kan vi lägga upp en ny kunds bokföring via API:t?',
      'Ja. POST /api/v1/companies lägger upp bolaget med BAS-kontoplanen för bolagsformen, det första räkenskapsåret och skattedatumen i ett anrop. Med en Idempotency-Key ger ett nytt försök tillbaka samma bolag, aldrig ett till. Bankkopplingen och kopplingen till Skatteverket finns inte här än.',
    ],
    [
      'Hur hålls kundernas data isär?',
      'Varje bolag är en egen huvudbok med sina konton, perioder och sin logg. En nyckel agerar som användaren som skapade den och når bara de bolag där användaren är medlem, med de behörigheter nyckeln har.',
    ],
    [
      'Vad kostar det?',
      'Det finns ingen färdig prislista för plattformar. Villkoren sätts efter era volymer och hur ni använder tjänsten, så boka ett samtal. Ett enskilt bolag kostar det som står på prissidan.',
    ],
  ],
  'bygga-pa-en-oppen-huvudbok': [
    [
      'Varför AGPL och inte MIT?',
      'AGPL gör att den som kör en ändrad version av systemet som tjänst måste dela sina ändringar med användarna, under samma licens. Så förblir förbättringar av huvudboken öppna. Med MIT skulle vem som helst kunna stänga in en ändrad version.',
    ],
    [
      'Vilken databas behövs?',
      'Postgres hos Supabase. Schemat, reglerna för vem som får läsa vad, triggers och funktioner följer med som migreringar i ordning, och några av dem behöver tilläggen pgvector, btree_gist och pg_cron. Det finns ingen väg med SQLite.',
    ],
    [
      'Kan en agent bokföra utan mig?',
      'Bara om du själv tillåter det. Allt en agent skriver via MCP och som rör bokföringen blir ett förslag, som bokförs först när det har godkänts. En nyckel som både kan lägga förslag och godkänna dem stoppas tills någon uttryckligen godkänner kombinationen, och då sparas vem och när. Över REST bokför en nyckel med skrivbehörighet direkt, så en sådan ger du bara till kod du själv ansvarar för.',
    ],
    [
      'Finns det SDK:er?',
      'Nej, inga officiella. API:t är vanlig REST med en OpenAPI 3.1-spec, så du kan generera en klient i det språk du vill, eller låta en kodagent skriva den utifrån llms.txt.',
    ],
  ],
  'installera-som-app': [
    [
      'Finns bokföring.ai som app för Mac och Windows?',
      'Ja. Webbappen går att installera: i Chrome och Edge med installationsikonen i adressfältet, och i Safari på Mac med Arkiv och Lägg till i Dock. Appen får egen ikon och eget fönster, som ett vanligt program.',
    ],
    [
      'Måste jag ladda ner något?',
      'Nej. Webbläsaren du redan har gör appen åt dig, så det finns ingen installationsfil och ingen fil som kan vara förfalskad. Erbjuder någon dig en nedladdning av bokföring.ai kommer den inte från oss.',
    ],
    [
      'Fungerar appen utan internet?',
      'Nej. Varje verifikat får sitt nummer i serien när det bokförs, och det kräver kontakt med huvudboken. En kö som bokförde i efterhand skulle kunna ge luckor eller dubbletter i serien.',
    ],
    [
      'Kostar appen något extra?',
      'Nej. Det är samma konto, samma abonnemang och samma bokföring som på webben, bara i ett eget fönster. Du kan installera den på flera datorer.',
    ],
  ],
  'ai-bokforing-2026': [
    [
      'Vad är AI-bokföring, kort?',
      'Bokföring där en AI gör arbetet, som kontering, avstämning och moms, medan ett system med fasta regler kontrollerar varje steg och loggar allt. En människa godkänner förslagen.',
    ],
    [
      'Är det samma sak som att programmet föreslår konton?',
      'Det är den första nivån. På nästa nivå tar AI:n hela arbetsflöden, som avstämningen eller momsen, och du godkänner vid tydliga kontrollpunkter i stället för rad för rad.',
    ],
    [
      'Vad kostar det?',
      'Open är gratis, men där bokför du själv utan AI-kontering. Auto lägger till AI-kontering och fler kopplingar för 199 kr i månaden med årsbetalning. Banken och Skatteverket går inte att koppla här än. Er egen assistent via MCP fungerar i båda.',
    ],
  ],
}
