// /docs/api/guider/banktransaktioner: from a bank file to booked rows. Facts from the app's own
// code: the bank import and its operation result, the transaction list, categorize and its dry
// run, batch-categorize, match-invoice, ignore, and the public webhook events.
import { H2, P, C, B, A, UL, CodeBlock, API_BASE } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

const upload = `curl "${API_BASE}/companies/$COMPANY_ID/imports/bank" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -F "file=@kontoutdrag-2026-04.csv"`

const queued = `{
  "data": {
    "operation_id": "3f2a9c8e-...",
    "type": "import.bank",
    "status": "queued",
    "poll_url": "/api/v1/operations/3f2a9c8e-...",
    "webhook_event": "operation.completed"
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const poll = `curl "${API_BASE}/operations/$OPERATION_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const done = `{
  "data": {
    "operation_id": "3f2a9c8e-...",
    "type": "import.bank",
    "status": "succeeded",
    "result": {
      "format": "seb",
      "file_hash": "9b74c9897bac...",
      "import_complete": true,
      "transactions_imported": 165,
      "transactions_skipped": 0,
      "skipped_rows": [],
      "warnings": [],
      "transactions_duplicates": 22,
      "transactions_duplicates_by_reason": { "external_id_match": 20, "content_match_booked": 0, "content_match_unbooked": 2 },
      "transactions_reconciled": 0,
      "transactions_auto_categorized": 0,
      "transactions_errors": 0,
      "date_from": "2026-04-01",
      "date_to": "2026-04-30"
    },
    "started_at": "2026-05-01T08:00:00Z",
    "completed_at": "2026-05-01T08:00:04Z"
  }
}`

const list = `curl "${API_BASE}/companies/$COMPANY_ID/transactions?status=unbooked&date_from=2026-04-01&date_to=2026-04-30&limit=50" \\
  -H "Authorization: Bearer $API_KEY"`

const listed = `{
  "data": [
    {
      "id": "6b1d2f40-...",
      "date": "2026-04-03",
      "description": "KORTKÖP ELEKTRONIKHUSET 0403",
      "amount": -487.00,
      "currency": "SEK",
      "reference": null,
      "merchant_name": "Elektronikhuset",
      "journal_entry_id": null,
      "invoice_id": null,
      "supplier_invoice_id": null,
      "is_business": null,
      "category": null,
      "import_source": "bank_file",
      "created_at": "2026-05-01T08:00:04Z"
    }
  ],
  "meta": { "request_id": "req_...", "next_cursor": "eyJ0cyI6Ij..." }
}`

const tryIt = `curl "${API_BASE}/companies/$COMPANY_ID/transactions/$TX_ID/categorize?dry_run=true" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "is_business": true,
    "category": "expense_equipment",
    "account_override": "5410",
    "vat_treatment": "standard_25"
  }'`

const preview = `{
  "data": {
    "dry_run": true,
    "preview": {
      "category": "expense_equipment",
      "mapping": {
        "debit_account": "5410",
        "credit_account": "1930",
        "vat_lines": [
          { "account_number": "2641", "debit_amount": 97.40, "credit_amount": 0, "description": "Ingående moms 25%" }
        ],
        "all_lines_complete": false
      },
      "would_create_journal_entry": true,
      "already_had_journal_entry": false
    }
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const batch = `curl "${API_BASE}/companies/$COMPANY_ID/transactions/batch-categorize" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "items": [
      { "transaction_id": "6b1d2f40-...", "categorization": { "is_business": true, "category": "expense_equipment", "account_override": "5410", "vat_treatment": "standard_25" } },
      { "transaction_id": "a90c51e2-...", "categorization": { "is_business": true, "category": "expense_software" } }
    ]
  }'`

const batchResult = `{
  "data": {
    "results": [
      { "ok": true,  "request_index": 0, "transaction_id": "6b1d2f40-...", "data": { "journal_entry_created": true, "journal_entry_id": "c2e8...", "category": "expense_equipment" } },
      { "ok": false, "request_index": 1, "transaction_id": "a90c51e2-...", "error": { "code": "PERIOD_LOCKED", "message": "Period is locked or closed; cannot post journal entry." } }
    ],
    "summary": { "total": 2, "succeeded": 1, "failed": 1 }
  }
}`

const match = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/transactions/$TX_ID/match-invoice" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "invoice_id": "'$INVOICE_ID'" }'`

