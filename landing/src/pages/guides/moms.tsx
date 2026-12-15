// /docs/api/guider/moms: the VAT declaration, step by step. Facts from the app's own code:
// the vat-declaration report and its filings, the compliance check, the voucher gap
// explanations, the company lock date and the moms box mapping (lib/vat/moms-box-mapping.ts).
import { H2, H3, P, C, B, A, UL, CodeBlock, DocTable, Note, API_BASE } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

const compute = `curl "${API_BASE}/companies/$COMPANY_ID/reports/vat-declaration?period_type=monthly&year=2026&period=4" \\
  -H "Authorization: Bearer $API_KEY"`

const response = `{
  "data": {
    "period": { "type": "monthly", "year": 2026, "period": 4, "start": "2026-04-01", "end": "2026-04-30" },
    "rutor": {
      "ruta05": 109000.00,
      "ruta06":      0.00,
      "ruta10":  25000.00,
      "ruta11":    720.00,
      "ruta12":    180.00,
      "ruta20":      0.00,
      "ruta21":   8000.00,
      "ruta22":      0.00,
      "ruta23":      0.00,
      "ruta24":      0.00,
      "ruta30":   2000.00,
      "ruta31":      0.00,
      "ruta32":      0.00,
      "ruta39":  12000.00,
      "ruta40":      0.00,
      "ruta48":  11400.00,
      "ruta50":      0.00,
      "ruta60":      0.00,
      "ruta61":      0.00,
      "ruta62":      0.00,
      "ruta49":  16500.00
    },
    "invoiceCount": 38,
    "transactionCount": 21,
    "breakdown": {
      "invoices": {
        "ruta05": 109000.00, "ruta06": 0.00, "ruta07": 0.00,
        "ruta10": 25000.00, "ruta11": 720.00, "ruta12": 180.00,
        "ruta39": 12000.00, "ruta40": 0.00,
        "base25": 100000.00, "base12": 6000.00, "base6": 3000.00
      },
      "transactions": { "ruta48": 11400.00 },
      "receipts": { "ruta48": 0.00 },
      "reverseCharge": {
        "ruta20": 0.00, "ruta21": 8000.00, "ruta22": 0.00, "ruta23": 0.00, "ruta24": 0.00,
        "ruta30": 2000.00, "ruta31": 0.00, "ruta32": 0.00
      }
    }
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const gaps = `curl "${API_BASE}/companies/$COMPANY_ID/compliance/check?type=voucher_gaps&fiscal_period_id=$FISCAL_PERIOD_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const explain = `curl "${API_BASE}/companies/$COMPANY_ID/voucher-gap-explanations" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "fiscal_period_id": "'$FISCAL_PERIOD_ID'",
    "voucher_series": "A",
    "gap_start": 142,
    "gap_end": 142,
    "explanation": "Utkastet makulerades innan det bokfördes, se ärende 318."
  }'`

const lock = `curl -X PATCH "${API_BASE}/companies/$COMPANY_ID/settings/bookkeeping-lock" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "bookkeeping_locked_through": "2026-04-30" }'`

const eskd = `curl "${API_BASE}/companies/$COMPANY_ID/reports/vat-declaration/eskd?period_type=monthly&year=2026&period=4" \\
  -H "Authorization: Bearer $API_KEY" \\
  -o moms-2026-04.xml`

const filed = `curl "${API_BASE}/companies/$COMPANY_ID/reports/vat-declaration/filings" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "period_type": "monthly",
    "year": 2026,
    "period": 4,
    "filed_on": "2026-05-11",
    "reference": "KVITTENS-1234567"
  }'`

