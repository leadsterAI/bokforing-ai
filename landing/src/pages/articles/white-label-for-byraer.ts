// The text of the article white-label-for-byraer; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'För en byrå som vill sälja mer än timmar är white label ofta det första steget. Klienterna får ett system med byråns namn på, och byrån slipper bygga ett eget. Den här guiden tar det i den ordning det brukar göras.' },
  { h: 'Byråns namn, vår plattform' },
  { p: 'Klienten möter byrån och bara byrån. Avtalet, priset och fakturan kommer därifrån, och det är byrån klienten ringer när något krånglar. Byrån har i sin tur alla klienter samlade och kan arbeta i vilken av dem som helst. Plattformen under ytan står vi för.' },
  { h: 'Det här ställer ni in' },
  {
    ul: [
      'Domänen. Inloggningen sker på en adress som byrån äger, till exempel bokforing.erbyra.se. Den kopplar vi in åt er.',
      'Logga och appnamn. Dem sköter byrån själv: ägare och administratörer byter dem under Varumärke. Appnamnet står bredvid loggan i menyn och i appens rubriker.',
      'Typsnitt och färg. Ni väljer ett av fyra typsnittspar och en färg för byrån, och vi lägger in valet. Färgen ska ha tillräcklig kontrast mot vitt, så att texten går att läsa.',
      'Mejlen. Det som går ut till klienterna, som inbjudningar och signeringar, skickas i byråns namn.',
    ],
  },
  { p: 'Byrån bygger alltså inget eget system och driftar ingenting. Det klienten ser är ert, och det som ligger under är vårt.' },
  { h: 'Affärsmodellen' },
  { p: 'Vad klienten betalar bestämmer ni, och mellanskillnaden mot vår avgift stannar hos byrån. Avgiften tas per klientbolag, inte per användare, och den står på prissidan för byråer. För varje klient väljer ni om byrån betalar platsen eller om klienten betalar den själv.' },
  { p: 'Pengarna tjänar byrån på tjänsterna runt omkring: löner, bokslut, råd och egna lösningar. Plattformen blir en mindre post i kalkylen.' },
  { h: 'Vem gör vad' },
  {
    table: [
      ['Område', 'Byrån', 'bokföring.ai'],
      ['Kontakten med klienten, avtalet och priset', '✓', ''],
      ['Supporten till klienten', '✓', ''],
      ['Varumärket som klienten ser', '✓', ''],
      ['Drift och säkerhet', '', '✓'],
      ['Uppdateringar när reglerna ändras', '', '✓'],
      ['Supporten till byrån', '', '✓'],
    ],
  },
  { p: 'Byråns tid går till det klienten faktiskt köper. Vi sköter resten, det som bara märks när det slutar fungera.' },
  { h: 'Personuppgifterna' },
  { p: 'Ansvaret för personuppgifterna i bokföringen ligger hos klienten, som personuppgiftsansvarig. Byrån behandlar dem på klientens uppdrag och är personuppgiftsbiträde, och vi blir byråns underbiträde. Varje led behöver alltså ett biträdesavtal. Vill en klient få ut, rätta eller radera uppgifter kontaktar den byrån, som ordnar det eller skickar frågan vidare till oss.' },
  { h: 'Så kommer en ny klient in' },
  {
    ol: [
      'Skapa bolaget med knappen Nytt klientbolag på sidan Klienter. Det följer samma steg som när vilket bolag som helst skapas, med bolagsform, räkenskapsår och kontoplan enligt BAS, och bolaget läggs till i byråns avtal. Många bolag på en gång kan läggas upp via API:t.',
      'Fyll i kundkännedomen. Penningtvättslagen kräver att byrån känner sina klienter, och varje klient har ett eget kort för riskbedömning, syfte, kontroll av identitet och verkliga huvudmän. Bedömningen sparas med namn och datum, och klientens egna användare ser den inte.',
      'Bjud in klienten under Användare i klientbolagets inställningar. Klienten skapar sitt konto på er domän. Ska bara inbjudna kunna skapa konto där slår ni på det under Klienter, Registrering.',
      'Hämta historiken från det gamla programmet, via en koppling eller en SIE4-fil.',
      'Läs in banken och skattekontot som filer, eftersom bankkopplingen och kopplingen till Skatteverket inte finns här än. Momsdeklarationen och arbetsgivardeklarationen kan byrån göra i ordning, och de lämnas in hos Skatteverket av någon som är firmatecknare eller deklarationsombud.',
      'Sätt upp det klienten behöver ovanpå, via API:t eller MCP-servern. En nyckel når alla bolag som du är medlem i, eller bara dem du väljer.',
    ],
  },
  { h: 'Här tjänar byrån pengar' },
  { p: 'Ta fram en lösning åt en klient, gör den generell och erbjud den sedan fler. Ett kort brev om likviditeten varje måndag, ett flöde som håller koll på förfallna fakturor och en sammanställning av nyckeltalen varje kvartal är saker som många klienter vill ha. Shopify och WooCommerce har redan färdiga kopplingar, så där handlar byråns del om att kontrollera och rapportera. Kopplingarna till Stripe och Zettle finns inte här än.' },
  { p: 'Det som görs för en enda klient faktureras som ett projekt, följt av en avgift för att hålla det igång. Större klienter uppskattar ofta ett möte varje månad där byrån visar hur siffrorna ser ut i dag.' },
  { h: 'Om vi skulle försvinna' },
  { p: 'Frågan kommer nästan alltid. Varje klients bokföring kan tas ut som SIE4, och hela arkivet med underlag, när som helst. Koden är dessutom öppen under AGPL-3.0, så systemet går att drifta på en egen server.' },
  { h: 'Kom igång' },
  { p: 'Berätta hur portföljen ser ut, så får ni ett förslag på pris och en plan för flytten. Ta gärna några klienter först och resten när deras nuvarande avtal löper ut.' },
  { note: 'Har en klient redan sin bokföring hos oss och bjudit in byrån kan ni ta in bolaget bland byråns klienter. Klientens ägare godkänner, och inget försvinner: bokföringen, underlagen och användarna ligger kvar.' },
]

export default body
