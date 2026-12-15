// /docs/api/guider/bokslut: closing a fiscal year. Facts from the app's own code: the
// continuity check, the compliance checks, document linking, the year-end operation
// (lib/core/bookkeeping/year-end-service.ts), opening balances and their correction, the
// recovery close, the årsredovisning routes, INK2 and NE with their SRU files, and the
// periodiseringsfond parameters (SLR 2.55 % for 2026).
import { H2, H3, P, C, B, A, UL, CodeBlock, Note, API_BASE } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

const continuity = `curl "${API_BASE}/companies/$COMPANY_ID/reports/continuity-check?period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const continuityOk = `{
  "data": {
    "valid": true,
    "period_name": "FY 2026",
    "previous_period_name": "FY 2025",
    "discrepancies": [],
    "checked_accounts": 42
  }
}`

const continuityBad = `{
  "account_number": "1930",
  "account_name": "Företagskonto",
  "previous_ub_net": 156432.00,
  "current_ib_net": 156430.00,
  "difference": 2.00
}`

const gaps = `curl "${API_BASE}/companies/$COMPANY_ID/compliance/check?type=voucher_gaps&fiscal_period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const link = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/documents/$DOCUMENT_ID/link" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "journal_entry_id": "'$JOURNAL_ENTRY_ID'" }'`

const readiness = `curl "${API_BASE}/companies/$COMPANY_ID/compliance/check?type=year_end_readiness&fiscal_period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const yearEnd = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/fiscal-periods/$PERIOD_ID/year-end" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)"`

const queued = `{
  "data": {
    "operation_id": "0e9c1f2a-8b3d-4f6a-9c21-1a2b3c4d5e6f",
    "type": "fiscal_periods.year_end",
    "status": "queued",
    "poll_url": "/api/v1/operations/0e9c1f2a-8b3d-4f6a-9c21-1a2b3c4d5e6f",
    "webhook_event": "operation.completed"
  }
}`

const done = `{
  "data": {
    "operation_id": "0e9c1f2a-8b3d-4f6a-9c21-1a2b3c4d5e6f",
    "type": "fiscal_periods.year_end",
    "status": "succeeded",
    "result": {
      "closing_entry_id": "a8f1c2d3-...",
      "revaluation_entry_id": "b7e2d3c4-...",
      "opening_balance_entry_id": "c6d3e4f5-...",
      "next_period_id": "d5c4b3a2-..."
    },
    "error": null
  }
}`

const trial = `curl "${API_BASE}/companies/$COMPANY_ID/reports/trial-balance?period_id=$NEXT_PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const close = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/fiscal-periods/$PERIOD_ID/close" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)"`

const statements = `# Resultaträkning
curl "${API_BASE}/companies/$COMPANY_ID/reports/income-statement?period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"

# Balansräkning
curl "${API_BASE}/companies/$COMPANY_ID/reports/balance-sheet?period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const tax = `# Aktiebolag: INK2
curl "${API_BASE}/companies/$COMPANY_ID/reports/ink2?period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"

# Enskild firma: NE-bilagan
curl "${API_BASE}/companies/$COMPANY_ID/reports/ne-bilaga?period_id=$PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