export default function MomsGuide() {
  return (
    <>
      <P>
        Guiden går igenom samma anrop som <A href="/docs/api/reference/reports">referensen för rapporter</A>, men i den ordning ni gör dem en gång i månaden. API:t lämnar inte in deklarationen åt er. Inlämning till Skatteverket kräver BankID och görs i appen, eller av en agent via MCP, aldrig via REST. Det API:t ger er är siffrorna som JSON och som en eSKD-fil (<C>GET /reports/vat-declaration/eskd</C>) som en person laddar upp hos Skatteverket. Efteråt registrerar ni att perioden är inlämnad.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <UL>
        <li>
          En skarp nyckel med <C>reports:read</C> och <C>compliance:read</C> för att läsa, <C>bookkeeping:write</C> för att förklara luckor och registrera inlämningen, och <C>companies:write</C> för låsdatumet. Allt som bara läser går att prova med en testnyckel.
        </li>
        <li>
          Periodens transaktioner konterade och bokförda. Hur det går till står i guiden <A href={apiGuideHref('banktransaktioner')}>Läs in och kontera banktransaktioner</A>.
        </li>
        <li>
          Bolagets momsperiod inställd: <C>moms_period</C> är <C>monthly</C>, <C>quarterly</C> eller <C>yearly</C> och sätts med <C>PATCH /settings/tax-profile</C>. Skatteverkets huvudregel följer beskattningsunderlaget för året: upp till en miljon kronor redovisas för helår, över en och upp till 40 miljoner kvartalsvis, och över 40 miljoner varje månad. Ett bolag får välja en kortare period. API:t väljer inte åt er, utan ni anger det som är registrerat hos Skatteverket.
        </li>
      </UL>

      <H2 id="steg-1">1. Räkna fram deklarationen</H2>
      <P>
        <C>GET /reports/vat-declaration</C> ger alla rutor, hur många bokförda poster som ligger bakom dem och en uppdelning efter var beloppen kommer ifrån. Perioden väljs med tre parametrar som alla krävs: <C>period_type</C> (<C>monthly</C>, <C>quarterly</C> eller <C>yearly</C>), <C>year</C> och <C>period</C>, som är 1–12 för en månad, 1–4 för ett kvartal och 1 för helår. Parametern <C>accounting_method</C> tas fortfarande emot men ändrar ingenting, eftersom deklarationen läses rakt ur huvudboken.
      </P>
      <CodeBlock label="Räkna fram april" code={compute} />
      <P>Svaret, förkortat:</P>
      <CodeBlock label="Svar" code={response} />
      <P>
        Ruta 49 är den utgående momsen i ruta 10, 11 och 12, plus momsen ni själva räknat fram vid omvänd skattskyldighet (30, 31 och 32) och vid import (60, 61 och 62), minus den ingående momsen i ruta 48. Är summan positiv ska ni betala, är den negativ får ni tillbaka. I exemplet blir det 27,900 kr minus 11,400 kr, alltså 16,500 kr att betala.
      </P>

      <H2 id="steg-2">2. Följ siffrorna till huvudboken</H2>
      <P>
        Deklarationen är en ren läsning av huvudboken. Varje ruta är saldot på sina BAS-konton under perioden, så svaret har inget eget avstämningsobjekt: rutorna är saldona. Kontona hör till rutorna så här, enligt Skatteverkets SKV 4700:
      </P>
      <DocTable
        head={['Konto', 'Vad det är', 'Ruta']}
        rows={[
          [<C>2611</C>, 'Utgående moms 25 %', '10'],
          [<C>2621</C>, 'Utgående moms 12 %', '11'],
          [<C>2631</C>, 'Utgående moms 6 %', '12'],
          [<C>2614</C>, 'Utgående moms vid omvänd skattskyldighet, 25 %', '30'],
          [<C>2615</C>, 'Utgående moms vid import, 25 %', '60'],
          [<C>2641</C>, 'Debiterad ingående moms', '48'],
          [<C>2645</C>, 'Beräknad ingående moms på förvärv från utlandet', '48'],
        ]}
      />
      <P>För en första kontroll räcker fälten som redan finns i svaret:</P>
      <UL>
        <li>
          <C>invoiceCount</C> och <C>transactionCount</C>: hur många bokförda poster från fakturor och från banken som byggt upp perioden.
        </li>
        <li>
          <C>breakdown.invoices</C>: försäljningens rutor (05, 06, 07, 10, 11, 12, 39 och 40) och underlaget för varje momssats (<C>base25</C>, <C>base12</C> och <C>base6</C>).
        </li>
        <li>
          <C>breakdown.transactions.ruta48</C> och <C>breakdown.receipts.ruta48</C>: var den ingående momsen kommer ifrån. Den första är alltid lika med hela <C>rutor.ruta48</C>.
        </li>
        <li>
          <C>breakdown.reverseCharge</C>: underlagen för inköp med omvänd skattskyldighet (ruta 20–24) och momsen ni räknat fram på dem (ruta 30–32).
        </li>
      </UL>
      <P>
        Vill ni stämma av på kronan mot kontona hämtar ni huvudboken (<C>GET /reports/general-ledger</C>) för 26xx-kontona och jämför varje konto med tabellen ovan.
      </P>

      <H2 id="steg-3">3. Lägre moms på livsmedel från 1 april 2026</H2>
      <P>
        Från den 1 april 2026 är momsen på livsmedel 6 procent i stället för 12. Vilken sats som gäller avgörs av när skattskyldigheten inträder enligt mervärdesskattelagen (2023:200). För varor är huvudregeln dagen för leveransen, inte fakturadatumet. Ett förskott som betalas före leveransen flyttar dock skattskyldigheten till betalningen, för det belopp som betalats. Ett förskott för livsmedel som betalades i mars för en leverans i april har alltså 12 procent. Utgå från det som utlöser skatten, leveransen eller ett tidigare förskott, och inte bara från leveransdatumet.
      </P>
      <UL>
        <li>
          <B>Välj sats efter leveransen och ange <C>delivery_date</C> när den skiljer sig från <C>invoice_date</C>.</B> Satsen sätts per rad med <C>vat_rate</C>: 6 bokförs på 3003 och 2631, 12 på 3002 och 2621. API:t räknar inte ut satsen ur <C>delivery_date</C> utan bokför den sats ni skickar. Skicka därför 6 för livsmedel som levereras från och med 1 april och 12 för det som levererades före, oavsett när fakturan skrivs. Vid löpande leveranser, som en matkasse varje vecka, inträder skattskyldigheten för varje leverans för sig.
        </li>
        <li>
          <B>Det vanliga gränsfallet:</B> maten levereras i mars men faktureras i april. Leveransen i mars avgör, så raden ska ha 12 procent fast fakturan är daterad i april. Ange <C>delivery_date</C> så att det går att se i efterhand. Gör det på varje livsmedelsrad i fakturor från mars och april 2026. Uppgiften kostar ingenting att skicka med, medan ett verifikat med fel sats kostar en rättelse och en ändrad deklaration.
        </li>
        <li>
          <B>Utan <C>delivery_date</C></B> har fakturan inget eget leveransdatum, och fakturadatumet räknas som leveransdag. Det går bra för en enstaka tjänst som utförs samma dag som den faktureras. Löpande tjänster, som abonnemang och underhåll, har en skattskyldighet för varje del och behöver ett <C>delivery_date</C> för varje period. Varor som levereras över brytdagen behöver alltid ett.
        </li>
      </UL>
      <P>
        Från april 2026 kan livsmedel alltså ligga i två rutor: det som levererades före 1 april i ruta 11 med 12 procent, och det som levererats sedan i ruta 12 med 6 procent. Med <C>base12</C> och <C>base6</C> i <C>breakdown.invoices</C> ser ni fördelningen och hittar en rad efter brytdagen som fortfarande har 12 procent innan ni lämnar in.
      </P>

      <H2 id="steg-4">4. Kontrollera luckor i verifikatserien</H2>
      <P>
        Varje lucka i en verifikatserie ska ha en dokumenterad förklaring. Skatteverket kan fråga varför A143 finns när A142 saknas. Kör kontrollen innan ni lämnar in:
      </P>
      <CodeBlock label="Luckor i räkenskapsåret" code={gaps} />
      <P>
        Kontrollen tar räkenskapsårets id som <C>fiscal_period_id</C>, inte en månad som <C>2026-04</C>. Id:t får ni från <C>GET /fiscal-periods</C>. Den går igenom alla verifikatserier, inte bara A. <C>type</C> kan också vara <C>year_end_readiness</C> eller <C>vat_close</C>. Den sista tar <C>period_type</C>, <C>year</C> och <C>period</C> och svarar på om momsperioden kan stängas: rutorna, det som stoppar i bokföringen, samma kontroller som inlämningen i appen gör och en jämförelse med perioden före. Finns det luckor skriver ni en förklaring för varje innan ni lämnar in:
      </P>
      <CodeBlock label="Förklara en lucka" code={explain} />
      <P>
        En förklaring skrivs en gång och går inte att ändra. Samma serie och samma nummer en gång till ger <C>409 VOUCHER_GAP_ALREADY_EXPLAINED</C>. En lucka som aldrig förklaras blir en anmärkning vid en granskning.
      </P>

      <H2 id="steg-5">5. Bokför klart och lås månaden</H2>
      <P>
        Deklarationen räknas på det som är bokfört i perioden. Har ni utkast som hör till månaden bokför ni dem först. När deklarationen är inlämnad låser ni datumen med bolagets låsdatum, så att ingenting med datum till och med periodens sista dag kan bokföras, rättas eller få nya underlag:
      </P>
      <CodeBlock label="Lås till och med april" code={lock} />
      <P>
        Låsdatumet kräver att nyckeln tillhör en ägare eller administratör av bolaget. Att flytta datumet bakåt öppnar dagarna igen och ger varningen <C>BOOKKEEPING_LOCK_MOVED_BACKWARDS</C>. Öppnar flytten en momsperiod som redan är inlämnad nekas den med <C>409 BOOKKEEPING_LOCK_REOPENS_FILED_VAT</C>, om ni inte skickar <C>acknowledge_filed_vat_periods: true</C>. Öppna en inlämnad period bara för att bokföra en rättelse och lämna en rättad deklaration.
      </P>
      <Note>
        Lås inte räkenskapsåret med <C>POST /fiscal-periods/{'{id}'}/lock</C> efter en månadsdeklaration. Det låser hela året. Bokslutet bokför sitt eget verifikat i det öppna året och låser och stänger det sedan själv, och det vägrar ett år som redan är låst.
      </Note>

      <H2 id="steg-6">6. Lämna in hos Skatteverket</H2>
      <P>
        Ladda ned eSKD-filen med samma periodparametrar och ladda upp den hos Skatteverket under Deklarera via fil, eller skriv av rutorna för hand. Den som har BankID kan också lämna in deklarationen i appen, eller låta en agent förbereda den via MCP för signering.
      </P>
      <CodeBlock label="eSKD-filen för april" code={eskd} />
      <P>
        Registrera sedan inlämningen med <C>POST /reports/vat-declaration/filings</C>: perioden, dagen ni lämnade in som <C>filed_on</C> och Skatteverkets kvittensnummer som <C>reference</C>. Det kräver <C>bookkeeping:write</C>. Då står perioden som inlämnad och dess deadline som klar.
      </P>
      <CodeBlock label="Registrera inlämningen" code={filed} />
      <P>
        <C>filed_on</C> får inte vara före periodens slut eller i framtiden. Bokförs något i perioden efter inlämningen syns det i <C>changed_after_filing</C> när ni listar inlämningarna med <C>GET</C> på samma adress.
      </P>

      <H2 id="eu-och-omvand-skattskyldighet">EU och omvänd skattskyldighet</H2>
      <H3>Försäljning</H3>
      <P>
        En tjänst som säljs till ett företag i ett annat EU-land faktureras med <C>vat_treatment: "reverse_charge"</C>. Den bokförs på 3308 och hamnar i ruta 39, utan någon utgående moms på 26xx. Köparen redovisar momsen i sitt eget land. En tjänst som säljs utanför EU faktureras med <C>export</C>, bokförs på 3305 och hamnar i ruta 40. Med <C>delivery_country</C> gäller samma två värden i stället varor: 3108 och ruta 35 inom EU, 3105 och ruta 36 vid export.
      </P>
      <H3>Inköp</H3>
      <P>
        En leverantörsfaktura för en tjänst från ett annat EU-land med omvänd skattskyldighet lägger inköpet i ruta 21. Bokföringen räknar fram 25 procents utgående moms på 2614, som går till ruta 30, och lika mycket ingående moms på 2645, som går till ruta 48. Med fullt avdrag tar de ut varandra, och båda syns i deklarationen. Varor från ett annat EU-land anges med <C>reverse_charge_kind: "eu_goods"</C> och hamnar i ruta 20.
      </P>
      <P>
        Har bolaget bara rätt till en del av avdraget, som vid blandad verksamhet, anger raden hur stor del som dras av med <C>reverse_charge_deduction_share</C>, ett tal mellan 0 och 1. Hela den utgående momsen står kvar i ruta 30, bara den del som får dras av hamnar i ruta 48, och resten bokförs som kostnad på radens konto. Utan andelen dras allt av.
      </P>
      <H3>Import</H3>
      <P>
        Varor från länder utanför EU har inget eget värde för <C>vat_treatment</C>. Momsen bokförs från Tullverkets underlag, inte från leverantörens faktura. Beskattningsunderlaget hamnar i ruta 50 och den beräknade momsen i ruta 60, 61 och 62 för 25, 12 och 6 procent. Mer om det finns i <A href="/docs/api/reference/supplier-invoices">referensen för leverantörsfakturor</A>.
      </P>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>Ören.</B> API:t ger rutorna med ören. Skatteverket tar bara hela kronor, och örena stryks, de avrundas inte. Stryk dem först när ni skriver av eller lämnar in, inte i det ni sparar.
        </li>
        <li>
          <B>Räkna inte mitt i månaden.</B> Siffrorna gäller bara för en hel period. Ett anrop för april mitt i april ger läget just då, och API:t nekar inte en period som pågår. Det är upp till er.
        </li>
        <li>
          <B>Flera momssatser på samma faktura.</B> En faktura med rader på 25 och 12 procent bokförs på både 2611 och 2621, och deklarationen blir rätt eftersom varje rad behåller sin sats. En integration som slår ihop raderna till en sats för hela fakturan deklarerar fel.
        </li>
        <li>
          <B>Omvänd skattskyldighet utan giltigt momsnummer.</B> En försäljning till ett företag i ett annat EU-land utan ett giltigt momsregistreringsnummer får inte omvänd skattskyldighet, utan hamnar i ruta 05 med 25 procent. När ni skapar en sådan kund kontrolleras numret mot EU:s register VIES. Titta på <C>vat_number_validated</C> innan ni fakturerar. En dry-run hoppar över kontrollen.
        </li>
      </UL>

      <H2 id="nasta-steg">Nästa steg</H2>
      <UL>
        <li>
          <A href={apiGuideHref('bokslut')}>Bokslut</A>: när årets deklarationer är inlämnade stänger ni året.
        </li>
        <li>
          <A href={apiGuideHref('lon-och-agi')}>Kör lönen och ta fram AGI</A>: arbetsgivardeklarationen lämnas varje månad, oberoende av momsen.
        </li>
        <li>
          <A href="/docs/api/reference/reports">Referensen för rapporter</A>: alla rapporter och alla parametrar.
        </li>
      </UL>
    </>
  )
}