export default function BankGuide() {
  return (
    <>
      <P>
        Guiden följer en bankfil hela vägen in i bokföringen: den läses in, raderna konteras och betalningar matchas mot öppna fakturor. Den hör ihop med referenserna för <A href="/docs/api/reference/transactions">transaktioner</A> och <A href="/docs/api/reference/imports">importer</A>, och är rätt ställe att börja när er första integration ska föra in transaktioner från en bank.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <UL>
        <li>
          En skarp nyckel med <C>transactions:write</C>, <C>transactions:read</C> och <C>operations:read</C>. En testnyckel kan bara förhandsgranska: varje skrivning som har dry-run körs som dry-run, och en skrivning utan dry-run svarar <C>403 TEST_KEY_WRITE_BLOCKED</C>. Hela flödet går alltså inte att köra med en testnyckel. Det finns ingen behörighet som heter <C>imports:write</C>: bankimporten kräver <C>transactions:write</C>, och att följa körningen kräver <C>operations:read</C>.
        </li>
        <li>
          En bankfil som går att läsa. Det kan vara en CSV från SEB, Swedbank, Handelsbanken, Nordea (även Nordea Business), Länsförsäkringar, ICA Banken, Skandia, Lunar, Northmill, Avanza eller Danske Bank, Wise (transaktionshistorik eller saldobesked), en export från Mynt, PayPal, Pleo eller Revolut, en Excel-fil (.xls eller .xlsx), camt.053 i XML eller en vanlig CSV med minst datum, belopp och text. Högst 10 MB.
        </li>
        <li>
          Bankens likvidkonto, oftast 1930 för ett företagskonto i kronor. Kontoplanen läser ni med <C>GET /accounts</C>, som kräver <C>reports:read</C>. Importen väljer kontot själv. Vill ni ange det uttryckligen skickar ni raderna med <C>POST /transactions/ingest</C> och <C>settlement_account</C>, för filuppladdningen tar ingen sådan parameter.
        </li>
      </UL>

      <H2 id="steg-1">1. Ladda upp bankfilen</H2>
      <P>
        <C>POST /imports/bank</C> tar emot filen som multipart/form-data. Formatet känns igen av sig självt, och vilket det blev står i körningens resultat (<C>result.format</C>), inte i svaret på uppladdningen. Vill ni bestämma formatet själva skickar ni <C>format</C>, till exempel <C>seb</C> eller <C>camt053</C>. Importen körs i bakgrunden, så ni följer den i nästa steg.
      </P>
      <CodeBlock label="Ladda upp kontoutdraget för april" code={upload} />
      <P>Svaret är <C>202</C> med körningens id:</P>
      <CodeBlock label="Svar" code={queued} />

      <H2 id="steg-2">2. Vänta tills importen är klar</H2>
      <P>
        Fråga efter körningen tills den är klar. Svaret ovan nämner <C>operation.completed</C> som signalen som ska komma, men den går ännu inte att prenumerera på som webhook, så fråga tills vidare. Händelserna senare i flödet, <C>transaction.categorized</C> och <C>transaction.reconciled</C>, går att prenumerera på redan nu, se <A href={apiGuideHref('webhooks')}>guiden om webhooks</A>. En körning går från <C>queued</C> till <C>running</C> och slutar som <C>succeeded</C>, <C>failed</C> eller <C>cancelled</C>.
      </P>
      <CodeBlock label="Fråga efter körningen" code={poll} />
      <P>När den har gått klart:</P>
      <CodeBlock label="Svar" code={done} />
      <P>
        Så hålls dubbletter borta: varje rad får ett fast <C>external_id</C>, byggt av format, datum, text, belopp och radnummer, eller av bankens egen referens när filen har en (referensen i camt.053, Wise-överföringens id eller PayPal-transaktionens id). Det är den första kontrollen. Den andra jämför datum, belopp och text med rader som redan finns, bokförda eller obokförda från en tidigare import. Att ladda upp samma fil igen gör alltså ingen skada. <C>transactions_duplicates_by_reason</C> delar upp antalet: <C>external_id_match</C> är en exakt träff och <C>content_match_*</C> en bedömning att raden redan finns.
      </P>
      <P>
        En rad som inte går att läsa hoppas över och resten läses in. Körningen slutar ändå som <C>succeeded</C>, så titta i resultatet: <C>import_complete: false</C> betyder att rader saknas, <C>transactions_skipped</C> räknar dem och <C>skipped_rows</C> säger vilken rad och varför. Rätta filen och läs in den igen. Under <C>warnings</C> står det som gäller filen som helhet.
      </P>

      <H2 id="steg-3">3. Lista det som inte är konterat</H2>
      <P>
        Efter importen ligger raderna bland transaktionerna men är inte bokförda: <C>journal_entry_id</C> och <C>category</C> är <C>null</C>. Filtrera med <C>status</C>, som tar <C>booked</C> eller <C>unbooked</C>. <C>unbooked</C> är arbetskön: rader som inte är ignorerade, inte privata och inte hör till något verifikat. Filtrera inte själva på <C>journal_entry_id</C>, för en rad som bokförts tillsammans med andra eller delats upp är bokförd fast fältet är <C>null</C>. Datum väljs med <C>date_from</C> och <C>date_to</C>. Någon parameter för period finns inte.
      </P>
      <CodeBlock label="Okonterat i april" code={list} />
      <P>
        Svaret kommer sida för sida, de senast inlästa raderna först (sorterat på <C>created_at</C>, inte på transaktionsdagen). En sida har 50 rader om ni inte anger annat, och högst 100. Nästa sida hämtar ni med <C>cursor</C> satt till <C>next_cursor</C>.
      </P>
      <CodeBlock label="Svar" code={listed} />

      <H2 id="steg-4">4. Bestäm kontot</H2>
      <P>
        REST-API:t har inget anrop som föreslår en kategori. Förslag i rangordning, utifrån texten, tidigare bokföringar mot samma motpart och bolagets bokföringsmallar, finns i appen och i MCP-verktyget <C>bokforing_suggest_categories</C>, men inte via REST.
      </P>
      <P>
        I en integration via REST bestämmer ni själva: en <C>category</C>, eller ett uttryckligt <C>account_override</C>, <C>template_id</C> eller <C>counterparty_template_id</C> utifrån er egen logik. Konterar ni tillsammans med en person kan ni visa dry-run från nästa steg innan något bokförs.
      </P>

      <H2 id="steg-5">5. Bokför konteringen</H2>
      <P>
        <C>POST /transactions/{'{id}'}/categorize</C> bokför transaktionen direkt, med ett undantag. Träffar bokföringen en av bolagets spärrar (Bokföringsregler, Spärrar i appen) bokförs den aldrig från en nyckel. Den läggs fram för en person, och svaret blir <C>202</C> med den väntande operationen och <C>staged_because: BOOKING_REVIEW_REQUIRED</C>. Den godkänns sedan i appen.
      </P>
      <P>
        <C>is_business</C> krävs. Sedan anger ni hur raden ska bokföras: <C>template_id</C> eller <C>counterparty_template_id</C> går först, och annars ger <C>category</C> standardkonteringen. <C>account_override</C> byter konto och gäller bara när ingen mall är angiven, som i exemplet. Det bokför beloppet brutto om ni inte också skickar <C>vat_treatment</C> eller <C>vat_amount</C>, för kategorins moms följer aldrig med till ett konto ni valt själva. Prova först med dry-run:
      </P>
      <CodeBlock label="Prova konteringen" code={tryIt} />
      <P>
        Dry-run visar konteringen, alltså debet- och kreditkonto och momsraderna, under <C>{'{ dry_run: true, preview }'}</C>. Det är inte ett bokfört verifikat, och inget verifikatnummer går åt:
      </P>
      <CodeBlock label="Svar" code={preview} />
      <P>
        Ta bort <C>?dry_run=true</C> och skicka samma anrop med samma <C>Idempotency-Key</C> för att bokföra. Dry-run sparas aldrig under nyckeln, så det riktiga anropet körs på riktigt. Svaret ger <C>journal_entry_id</C>, <C>journal_entry_created</C> och <C>category</C>, men inte verifikatnumret. Behöver ni det hämtar ni verifikatet.
      </P>
      <P>
        En rad i en momsperiod som redan är deklarerad bokförs ändå, eftersom en inlämning inte låser något. Flyttar bokföringen en ruta i den perioden får svaret varningen <C>VAT_PERIOD_ALREADY_FILED</C> i <C>meta.warnings</C>, med perioderna och rutorna. Då kan deklarationen behöva rättas.
      </P>

      <H2 id="steg-6">6. Kontera många på en gång</H2>
      <P>
        För en större hög använder ni <C>POST /transactions/batch-categorize</C>: upp till 100 rader per anrop, med dry-run, och varje rad lyckas eller nekas för sig.
      </P>
      <CodeBlock label="Två rader i samma anrop" code={batch} />
      <P>Varje rad i svaret har sin egen <C>ok</C> och sitt <C>transaction_id</C>:</P>
      <CodeBlock label="Svar" code={batchResult} />
      <P>
        <C>Idempotency-Key</C> gäller hela anropet, så ett omförsök ger hela det sparade svaret. <C>all_or_nothing: true</C> svarar <C>501 NOT_IMPLEMENTED</C>: i dag avgörs varje rad för sig.
      </P>

      <H2 id="steg-7">7. Matcha en inbetalning mot en faktura</H2>
      <P>
        När transaktionen är en kunds betalning matchar ni den mot den öppna fakturan med <C>POST /transactions/{'{id}'}/match-invoice</C> i stället för att kontera den. Då bokförs betalningen och fakturan markeras som betald i ett och samma steg. Med faktureringsmetoden går betalningen mot kundfordran, debet 1930 och kredit 1510.
      </P>
      <CodeBlock label="Matcha mot fakturan" code={match} />
      <P>
        Det finns inget fält för betaldag, för dagen tas från transaktionens <C>date</C>. Transaktionen ska vara positiv, obokförd och inte ignorerad, och fakturan skickad, förfallen eller delbetald. En betalning till en leverantör matchas med <C>POST /transactions/{'{id}'}/match-supplier-invoice</C>, som fungerar likadant men tar <C>supplier_invoice_id</C> och en negativ transaktion.
      </P>

      <H2 id="andra-valutor">Andra valutor</H2>
      <P>
        En bankfil med belopp i en annan valuta än kronor läses in med det utländska beloppet i <C>amount</C> och <C>currency</C>, och värdet i kronor sparas i <C>amount_sek</C>. När ni konterar hämtar bokföringen Riksbankens kurs för transaktionsdagen och bokför motvärdet i kronor. Skillnaden mot kursen vid månadens omvärdering tar valutaomräkningen hand om senare.
      </P>
      <P>
        Huvudboken förs i kronor, och kursen sätts när ni konterar, inte av er. När en faktura i en annan valuta betalas en dag som saknar publicerad kurs tar <C>match-invoice</C> emot <C>manual_exchange_rate</C>.
      </P>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>Samma fil två gånger gör ingen skada</B>, och inte heller två kontoutdrag som delvis täcker samma dagar. Dubbletterna fångas av <C>external_id</C> och av jämförelsen mot rader som redan finns, se steg 2.
        </li>
        <li>
          <B>Fel likvidkonto märks först senare</B>, när avstämningen mot banken inte går ihop. 1930 är standard för ett konto i kronor, och ett bankkonto i annan valuta har ett eget konto, till exempel 1932. Importen väljer kontot själv. Vill ni bestämma det, använd <C>POST /transactions/ingest</C> med <C>settlement_account</C>.
        </li>
        <li>
          <B>Kontantmetoden och delbetalningar går inte ihop.</B> Använder bolaget kontantmetoden och ni matchar en delbetalning nekas den med <C>400 INVOICE_PAID_CASH_PARTIAL_UNSUPPORTED</C>, i stället för att bokföras som med faktureringsmetoden. Bokför delbetalningen som en egen kontering, eller byt till faktureringsmetoden.
        </li>
        <li>
          <B>Batch avgörs rad för rad.</B> Hamnar en rad i en låst period bokförs de andra ändå. <C>summary</C> ger summorna, men titta på varje rads <C>ok</C>.
        </li>
        <li>
          <B>Kontering nekas när betalningen redan är bokförd.</B> En bankrad som ett verifikat redan täcker, som en leverantörsfaktura markerad betald, ett manuellt verifikat eller en bokförd rad från samma betalning, ger <C>409 TRANSACTION_BOOK_POSSIBLE_DUPLICATE</C> med kandidaten. En vanlig kontering mot 244x eller 151x som en öppen faktura täcker ger <C>409 TX_CATEGORIZE_SUGGEST_SI_MATCH</C> eller <C>TX_CATEGORIZE_SUGGEST_CI_MATCH</C>. Dry-run ger samma svar, så prova först. Matcha eller koppla hellre. Bara när en person har tittat skickar ni <C>force: true</C> med <C>expected_duplicate_journal_entry_id</C> (eller <C>expected_duplicate_transaction_id</C>), eller <C>confirm_no_match: true</C>. I batch blir det fel på den raden.
        </li>
        <li>
          <B>Privat är en bokföring, ignorera är det inte.</B> <C>is_business: false</C> bokför ett eget uttag eller en insättning, och i en låst eller stängd period nekas det med <C>TX_CATEGORIZE_PRIVATE_PERIOD_LOCKED</C>. En rad som inte är en affärshändelse alls, som en spökrad från bankkopplingen, en dubblett efter en ny anslutning eller en överföring som aldrig gick iväg, ignorerar ni i stället med <C>POST /transactions/{'{id}'}/ignore</C>. Det skriver inget verifikat och fungerar även i en låst period. <C>DELETE</C> på samma adress tar tillbaka raden. Riktiga köp och egna uttag kräver fortfarande att perioden är öppen.
        </li>
      </UL>

      <H2 id="nasta-steg">Nästa steg</H2>
      <UL>
        <li>
          <A href={apiGuideHref('webhooks')}>Sätt upp webhooks</A>: få <C>transaction.categorized</C> utan att fråga.
        </li>
        <li>
          <A href={apiGuideHref('moms')}>Räkna fram och granska momsen</A>: rutorna 05 till 62 ur det ni just konterat.
        </li>
        <li>
          <A href="/docs/api/reference/transactions">Referensen för transaktioner</A>: alla parametrar och filter.
        </li>
        <li>
          <A href="/docs/api/reference/imports">Referensen för importer</A>: alla bankformat som läses.
        </li>
      </UL>
    </>
  )
}
