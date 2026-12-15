// The text of the article paminnelser-med-agent; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: it sends no reminders itself (the sender is switched off,
// src/lib/invoices/reminders-enabled.ts); GET /invoices?status=overdue&expand=customer (invoices:read,
// pages of up to 100 with next_cursor) and reports/ar-ledger (reports:read); no event for an invoice
// falling due, invoice.paid when one is paid in full; the late-interest page and its räntefaktura.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Pengar som du har tjänat men inte fått in blir lätt tiotusentals kronor, bara för att ingen hann skicka en påminnelse. En agent kan sköta det åt dig. Så här bygger du en.' },
  { h: 'Vad ska agenten göra?' },
  { p: 'Varje vardagsmorgon hämtar den kundfakturorna, letar upp dem som har passerat förfallodagen och ser hur långt varje faktura har kommit i trappan. Har det gått rätt antal dagar skickar den nästa påminnelse och skriver upp att den gick iväg. Efter det sista steget lägger den fakturan på en lista som en människa tar hand om. Mer är det inte, och det mesta handlar om att hålla ordning på uppgifterna.' },
  { h: 'Hur ser en vanlig trappa ut?' },
  {
    table: [
      ['Dagar efter förfallodagen', 'Vad som händer', 'Avgift'],
      ['1', 'En vänlig påminnelse', '–'],
      ['8', 'En påminnelse med avgift', '60 kr'],
      ['16', 'En sista påminnelse före inkasso', '–'],
      ['24', 'En människa följer upp, eller inkasso', '–'],
    ],
  },
  { p: 'Påminnelseavgiften får vara högst 60 kr enligt lagen (1981:739) om ersättning för inkassokostnader m.m., och bara om ni kom överens om den senast när skulden uppstod. Den tas ut en gång för varje faktura. Mot företag har du också rätt till 450 kr i förseningsersättning när dröjsmålsränta löper, och då ingår påminnelseavgiften i det beloppet.' },
  { p: 'Stegen kan du flytta. Mot företag är längre steg vanliga, till exempel 1, 14, 30 och 45 dagar, eftersom stora bolag ofta betalar långsamt. Inkasso sköts av ett inkassoföretag med tillstånd, så agenten skickar aldrig något dit själv. I stället hamnar ärendet på din lista.' },
  { h: 'Hur bygger jag den i n8n eller Make?' },
  { p: 'En sak styr hur det läggs upp. **bokföring.ai skickar inte ut några påminnelser själv i dag.** Det du får är uppgifterna om vem som ska betala vad, och själva utskicket sköter ditt flöde genom din egen mejltjänst. Mallarna vill du ändå ha där du själv kan ändra dem.' },
  {
    ol: [
      '**Start.** Klockan 09.00, måndag till fredag.',
      '**Hämta fakturorna.** `GET /invoices?status=overdue&expand=customer` ger fakturorna som har passerat förfallodagen och har något kvar att betala, delbetalda inräknade, med kundens e-postadress. Behörigheten är `invoices:read`. Listan kommer i sidor om högst 100, och `next_cursor` ger nästa.',
      '**Sortera** ut det som ska ut i dag genom att jämföra dagarna sedan `due_date` med din trappa.',
      '**Skicka mejlet** med rätt mall till `customer.email`, med `invoice_number`, `remaining_amount` och `payment_reference`.',
      '**Spara steget** någonstans du själv äger, som ett kalkylark eller en egen tabell.',
    ],
  },
  { p: 'Det femte steget är det som glöms. Appen vet inte vilka påminnelser ditt flöde har skickat, och utan ett eget minne skickar flödet den första påminnelsen varje morgon, i all evighet. n8n på en egen server kostar inget, och Make kostar ungefär 100 kr i månaden.' },
  { h: 'Hur ser det ut som ett skript?' },
  { p: 'Samma uppdelning. Bokföringen vet vem som är skyldig vad, och din kod har trappan, utskicket och minnet.' },
  {
    code: `import json, os
from datetime import date
import requests

BAS = os.environ["BAS"] + "/api/v1/companies/" + os.environ["BOLAG_ID"]
HUVUD = {"Authorization": "Bearer " + os.environ["NYCKEL"]}
TRAPPA = [1, 8, 16]   # dagar efter förfallodagen för steg 1, 2 och 3
BESLUT = 24           # sedan tar en människa över
MINNE = "skickat.json"

def forfallna():
    parametrar = {"status": "overdue", "expand": "customer", "limit": 100}
    while True:
        sida = requests.get(f"{BAS}/invoices", headers=HUVUD, params=parametrar).json()
        yield from sida["data"]
        if not sida["meta"].get("next_cursor"):
            return
        parametrar["cursor"] = sida["meta"]["next_cursor"]

skickat = json.load(open(MINNE)) if os.path.exists(MINNE) else {}
for faktura in forfallna():
    steg = skickat.get(faktura["id"], 0)
    dagar = (date.today() - date.fromisoformat(faktura["due_date"])).days
    if steg < len(TRAPPA) and dagar >= TRAPPA[steg]:
        skicka_paminnelse(faktura, steg + 1)
        skickat[faktura["id"]] = steg + 1
    elif steg == len(TRAPPA) and dagar >= BESLUT:
        meddela_slack(f"Faktura {faktura['invoice_number']} är {dagar} dagar sen.")
        skickat[faktura["id"]] = steg + 1
json.dump(skickat, open(MINNE, "w"))`,
  },
  { p: '`skicka_paminnelse` och `meddela_slack` skriver du själv mot det ni redan använder, och skriptet körs med cron. Tar du ut en påminnelseavgift är den en egen affärshändelse, antingen som en egen faktura eller som ett eget verifikat mot 3990. Lägg aldrig till den på den ursprungliga fakturan i efterhand.' },
  { h: 'Kan Claude sköta det?' },
  { p: 'Har du redan kopplat in [MCP-servern](/blogg/mcp-server-for-bokforing) kan Claude få en schemalagd uppgift varje morgon: gå igenom de förfallna fakturorna och följ din trappa. Claude läser läget med `bokforing_list_invoices` och kundreskontran. Själva mejlet skickas fortfarande inte från bokföringen, så koppla in din mejltjänsts egen MCP-server eller låt Claude skriva utkast som du skickar. Fördelen är att agenten kan göra bedömningar, som ”den här kunden brukar betala dag 35, så vänta med första påminnelsen”. Varje körning kostar lite mer.' },
  { h: 'Vilka konton behövs?' },
  { p: 'Inga ovanliga, och BAS 2026 har dem alla: 1510 för kundfordringarna, 3990 för påminnelseavgifterna, 8313 för dröjsmålsräntan, som varken är försäljning eller har moms, och 6351 för konstaterade kundförluster.' },
  { h: 'Vad ska jag tänka på?' },
  { p: 'Den första påminnelsen ska vara vänlig, den andra tydlig om avgiften och den tredje rak om inkasso. Kunder med egna betalrutiner lägger du på en lista över undantag bredvid minnet av det som har skickats. Kör inte flödet på helger, för ingen vill ha en påminnelse klockan nio på juldagen. Har en kund redan betalat för sent räknar Fakturor, Dröjsmålsränta fram räntan och gör ett utkast till räntefaktura.' },
  { p: 'Efter sex veckor ska det märkas, med kortare betalningstid och mindre som är förfallet mer än 30 dagar. Det är ett av de enklaste exemplen på det [Bokföringen som verktyg för tillväxt](/blogg/bokforing-for-tillvaxt) handlar om. Hela API:t finns i [API-dokumentationen](/docs/api).' },
]

export default body