export default function YearEndGuide() {
  return (
    <>
      <P>
        Guiden går igenom bokslutet för ett svenskt räkenskapsår: kontrollerna före, körningen som låser och stänger året och lägger in nästa års ingående balanser, och det som kommer efter. Den bygger på bokföringslagens krav på en obruten verifikationskedja, på att utgående balans blir nästa års ingående, och på att räkenskapsinformationen sparas i sju år.
      </P>
      <P>
        Den hör ihop med <A href="/docs/api/reference/fiscal-periods">referensen för räkenskapsår</A>. Bokslutet är den största händelsen under ett år i ett svenskt bokföringssystem, och ett stängt år kan inte öppnas igen. Läs stegen nedan som en checklista, inte som ett skript att klistra in.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <UL>
        <li>
          En skarp nyckel med <C>bookkeeping:write</C>, <C>reports:read</C>, <C>compliance:read</C>, <C>documents:write</C> och <C>operations:read</C>. Med en testnyckel går kontrollerna att köra, men själva bokslutet har ingen dry-run och svarar en testnyckel med <C>403 TEST_KEY_WRITE_BLOCKED</C>.
        </li>
        <li>Årets alla transaktioner bokförda, utan utkast.</li>
        <li>
          Årets alla momsdeklarationer inlämnade, tolv för månad, fyra för kvartal eller en för helår. Se guiden <A href={apiGuideHref('moms')}>Räkna fram och granska momsen</A>.
        </li>
        <li>
          Årets alla arbetsgivardeklarationer inlämnade. Löner som redovisas i AGI varje månad lämnas inte en gång till i en kontrolluppgift för året. Kontrolluppgifter finns kvar bara för det AGI inte täcker, som vissa räntor och utdelningar.
        </li>
        <li>
          Bokslutsdagen: oftast 31 december för ett bolag med kalenderår, annars sista dagen i det brutna räkenskapsåret.
        </li>
      </UL>

      <H2 id="steg-1">1. Kontrollera att ingående balans är förra årets utgående</H2>
      <P>
        Innan ni kör bokslutet kontrollerar ni kedjan mellan åren. Bokföringslagen, och SIE4-formatet, kräver att ett års ingående balans är lika med förra årets utgående på varje balanskonto i klass 1 och 2. Kontrollen tar räkenskapsårets id och jämför årets ingående balans med årets före.
      </P>
      <CodeBlock label="Kontrollera kedjan" code={continuity} />
      <P>Går kontrollen igenom är <C>valid</C> sant och <C>discrepancies</C> tom:</P>
      <CodeBlock label="Svar" code={continuityOk} />
      <P>Stämmer det inte är <C>valid</C> falskt, och varje konto som avviker står i <C>discrepancies</C>:</P>
      <CodeBlock label="Ett konto som avviker" code={continuityBad} />
      <P>
        <C>valid: false</C> bryter mot bokföringslagen: förra årets utgående balans har inte förts över som årets ingående. Det är alltid ett fel i överföringen, ett ingående verifikat som saknas eller är fel, eller något som har ändrats i förra året efter att det stängdes. Det är aldrig en bankavstämning som glömts eller en skillnad mellan momsen och huvudboken. Gå igenom det ingående verifikatet för kontot innan ni fortsätter.
      </P>

      <H2 id="steg-2">2. Kontrollera luckor i verifikatserien</H2>
      <P>Varje nummer som saknas i en serie ska ha en förklaring. Kör kontrollen:</P>
      <CodeBlock label="Luckor i året" code={gaps} />
      <P>
        Svaret har en lista <C>findings</C>, och varje lucka utan förklaring stoppar bokslutet (<C>VOUCHER_GAP_UNEXPLAINED</C>, med allvarlighetsgraden <C>blocker</C>). Skriv en förklaring för varje lucka med <C>POST /voucher-gap-explanations</C> innan året stängs. Skatteverket kan fråga efter dem i flera år, så länge räkenskapsinformationen ska sparas.
      </P>

      <H2 id="steg-3">3. Underlag som saknas</H2>
      <P>
        Varje verifikat ska ha sitt underlag, som ett kvitto, en faktura eller ett avtal. Kontrollerna i <C>compliance/check</C> stoppar inte på underlag: av <C>year_end_readiness</C>, <C>voucher_gaps</C> och <C>vat_close</C> är det bara den sista som tittar på kvitton, för en momsperiod och för större inköp. Hitta det som saknas med MCP-verktygen i stället:
      </P>
      <CodeBlock code={'bokforing_list_verifikat_without_documents\nbokforing_list_transactions_without_documents'} />
      <P>Koppla ett underlag som redan är uppladdat till sitt verifikat med <C>POST /documents/{'{id}'}/link</C>:</P>
      <CodeBlock label="Koppla underlaget" code={link} />
      <P>
        Gör det innan året låses, för ett verifikat i ett låst eller stängt år svarar <C>PERIOD_LOCKED</C>. Ett underlag som redan hör till ett annat verifikat ger <C>409 DOC_LINK_ALREADY_LINKED</C> med <C>details.current_journal_entry_id</C>. Skicka <C>copy: true</C> för att arkivera en kopia på det här verifikatet också.
      </P>

      <H2 id="steg-4">4. Lås inte året i förväg</H2>
      <P>
        Bokslutet i steg 5 låser året själv. Anropa inte <C>/lock</C> på året innan ni stänger det: bokslutet bokför sitt eget verifikat i det öppna året och nekar ett år som redan är låst.
      </P>
      <P>
        <C>POST /fiscal-periods/{'{id}'}/lock</C> finns för att låsa ett år som inte ska stängas än, till exempel medan ni bokför i det nya året och bokslutsarbetet pågår. Det nekas om det finns okonterade affärstransaktioner kvar (<C>PERIOD_HAS_UNBOOKED_TRANSACTIONS</C>). Ett låst år låses upp med <C>POST /fiscal-periods/{'{id}'}/unlock</C>. Ett stängt år kan aldrig låsas upp. För att frysa enskilda månader efter momsen finns bolagets låsdatum, se <A href={`${apiGuideHref('moms')}#steg-5`}>momsguiden</A>.
      </P>

      <H2 id="steg-5">5. Kör bokslutet</H2>
      <P>
        <C>POST /fiscal-periods/{'{id}'}/year-end</C> är steget som skriver i huvudboken. Det tar ingen body, bara den obligatoriska <C>Idempotency-Key</C>. Nästa räkenskapsår tas fram av sig självt: finns det redan används det, annars skapas det. I tur och ordning gör bokslutet så här:
      </P>
      <UL>
        <li>
          Kontrollerar igen att året är redo: inga utkast, inga luckor utan förklaring och en saldobalans som går ihop. Se svaret i förväg med kontrollen nedan.
        </li>
        <li>
          Räknar om poster i utländsk valuta och bokför kursvinster och kursförluster före bokslutsverifikatet, så att de kommer med i resultatet: 3960 och 7960 för öppna fakturor, 8331 och 8336 för bankkonton i utländsk valuta som är avstämda till och med balansdagen. Omräkningen vänds första dagen i nästa år, så att betalningar och senare omräkningar räknas från den ursprungliga kursen och nästa år bara bokför skillnaden som uppstår då.
        </li>
        <li>
          Bokför ett bokslutsverifikat (<C>source_type=year_end</C>) i bolagets serie för bokslut, I i standarduppsättningen eller A om bolaget aldrig har ändrat sina serier. Det bokför bara årets resultat: vid vinst debet 8999 Årets resultat och kredit 2099 Årets resultat för ett aktiebolag, eller 2010 Eget kapital för en enskild firma, och tvärtom vid förlust. Resultatkontona behåller sina saldon, så huvudboken stämmer med resultaträkningen även efter bokslutet. Har resultatet redan förts över för hand, så att resultatkontona tillsammans står på noll, nekas bokslutet med <C>YEAR_END_RESULT_ZERO</C>: vänd det verifikatet och kör bokslutet igen.
        </li>
        <li>Låser och stänger året. Det går inte att ångra.</li>
        <li>
          Bokför nästa års ingående balanser som ett enda verifikat som går ihop: varje konto i klass 1 och 2 får sin utgående balans som ingående.
        </li>
        <li>
          Kontrollerar kedjan igen och rullar tillbaka om den inte håller. För ett aktiebolag förs sedan förra årets resultat från 2099 till 2098 i det nya året, som ett eget verifikat.
        </li>
      </UL>
      <CodeBlock label="Är året redo?" code={readiness} />
      <P>
        Bokslutet räknar inte fram eller bokför bolagsskatt, periodiseringsfond eller överavskrivningar. Bokför bokslutsdispositioner och skatten själva som vanliga verifikat innan ni kör bokslutet, så att deras konton i klass 8 räknas in i årets resultat. Skatten debiteras 8910 mot 2512, och en avsättning till periodiseringsfond debiteras 8811 mot en obeskattad reserv i 21xx.
      </P>
      <P>Bokslutet körs i bakgrunden och tar ingen body:</P>
      <CodeBlock label="Kör bokslutet" code={yearEnd} />
      <P>Svaret är <C>202</C> med körningens id:</P>
      <CodeBlock label="Svar" code={queued} />
      <P>
        Fråga med <C>GET /operations/{'{id}'}</C>. När den är <C>succeeded</C> har <C>result</C> verifikaten som bokförts och nästa år som öppnats:
      </P>
      <CodeBlock label="Svar när den är klar" code={done} />
      <P><C>revaluation_entry_id</C> är <C>null</C> när det inte fanns något i utländsk valuta att räkna om.</P>

      <H2 id="steg-6">6. Kontrollera det nya årets ingående balanser</H2>
      <P>
        Efter bokslutet har det nya året, <C>next_period_id</C> i resultatet, en ingående balans på varje balanskonto som är lika med förra årets utgående. Skicka det årets id som <C>period_id</C>:
      </P>
      <CodeBlock label="Saldobalansen för det nya året" code={trial} />
      <P>
        <C>opening_debit</C> minus <C>opening_credit</C> på varje konto i klass 1 och 2 ska vara lika med <C>closing_debit</C> minus <C>closing_credit</C> på samma konto i det stängda året. Konton i klass 3 till 8 får ingen ingående balans: resultatet för året finns på 2099, och för ett aktiebolag flyttas det till 2098 i det nya året.
      </P>
      <P>
        <C>POST /fiscal-periods/{'{id}'}/opening-balances</C> behöver ni normalt aldrig. Bokslutet lägger redan in de ingående balanserna, och anropet svarar <C>CONFLICT</C> (<C>opening_balance_already_posted</C>) när ett ingående verifikat redan finns. Det finns bara för att ta fram ingående balanser för sig: det tar <C>{'{ "next_period_id": "<uuid>" }'}</C> och räknar fram saldona ur det stängda årets utgående, utan att ta emot egna belopp. En felaktig ingående balans rättas med <C>POST /fiscal-periods/{'{id}'}/opening-balances/correct</C>, i ett öppet och olåst år utan bokslut ovanpå. Det bokför den rättade balansen och gör en storno av den gamla, utan att ändra det bokförda verifikatet.
      </P>

      <H2 id="steg-7">7. Året är redan stängt</H2>
      <P>
        Steg 5 har redan låst och stängt året, och inget anrop kan öppna det igen. I det vanliga flödet anropar ni därför aldrig <C>/close</C> själva.
      </P>
      <P>
        <C>POST /fiscal-periods/{'{id}'}/close</C> finns bara för att reparera: det gör klart ett bokslut som bokförde sitt verifikat och låste året men inte hann stänga det, vilket är ovanligt. Det läser ingen body, bara den obligatoriska <C>Idempotency-Key</C>:
      </P>
      <CodeBlock label="Gör klart ett avbrutet bokslut" code={close} />
      <P>
        Det svarar <C>PERIOD_ALREADY_CLOSED</C> om året redan är stängt, <C>PERIOD_NOT_LOCKED</C> om det aldrig låstes och <C>YEAR_END_NOT_RUN</C> om det inte finns något bokslutsverifikat.
      </P>

      <H2 id="steg-8">8. Årsredovisningen, för aktiebolag</H2>
      <P>
        Ett aktiebolag lämnar sin årsredovisning till Bolagsverket inom sju månader efter räkenskapsårets slut. Årsredovisningen finns för varje räkenskapsår under <C>/fiscal-periods/{'{id}'}/arsredovisning</C>. Där skriver ni förvaltningsberättelsen och noterna (<C>POST .../narrative</C>), läser den som PDF (<C>GET .../pdf</C>) eller som iXBRL enligt K2 (<C>GET .../ixbrl</C>), låser en version (<C>POST .../versions</C>) och skickar den till styrelsen för signering med BankID (<C>POST .../versions/{'{versionId}'}/signing-request</C>). Inlämningen hos Bolagsverket görs av en person. Siffrorna finns också i rapporterna:
      </P>
      <CodeBlock label="Resultat- och balansräkning" code={statements} />
      <P>
        Resultat- och balansräkningen kommer från de två rapporterna, och noterna och förvaltningsberättelsen är årsredovisningens texter ovan. Varje ledamot i styrelsen signerar själv med BankID genom signeringen. Inget anrop signerar åt någon.
      </P>

      <H2 id="steg-9">9. INK2 och NE till deklarationen</H2>
      <P>
        Deklarationen är INK2 för ett aktiebolag och NE-bilagan för en enskild firma. Sista dagen beror på bolagsform och på när räkenskapsåret slutar. Anropen:
      </P>
      <CodeBlock label="Deklarationens fält" code={tax} />
      <P>
        De ger deklarationens fält som JSON. Filerna till Skatteverket kommer zippade från <C>GET /reports/ink2/sru?period_id=...</C> och <C>GET /reports/ne-bilaga/sru?period_id=...</C>: två filer, <C>INFO.SRU</C> med uppgifterna om avsändaren och <C>BLANKETTER.SRU</C> med själva deklarationen. SRU är vanlig text i ISO 8859-1, inte XML, med en rad per uppgift enligt Skatteverkets beskrivning av formatet.
      </P>
      <UL>
        <li>
          <B>INK2:</B> de två filerna laddas upp tillsammans och med de namnen i Skatteverkets Filöverföring. En enda fil nekas av kontrollen där.
        </li>
        <li>
          <B>NE:</B> filen är inte hela NE-bilagan, den slutar på sidan 2 vid R14. Ägaren läser in <C>BLANKETTER.SRU</C> i Skatteverkets e-tjänst för Inkomstdeklaration 1, fyller i resten av bilagan där och signerar. Den går inte via Filöverföring, där en bilaga räknas som inlämnad redan innan deklarationen är signerad.
        </li>
      </UL>
      <Note>
        SRU och iXBRL är två olika saker. SRU går till Skatteverket för deklarationen (INK2, INK2R och INK2S). iXBRL går till Bolagsverket för den årsredovisning som blir offentlig.
      </Note>

      <H2 id="brutet-rakenskapsar">Brutet räkenskapsår</H2>
      <P>
        För ett bolag vars räkenskapsår inte är kalenderåret, till exempel 1 juli 2025 till 30 juni 2026, är flödet detsamma med årets egna datum. Kontrollen av kedjan, bokslutet och låsningen gäller räkenskapsåret, oavsett hur det ligger mot kalendern.
      </P>
      <P>
        Undantaget är momsen. Den redovisas per kalendermånad eller kalenderkvartal oavsett räkenskapsår, så ett bolag med brutet räkenskapsår deklarerar moms efter kalendern men stänger böckerna efter sitt eget år. Helårsmoms följer däremot räkenskapsåret.
      </P>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>Kör inte bokslutet före sista momsdeklarationen.</B> Bokslutet räknar med att momskontona är avstämda. En deklaration som inte är gjord lämnar saldon kvar på 2611 till 2641.
        </li>
        <li>
          <B>Periodiseringsfonden bokför ni själva.</B> <C>/year-end</C> tar inte emot något belopp att sätta av och bokför ingen reserv. Det räknar om valuta, bokför årets resultat och lägger in de ingående balanserna. Sätter ni av till periodiseringsfond bokför ni den som obeskattad reserv (21xx mot 8811) innan bokslutet. Ett aktiebolag får sätta av högst 25 procent av det skattemässiga resultatet efter att schablonintäkten lagts till och före avdraget för själva avsättningen. Schablonintäkten är statslåneräntan den 30 november året före, minst 0,5 procent, gånger fonderna vid beskattningsårets början. Räntan är 2,55 procent för 2026. Ett aktiebolag bokför periodiseringsfonden som obeskattad reserv, och den syns inte bara i deklarationen.
        </li>
        <li>
          <B>Ändra inte i ett år vars årsredovisning är inlämnad.</B> Den signerade årsredovisningen är offentlig hos Bolagsverket, och ändras böckerna efteråt stämmer de inte med den, vilket i sig är en anmärkning. Bokför rättelsen som ett nytt verifikat i det öppna året (<C>POST /journal-entries</C>). En storno (<C>POST /journal-entries/{'{id}'}/reverse</C>) numreras och dateras i originalets räkenskapsår, så den nekas i ett låst eller stängt år.
        </li>
        <li>
          <B>Bokslutet körs i bakgrunden.</B> Vänta inte i ert anrop. Fråga <C>GET /operations/{'{id}'}</C> med lagom mellanrum, var femte till tionde sekund, eller prenumerera på <C>period.year_closed</C>, händelsen som skickas när bokslutet är klart. <C>operation.completed</C> i svaret beskriver frågandet och går inte att prenumerera på.
        </li>
      </UL>

      <H2 id="nasta-steg">Nästa steg</H2>
      <UL>
        <li>
          <A href={apiGuideHref('moms')}>Räkna fram och granska momsen</A>: varje momsperiod under året.
        </li>
        <li>
          <A href={apiGuideHref('lon-och-agi')}>Kör lönen och ta fram AGI</A>: AGI varje månad.
        </li>
        <li>
          <A href="/docs/api/reference/fiscal-periods">Referensen för räkenskapsår</A>: alla parametrar och alla statusbyten.
        </li>
      </UL>
      <H3 id="se-aven">Se även</H3>
      <P>
        <A href="/lathund/arsredovisning-till-bolagsverket">Lathunden om årsredovisningen till Bolagsverket</A> går igenom samma sak i appen, utan kod.
      </P>
    </>
  )
}
