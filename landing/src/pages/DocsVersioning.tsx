// Versions, idempotency, dry-run, staging and pinned previews: what holds for every v1 write.
// The facts come from the app's API code and its own docs (src/lib/docs/content/versioning.ts).
import { DocsLayout, H1, Lead, H2, H3, P, C, B, A, UL, OL, CodeBlock, DocTable, Note, useHashTarget, API_BASE, API_VERSION } from './DocsApi'

export default function DocsVersioning() {
  useHashTarget()
  return (
    <DocsLayout>
      <H1>Versioner, idempotens och dry‑run</H1>
      <Lead>
        Tre saker gäller i hela v1. Svarens form är daterad och ändras inte under er, varje skrivning tål att skickas igen, och de flesta skrivningar går att prova utan att något sparas. Kan ni dem kan ni gissa hur en ny endpoint beter sig innan ni läst om den.
      </Lead>

      <H2 id="versioner">Versioner</H2>
      <P>
        Huvudversionen står i adressen, <C>/api/v1/</C>. Inom v1 är svarens form daterad. Den aktuella versionen är <B>{API_VERSION}</B>, och varje svar säger vilken det följer, både i ett huvud och i <C>meta</C>:
      </P>
      <CodeBlock code={`Bokforing-Version: ${API_VERSION}`} />
      <CodeBlock
        code={`{
  "data": { ... },
  "meta": { "request_id": "...", "api_version": "${API_VERSION}" }
}`}
      />

      <H3 id="last-version">En webhook behåller sin version</H3>
      <P>
        En webhook låses vid den version som gällde när den skapades (<C>api_version_pinned</C>). Formen på era leveranser ändras inte förrän ni själva byter, även om en ny daterad version ändrar formen för nya webhooks.
      </P>
      <P>
        För vanliga anrop är det planerat att ni ska kunna välja version per anrop med huvudet <C>Bokforing-Version</C>. I dag får varje anrop den aktuella versionen.
      </P>
      <CodeBlock
        code={`curl ${API_BASE}/companies \\
  -H "Authorization: Bearer ..." \\
  -H "Bokforing-Version: ${API_VERSION}"`}
      />

      <H3 id="nar-en-version-gar-ut">När en version går ut</H3>
      <OL>
        <li>Den nya versionen får ett senare datum och blir förvald för nya nycklar och webhooks.</li>
        <li>
          Den gamla finns kvar i <B>minst sex månader</B> efter att den nya kommit.
        </li>
        <li>Vi meddelar sista dagen och hur ni byter.</li>
        <li>
          Tre månader före sista dagen bär svaren från den gamla versionen huvudet <C>{'Bokforing-Deprecation: <datum>'}</C>. Det kommer tillsammans med valet av version per anrop. Ingen version har gått ut än, så inget svar har huvudet i dag.
        </li>
        <li>
          Ett anrop till en version som gått ut får <C>410</C> med koden <C>API_VERSION_RETIRED</C>.
        </li>
      </OL>
      <P>Inom en daterad version ändrar vi aldrig formen så att något går sönder. Det som bara lägger till kommer utan ny version.</P>
      <DocTable
        head={['Kräver en ny version', 'Kommer utan ny version']}
        rows={[
          ['Ett fält i svaret tas bort', 'Ett nytt valfritt fält i svaret'],
          ['Ett fält i svaret byter namn', 'Ett nytt valfritt fält i anropet, med ett förval'],
          ['Ett fält i svaret byter typ', 'En ny endpoint'],
          ['En endpoint tas bort eller byter adress', 'En ny felkod (de gamla behåller sina namn)'],
          ['En felkod tas bort eller blir smalare', 'Kontroller av anropet som blir mildare'],
          ['Kontroller som nekar det som gick igenom förut', 'Snabbare svar med samma innehåll'],
        ]}
      />
      <P>
        Varje ändring, månad för månad, står i <A href="/docs/api/changelog">ändringsloggen</A>.
      </P>

      <H2 id="idempotens">Idempotens</H2>
      <P>
        Varje skrivning, alltså <C>POST</C>, <C>PATCH</C> och <C>DELETE</C>, tar huvudet <C>Idempotency-Key</C>. Nyckeln kan vara vilken unik sträng som helst. Ett UUID är enklast. Servern tar nyckeln innan skrivningen körs och sparar svaret i 24 timmar, per användare, bolag och nyckel, tillsammans med ett avtryck av innehållet.
      </P>
      <UL>
        <li>
          <B>Ny nyckel:</B> skrivningen körs och svaret sparas.
        </li>
        <li>
          <B>Samma nyckel och samma innehåll:</B> ni får det sparade svaret, märkt <C>Idempotent-Replayed: true</C>. Inget körs en gång till.
        </li>
        <li>
          <B>Samma nyckel och annat innehåll:</B> <C>409 IDEMPOTENCY_KEY_REUSE</C>. Nyckeln användes för något annat.
        </li>
        <li>
          <B>Samma nyckel medan den första begäran pågår:</B> <C>409 IDEMPOTENCY_KEY_IN_PROGRESS</C> med <C>Retry-After</C> i sekunder, och inget körs. Vänta så länge och skicka samma begäran med samma nyckel.
        </li>
        <li>
          <B>En begäran som misslyckas</B> med 5xx eller 429 sparar inget och lämnar tillbaka nyckeln, så ett nytt försök med samma nyckel körs. En begäran som avbröts innan den hann svara släpper nyckeln efter 15 minuter.
        </li>
      </UL>

      <H3 id="kravs">Krävs eller stöds</H3>
      <P>
        De flesta skrivningar <B>kräver</B> en nyckel: att skapa fakturor, kunder, leverantörsfakturor, webhooks, verifikat och lönekörningar, att skicka en faktura, att låsa och stänga perioder och bokslut, avstämningar i banken och att ändra eller ta bort kunder, med flera. Utan nyckel svarar de <C>400 VALIDATION_ERROR</C> med fältet <C>Idempotency-Key</C>. Referensen säger för varje endpoint om nyckeln krävs.
      </P>
      <P>
        Övriga skrivningar tar en nyckel utan att kräva den, och det är alltid säkert att skicka en. <C>POST /companies</C> är en av dem: skicka ändå en nyckel, annars kan ett nytt försök skapa ett bolag till.
      </P>
      <CodeBlock
        code={`curl ${API_BASE}/companies/{cid}/invoices \\
  -H "Authorization: Bearer ..." \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "customer_id": "...", "items": [...] }'`}
      />
      <Note>
        En agent tar fram nyckeln en gång när den börjar på en uppgift och använder samma nyckel för varje nytt försök med just den uppgiften. Med nya uppgifter blir det en ny nyckel.
      </Note>

      <H2 id="dry-run">Dry-run</H2>
      <P>
        En skrivning som stödjer det, <C>x-dry-run-supported: true</C> i OpenAPI-specen, tar <C>?dry_run=true</C> eller huvudet <C>X-Dry-Run: true</C>. Då görs alla kontroller som vid en riktig skrivning, men inget sparas. Svaret är alltid <C>200</C> med huvudet <C>X-Dry-Run: true</C>, och innehållet är en förhandsvisning, inte posten själv.
      </P>
      <UL>
        <li>Alla fel som den riktiga skrivningen skulle ge här visas: indata, affärsregler, låsta perioder och bolagsgränser.</li>
        <li>
          <C>data.preview</C> är posten som skulle skapas, i samma form som ett lyckat svar.
        </li>
        <li>
          En skrivning som bokför ett verifikat visar raderna med <C>account_number</C>, <C>debit_amount</C> och <C>credit_amount</C>, till exempel i <C>preview.lines</C> på <C>POST /journal-entries</C>. Inget verifikatnummer tas.
        </li>
      </UL>
      <CodeBlock
        code={`{
  "data": {
    "dry_run": true,
    "preview": {
      "verifikat": {
        "lines": [
          { "account_number": "5410", "debit_amount": 400, "credit_amount": 0 },
          { "account_number": "2641", "debit_amount": 100, "credit_amount": 0 },
          { "account_number": "2440", "debit_amount": 0, "credit_amount": 500 }
        ],
        "total_debit": 500,
        "total_credit": 500
      }
    }
  },
  "meta": { "request_id": "req_...", "api_version": "${API_VERSION}" }
}`}
      />
      <P>
        En dry-run frågar inga tjänster utanför, som VIES, BankID eller Skatteverket. Ett nej därifrån kommer först vid den riktiga skrivningen.
      </P>
      <P>
        En skrivning som inte går att prova nekar flaggan med <C>400 VALIDATION_ERROR</C> (<C>details.field</C> är <C>dry_run</C>) och kör ingenting. Dit hör att låsa och stänga perioder och bokslut, bank- och SIE-importer, att matcha en faktura, att ta fram AGI, att ladda upp ett dokument, att godkänna ett förslag och webhookarnas test, kontroll och nya hemlighet.
      </P>

      <H2 id="godkannande">Skicka till godkännande</H2>
      <P>
        En skrivning som en agent kan lägga fram, <C>x-stage-supported: true</C> i specen, tar <C>?stage=true</C>. Då görs dry-runens kontroller, skrivningen sparas som ett <B>väntande förslag</B> och svaret är <C>202</C> med förslaget. Inget bokförs. Det bokförs när någon godkänner det i appen, med MCP-verktyget för godkännande eller med <C>{'POST /api/v1/companies/{companyId}/pending-operations/{id}/approve'}</C> (behörigheten <C>pending_operations:approve</C>). <C>…/reject</C> kastar det.
      </P>
      <P>
        Ett eget attestflöde frågar <C>{'GET …/pending-operations/{id}'}</C> tills <C>task_state</C> är klart:
      </P>
      <DocTable
        head={['status', 'task_state']}
        rows={[
          [<C>pending, committing</C>, <C>working</C>],
          [<C>committed</C>, <C>completed</C>],
          [<>failed_partial, unknown eller nekad vid bokföringen</>, <C>failed</C>],
          [<>nekad av en person, utgången eller ersatt</>, <C>cancelled</C>],
        ]}
      />
      <P>
        <C>stage=true</C> på en endpoint som inte stödjer det ger <C>400 STAGE_NOT_SUPPORTED</C>, och ett annat värde än <C>true</C> eller <C>false</C> ger <C>400</C>, så en felstavad flagga bokför aldrig något. En skrivning som bara en person får godkänna i appen, som att lämna en faktura till inkasso, bokförs aldrig direkt från en nyckel: utan <C>stage=true</C> svarar den <C>400 STAGE_REQUIRED</C>.
      </P>

      <H2 id="forhandsvisning">Bokför det som visades</H2>
      <P>
        En agent som visar en person en förhandsvisning vill att det är just den som bokförs. En skrivning med <C>x-preview-token-supported: true</C> svarar på sin dry-run med <C>data.preview_token</C>, ett avtryck av skrivningen, bolaget, indata och förhandsvisningen.
      </P>
      <OL>
        <li>
          Gör en dry-run och visa personen <C>data.preview</C>.
        </li>
        <li>
          När personen säger ja skickar ni samma begäran utan <C>dry_run</C>, med <C>{'Preview-Token: <data.preview_token>'}</C> och samma <C>Idempotency-Key</C>.
        </li>
        <li>
          Servern gör om dry-runen först. Blir avtrycket detsamma bokförs skrivningen. Har något ändrats under tiden, till exempel en låst period, ett avstängt konto eller en annan skrivning, svarar den <C>409 PREVIEW_STALE</C> och skriver inget. <C>error.details.preview</C> visar vad skrivningen skulle göra nu, med en ny token. Visa det, fråga igen och skicka med den nya token.
        </li>
      </OL>
      <P>
        En token är ett avtryck, ingen behörighet. Den gäller aldrig för en annan skrivning, ett annat bolag eller andra indata. Den fungerar med <C>?stage=true</C> också. Huvudet på en endpoint som inte stödjer det, eller ett felaktigt värde, ger <C>400 VALIDATION_ERROR</C>, så en låsning ignoreras aldrig i tysthet. Se också <A href="/docs/api/errors">felkoderna</A> och <A href="/docs/api/webhooks">webhooks</A>.
      </P>
    </DocsLayout>
  )
}
