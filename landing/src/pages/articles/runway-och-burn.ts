// The text of the article runway-och-burn; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Runway är hur många månader pengarna räcker om allt fortsätter som nu, och för ett bolag som går med förlust är det siffran att hålla ögonen på. Den ska inte räknas fram i ett kalkylark en gång i kvartalet. En siffra som ändras varje dag ska synas varje dag, och här är hur.' },
  { h: 'Formeln' },
  {
    code: `runway (månader) = likvida medel / burn per månad
burn per månad   = (kostnader - intäkter) under de senaste tre månaderna / 3`,
  },
  { p: '**Likvida medel** är kassan och bankkontona, i BAS-kontoplanen 19xx-kontona. **Burn** är det den löpande verksamheten kostar mer än den drar in, räknat på ett fönster på tre månader så att enstaka stora fakturor jämnas ut. Svaret är ett antal månader.' },
  { p: 'Brutto-burn är bara kostnaderna och svarar på hur länge pengarna räcker om intäkterna försvinner. Netto-burn, kostnaderna minus intäkterna, är den vanliga. Är intäkterna osäkra kan du visa båda.' },
  { h: 'Det här behöver du ur huvudboken' },
  { p: 'Tre anrop räcker, och en nyckel med `reports:read`, för allt här läser bara.' },
  {
    code: `GET /api/v1/companies/{companyId}/measures/liquid_funds
GET /api/v1/companies/{companyId}/measures/operating_expenses?from_date=…&to_date=…
GET /api/v1/companies/{companyId}/measures/net_revenue?from_date=…&to_date=…`,
  },
  { p: '`liquid_funds` ger likvida medel, samma tal som Kassa under Nyckeltal, i dag om inget datum anges. `operating_expenses` ger rörelsekostnaderna, klass 4 till 7, och `net_revenue` nettoomsättningen, 3000 till 3799, för intervallet. Intervallet får inte gå över ett årsskifte i bokföringen, så i början av ett räkenskapsår blir fönstret kortare än tre månader.' },
  { p: 'I appen visar Nyckeltal redan kassan och hur många dagars utgifter den räcker till, och likviditetsprognosen visar de kommande 13 veckorna utifrån det som redan är bestämt. Runway i månader räknar appen inte, så den tar du fram själv ur måtten.' },
  { h: 'Tre sätt att bygga det' },
  { h3: 'Ett meddelande i Slack varje morgon' },
  { p: 'Låt ett flöde i n8n eller Make starta varje vardag klockan 08.00. Det hämtar de tre måtten för de senaste tre månaderna, räknar kassa, burn och runway och skriver en rad i kanalen för ekonomi. Det tar en eftermiddag, och i n8n kostar det inget.' },
  { h3: 'Ett skript med historik och varningar' },
  { p: 'Ett kort Python-skript räknar samma sak. Låt det spara varje dags siffra, jämföra med för en vecka, en månad och tre månader sedan och varna när burnen ändras mer än 15 procent eller runway går under sex månader.' },
  {
    code: `import os
from datetime import date, timedelta
import requests

BAS = "https://app.bokföring.ai/api/v1/companies/" + os.environ["BOLAG_ID"]
HUVUD = {"Authorization": "Bearer " + os.environ["NYCKEL"]}

def matt(namn, **parametrar):
    svar = requests.get(f"{BAS}/measures/{namn}", headers=HUVUD, params=parametrar)
    svar.raise_for_status()
    return svar.json()["data"]

idag = date.today()
kassa = matt("liquid_funds")["value"]

# Tre månader bakåt, men inte förbi räkenskapsårets första dag
start = idag - timedelta(days=90)
arets_start = date.fromisoformat(matt("operating_expenses")["period"]["start"])
if start < arets_start:
    start = arets_start
intervall = {"from_date": str(start), "to_date": str(idag)}

kostnader = matt("operating_expenses", **intervall)["value"]
intakter = matt("net_revenue", **intervall)["value"]
antal_dagar = (idag - start).days or 1
burn = (kostnader - intakter) / antal_dagar * 30

if burn > 0:
    print(f"Kassa {kassa:,.0f} kr, burn {burn:,.0f} kr i månaden, runway {kassa / burn:.1f} månader")
else:
    print(f"Kassa {kassa:,.0f} kr, och intäkterna täcker kostnaderna")`,
  },
  { p: 'Svaren har också `caveats` och `data_status`, som säger till när något gör siffran osäker, till exempel bankrader som inte är bokförda än. Skicka med den texten när du visar siffran. Hela svarsformen står i [API-dokumentationen](/docs/api).' },
  { h3: 'En del av ledningens siffror' },
  { p: 'I ett större bolag står runway bredvid försäljning, bruttomarginal och kundanskaffning i Metabase, Lightdash eller ett eget verktyg, och bokföringen är en av flera källor. Det svåra där är att alla ska äga samma siffra och använda den på veckans möte.' },
  { h: 'Vanliga misstag' },
  { p: '**Burn räknad på bankens utbetalningar.** En licens som betalas för ett helt år i januari är en kostnad för hela året. Bokföringen periodiserar den, bankkontot visar den en gång, så räkna på resultaträkningen.' },
  { p: '**Engångsposter som drar iväg.** En nyemission, ett stort engångsköp eller en återbetalning. Visa gärna en runway med och en utan dem.' },
  { p: '**Ett nytt bankkonto som inte kommer med.** Har du valt egna konton för kassan under Anpassa följer ett nytt konto inte med av sig självt. Se över valet när bolaget öppnar ett.' },
  { p: '**För många varningar.** En gräns på 15 procent är rimlig. En på fem procent slår till hela tiden, och då slutar folk läsa.' },
  { h: 'Varför läsa direkt ur huvudboken?' },
  { p: 'En körning på natten visar gårdagens läge på morgonmötet, medan det som har bokförts sedan dess redan finns i huvudboken. Tre anrop är enklare än en kedja med datalager, omvandlingar och tester, och en siffra som kommer direkt från källan litar folk mer på. Runway ser bakåt och antar att det fortsätter så, så titta också på prognosen, som ser framåt. Har du tio rapportbehov och vill analysera historik är ett datalager rimligt, men inte innan.' },
  { h: 'Börja här' },
  { p: 'Börja med meddelandet i Slack. Har det gått ett par veckor lägger du till varningarna om de behövs. Tanken bakom står i [Bokföringen som verktyg för tillväxt](/blogg/bokforing-for-tillvaxt) och grunden i [Bokföring med AI](/blogg/bokforing-med-ai). Det sämsta läget att bygga det här i är när runway redan har blivit kort, så [skapa en nyckel](app:/register) och bygg det nu.' },
]

export default body
