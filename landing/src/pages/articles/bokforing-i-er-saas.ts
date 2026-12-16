// The text of the article bokforing-i-er-saas; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Har er tjänst svenska småföretag eller frilansare som kunder är bokföring något av det som håller kvar kunderna bäst. Den som har sina verifikat i ett system byter sällan bort det. Här är hur en integration ser ut mot det som finns i dag, och vad som fortfarande ligger på er.' },
  { h: 'Det här finns att bygga på' },
  {
    ul: [
      'Ett REST-API med över 500 endpoints, beskrivna i OpenAPI 3.1, under `https://app.bokföring.ai/api/v1`. Ett fel kommer med en stabil kod och ofta ett tips om nästa steg.',
      'Bolag som skapas med ett anrop. `POST /api/v1/companies` lägger upp bolaget med BAS-kontoplanen för bolagsformen, det första räkenskapsåret och skattedatumen.',
      'API-nycklar med behörigheter. En nyckel agerar som användaren som skapade den, skrivningar tar en `Idempotency-Key` och de flesta kan köras som dry-run.',
      'En MCP-server med över 200 verktyg och inloggning med OAuth 2.1, om era kunders bokföring också ska kunna nås av en agent.',
      'Öppen källkod under AGPL-3.0, så att ni kan läsa exakt vad ni bygger mot.',
    ],
  },
  { h: 'Det kunden gör själv' },
  { p: 'Några steg är knutna till en person och kan inte göras med en nyckel. Bankkopplingen och kopplingen till Skatteverket finns inte här än, så kontoutdragen läses in som filer och deklarationerna lämnas på Skatteverkets webbplats. Användare bjuds in i appen, under Inställningar och Användare. Flödet blir därför:' },
  {
    ol: [
      'Er tjänst skapar bolaget via API:et.',
      'Kunden bjuds in och läser in sina kontoutdrag, eller så skickar er tjänst in transaktionerna via API:t.',
      'Sedan arbetar er tjänst i kundens bokföring med er nyckel, eller så ger kunden er tjänst åtkomst via OAuth 2.1.',
    ],
  },
  { p: 'För en tjänst med några hundra kunder som betalar bra är det sällan ett problem. Har ni tusentals kunder som registrerar sig själva bör aktiveringen byggas runt just det här steget.' },
  { h: 'Så ser anropen ut' },
  { code: 'curl -X POST https://app.bokföring.ai/api/v1/companies \\\n  -H "Authorization: Bearer bokforing_sk_..." \\\n  -H "Idempotency-Key: 6f1c2a90-..." \\\n  -H "Content-Type: application/json" \\\n  -d \'{"name":"Exempel AB","entity_type":"aktiebolag","org_number":"5566778899",\n       "vat_registered":true,"moms_period":"quarterly","f_skatt":true}\'' },
  { p: 'Med en vanlig nyckel skapas ett riktigt bolag, och då börjar bokföringsskyldigheten. En testnyckel, som börjar på `bokforing_sk_test_`, svarar med en förhandsvisning och sparar ingenting. Skicka alltid en `Idempotency-Key`: ett nytt försök med samma nyckel och samma innehåll ger tillbaka bolaget från det första anropet, aldrig ett bolag till.' },
  { p: 'Allt annat ligger under bolagets id, så det är aldrig oklart vilken huvudbok ni skriver i:' },
  { code: 'curl https://app.bokföring.ai/api/v1/companies/{companyId}/transactions \\\n  -H "Authorization: Bearer bokforing_sk_..."' },
  { p: 'Fakturor, leverantörer, verifikat, anställda och rapporter, SIE-exporten inräknad, följer samma mönster.' },
  { h: 'Händelser i stället för att fråga' },
  { p: 'Det finns 41 typer av webhook-händelser, till exempel `invoice.paid`, `journal_entry.committed`, `period.locked` och `transaction.categorized`. Prenumerationer kräver behörigheten `webhooks:manage`. Varje leverans signeras med HMAC-SHA256 i huvudet `X-Bokforing-Signature`, och en leverans som misslyckats kan skickas om med `POST /api/v1/webhook-deliveries/{id}/retry`. Vill ni hellre fråga själva läser behörigheten `events:read` samma händelselogg.' },
  { h: 'Behörigheterna är skyddet' },
  { p: 'Det finns ingen nyckel för en hel plattform. En nyckel når de bolag där dess användare är medlem, och bara med de behörigheter som nyckeln har. Äger er tjänsts användare alla bolag ni skapar når en nyckel alla, så skydda den därefter.' },
  {
    table: [
      ['Behörighet', 'Vad den öppnar'],
      ['`transactions:read`', 'Lista bankrader, med förslag på kategori'],
      ['`transactions:write`', 'Kategorisera bankrader och matcha dem mot fakturor och kvitton'],
      ['`invoices:draft`', 'Bara fakturautkast och offerter'],
      ['`invoices:write`', 'Också skicka, kreditera och markera som betald'],
      ['`reports:read`', 'Kontoplan, huvudbok, balans- och resultaträkning, moms och SIE-export'],
      ['`webhooks:manage`', 'Webhook-prenumerationer'],
      ['`companies:write`', 'Skapa bolag och ändra deras inställningar'],
    ],
  },
  { p: 'En nyckel som både kan lägga förslag och godkänna dem skulle låta en agent bokföra utan att någon tittar. Appen stoppar den kombinationen tills användaren uttryckligen har godkänt den, och sparar vem som gjorde det. En nyckel kan också få ett tak i kronor. Ett verifikat över taket bokförs inte, utan väntar på en person.' },
  { h: 'Gränssnittet bygger ni' },
  { p: 'Det finns inga färdiga komponenter att bädda in. Ni får API:t, OpenAPI-specifikationen och `llms.txt` att ge er kodagent. Flödet för kategorisering, rapportvyn och fakturaformuläret blir era, i er design och på er domän. Det som kräver mest regelkunskap, som momsreglerna, låsta perioder, SIE och kontrollen mot BAS, behöver ni inte bygga.' },
  { h: 'Vem som ansvarar för vad' },
  { p: 'Er kund är bokföringsskyldig, inte ni. Kunden kan när som helst ta ut hela bokföringen som SIE4, så bygg avslutet av ett kundförhållande som om kunden tar allt med sig. Deklarationer lämnas av en person på Skatteverkets webbplats. Er tjänst kan påminna om momsen, men inte lämna den från er server.' },
  { h: 'Innan ni bestämmer er' },
  { p: 'Se till att era kunder är svenska bolag, eftersom värdet ligger i att ett land görs ordentligt. Kontrollera att aktiveringen fungerar för kunden från början till slut. Och bestäm hur ni tar betalt, för bokföring som ges bort gratis brukar ses som en liten funktion.' },
  { p: 'Skapa sedan en testnyckel och anropa `GET /api/v1/companies` innan ni planerar vidare. Vill ni prata villkor för en plattform kan ni boka ett samtal.' },
  { note: 'Läs också pelarsidan Bokföringen som API, om reglerna som gäller för allt du bygger mot huvudboken.' },
]

export default body
