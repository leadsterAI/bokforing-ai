// /docs/api/guider/webhooks: one receiver from registration to its first real event. Facts from
// the app's own code: the webhook routes, the verification handshake and its schedule, the
// dispatcher (X-Bokforing-* headers, retry schedule, 10 s timeout, 4 kB response capture) and
// the delivery retry endpoint.
import { H2, P, C, B, A, UL, CodeBlock, API_BASE } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

const register = `curl "${API_BASE}/companies/$COMPANY_ID/webhooks" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "event_type": "invoice.paid",
    "webhook_url": "https://mottagare.exempel.se/bokforing",
    "name": "CRM: betald faktura"
  }'`

const registered = `{
  "data": {
    "id": "a8f1e4c2-3b5d-4e6f-8a90-1b2c3d4e5f60",
    "name": "CRM: betald faktura",
    "event_type": "invoice.paid",
    "webhook_url": "https://mottagare.exempel.se/bokforing",
    "active": true,
    "api_version_pinned": "2026-05-12",
    "secret": "whsec_b3a7c9e2...",
    "created_at": "2026-05-15T12:00:00Z",
    "verification_status": "pending",
    "verified_at": null
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const challenge = `if (event.type === 'webhook.verification') {
  return res.status(200).json({ challenge: event.data.object.challenge })
}`

const verify = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/webhooks/$WEBHOOK_ID/verify" \\
  -H "Authorization: Bearer $API_KEY"`

const test = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/webhooks/$WEBHOOK_ID/test" \\
  -H "Authorization: Bearer $API_KEY"`

const queued = `{
  "data": { "webhook_delivery_id": "f47ac10b-58cc-4372-a567-0e02b2c3d479", "status": "pending" },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const arrives = `POST /bokforing HTTP/1.1
Content-Type: application/json
X-Bokforing-Signature: t=1778846400,v1=2f5c...
X-Bokforing-Event: webhook.test
X-Bokforing-Delivery: f47ac10b-58cc-4372-a567-0e02b2c3d479
X-Bokforing-Api-Version: 2026-05-12

{"id":"f47ac10b-58cc-4372-a567-0e02b2c3d479","type":"webhook.test","api_version":"2026-05-12","created":1778846400,"data":{"object":{"hello":"from Bokföring.ai","tested_at":"2026-05-15T12:00:00Z"}},"previous_attributes":null}`

const inspect = `curl "${API_BASE}/companies/$COMPANY_ID/webhooks/$WEBHOOK_ID/deliveries?delivery_id=$DELIVERY_ID" \\
  -H "Authorization: Bearer $API_KEY"`

const delivery = `{
  "data": [{
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "event_type": "webhook.test",
    "status": "delivered",
    "attempts": 1,
    "next_attempt_at": "2026-05-15T12:00:00Z",
    "response_status": 200,
    "response_body": "ok",
    "error": null,
    "request_id": "req_...",
    "created_at": "2026-05-15T12:00:00Z",
    "delivered_at": "2026-05-15T12:00:01Z"
  }]
}`

const paid = `curl -X POST "${API_BASE}/companies/$COMPANY_ID/invoices/$INVOICE_ID/mark-paid" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "payment_date": "2026-05-22" }'`

const once = `// Skiss: anpassa till er egen lagring.
async function handleEvent(event) {
  const inserted = await db.processedDeliveries.insertIfMissing({
    delivery_id: event.id,
    event_type: event.type,
    received_at: new Date(),
  })
  if (!inserted) {
    console.log('leveransen är redan hanterad', event.id)
    return
  }
  await processBusinessLogic(event)
}`

const retry = `curl -X POST "${API_BASE}/webhook-deliveries/$DELIVERY_ID/retry" \\
  -H "Authorization: Bearer $API_KEY"`

const enable = `curl -X PATCH "${API_BASE}/companies/$COMPANY_ID/webhooks/$WEBHOOK_ID" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "active": true }'`

export default function WebhooksGuide() {
  return (
    <>
      <P>
        Guiden kopplar en mottagare till händelser om fakturor, kontrollerar HMAC-signaturen rätt, hanterar att samma leverans kan komma mer än en gång och bygger skydd mot dubbletter kring leveransens id.
      </P>
      <P>
        Den hör ihop med <A href="/docs/api/webhooks">sidan om webhooks</A>. Där står vad webhooks är. Här står hur ni kopplar in en rätt från början.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <UL>
        <li>
          En skarp nyckel med <C>webhooks:manage</C>, och <C>payroll:read</C> om ni ska prenumerera på händelser från lönen och <C>invoices:write</C> för att markera fakturan som betald i steg 6. En testnyckel kan bara förhandsgranska: skrivningar med dry-run körs som dry-run, och en skrivning utan dry-run svarar <C>403 TEST_KEY_WRITE_BLOCKED</C>, så flödet går inte att köra med en.
        </li>
        <li>
          En adress som vi kan skicka POST till. Under utveckling går det bra med smee.io eller ngrok. Adresser som pekar på privata IP-adresser nekas, som skydd mot SSRF, så localhost fungerar inte direkt.
        </li>
        <li>HTTPS. En adress med <C>http://</C> nekas när webhooken registreras.</li>
      </UL>

      <H2 id="steg-1">1. Registrera webhooken</H2>
      <P>
        Svaret innehåller hemligheten som signerar leveranserna, och den visas en enda gång. Spara den direkt och lägg den hos mottagaren som en miljövariabel.
      </P>
      <CodeBlock label="Prenumerera på betalda fakturor" code={register} />
      <CodeBlock label="Svar" code={registered} />
      <P>
        <C>secret</C> finns bara i svaret när webhooken skapas, och ett <C>GET</C> visar den aldrig. Har ni tappat den tar ni fram en ny med <C>POST /companies/{'{companyId}'}/webhooks/{'{id}'}/rotate-secret</C>. Den byter hemlighet på samma webhook, visar den nya en gång och behåller webhooken och dess leveranshistorik. Den gamla hemligheten slutar gälla direkt, utan övergångstid. Lägg därför in den nya hos mottagaren först, eller pausa leveranserna med <C>PATCH</C> och <C>active: false</C> medan ni byter, och starta sedan om mottagaren med det nya värdet.
      </P>
      <P>
        Spara hemligheten i ett valv för hemligheter, som AWS Secrets Manager, GCP Secret Manager, HashiCorp Vault, Doppler eller 1Password, och inte i en vanlig <C>.env</C>-fil eller i koden. Den som kan läsa hemligheten kan skapa falska händelser som klarar er signaturkontroll, så den ska skyddas som ett lösenord till en databas.
      </P>

      <H2 id="steg-2">2. Kontrollera signaturen</H2>
      <P>
        Använd exemplet i Node.js eller Python under <A href="/docs/api/webhooks#signaturer">Kontrollera signaturen</A>. Det viktiga är att läsa anropets råa innehåll innan något ramverk tolkar det som JSON. Görs innehållet om till JSON igen blir bytena andra, och signaturen stämmer inte.
      </P>
      <P>
        I Express betyder det <C>express.raw({'{ type: \'application/json\' }'})</C>, inte <C>express.json()</C> som brukar vara standard. I FastAPI och Flask använder ni <C>request.get_data()</C>, och i Cloudflare Workers <C>await request.text()</C> före <C>request.json()</C>.
      </P>

      <H2 id="steg-3">3. Verifiera adressen</H2>
      <P>
        En ny webhook har <C>verification_status: "pending"</C> och får ingenting förrän adressen har visat att den hör till er. När signaturen är kontrollerad svarar mottagaren på händelsen <C>webhook.verification</C> med samma challenge, överst i ett JSON-svar:
      </P>
      <CodeBlock label="Svara på verifieringen" code={challenge} />
      <P>Lägg ut det, och starta sedan verifieringen:</P>
      <CodeBlock label="Verifiera" code={verify} />
      <P>
        Lyckas den blir svaret <C>200</C> med <C>"verification_status": "verified"</C>. Misslyckas den blir svaret <C>422 WEBHOOK_VERIFICATION_FAILED</C> med orsaken i <C>details.reason</C>, till exempel <C>challenge_missing</C> när mottagaren svarade med ett allmänt svar, eller <C>http_401</C> när den underkände signaturen. Gör ni ingenting försöker vi själva igen efter 1 minut, 5 minuter, 30 minuter, 2 timmar och 12 timmar och sedan en gång om dagen, åtta försök i allt. Verifieringen kräver en skarp nyckel.
      </P>

      <H2 id="steg-4">4. Skicka en testhändelse</H2>
      <P>
        <C>test</C> lägger en påhittad leverans av typen <C>webhook.test</C> i kön utan att något ändras i bokföringen. Den skickas direkt, och omförsöken sköts av en körning varje minut.
      </P>
      <CodeBlock label="Testa" code={test} />
      <CodeBlock label="Svar" code={queued} />
      <P>Den brukar komma fram inom någon sekund. Titta i mottagarens loggar. Leveransen ser ut så här:</P>
      <CodeBlock label="Det mottagaren får" code={arrives} />
      <P>
        Svarar mottagaren med 2xx blir leveransen <C>delivered</C>. Svarar den med 4xx (utom 410) eller 5xx, eller inte inom 10 sekunder, blir den <C>failed</C> och skickas igen efter 1 minut, 5 minuter, 30 minuter, 2 timmar, 12 timmar, 24 timmar och 48 timmar.
      </P>

      <H2 id="steg-5">5. Titta på leveransen</H2>
      <CodeBlock label="En leverans" code={inspect} />
      <P>
        Svaret har mottagarens statuskod och svar (de första 4 kB), och det är ovärderligt när ni letar efter varför mottagaren svarade med 4xx:
      </P>
      <CodeBlock label="Svar" code={delivery} />

      <H2 id="steg-6">6. Driv en riktig händelse</H2>
      <P>
        Markera nu en riktig faktura som betald, eller använd något annat anrop som ger en händelse. Händelsen läggs i kön under samma anrop.
      </P>
      <CodeBlock label="Markera fakturan som betald" code={paid} />
      <P>
        Mottagaren får direkt en <C>invoice.paid</C> med hela fakturan och betalningen. Ett misslyckat försök görs om av körningen varje minut.
      </P>

      <H2 id="dubbletter">Dubbletter hos mottagaren</H2>
      <P>
        En leverans kommer minst en gång. Samma <C>X-Bokforing-Delivery</C> kan komma två gånger om nätet tappar ett svar med 200, eller om mottagaren hinner bli klar men svarar för sent. Bygg skyddet kring det huvudet:
      </P>
      <CodeBlock label="Hantera varje leverans en gång" code={once} />
      <P>
        Mönstret är en unik nyckel på <C>delivery_id</C>, en insert som inte gör något vid konflikt, och ett tidigt avbrott när ingenting lades in. Då passerar varje leverans högst en gång, hur många gånger den än skickas.
      </P>

      <H2 id="skicka-igen">Skicka en död leverans igen</H2>
      <P>
        När en leverans har gjort alla sina försök märks den <C>dead</C>. När mottagaren är lagad skickar ni den igen, en i taget:
      </P>
      <CodeBlock label="Skicka igen" code={retry} />
      <P>
        Det skapar en ny leverans med samma innehåll, och den gamla raden står kvar som historik. Mottagaren får ett nytt <C>X-Bokforing-Delivery</C>, den nya radens id, så uppspelningen passerar tabellen mot dubbletter och hanteras. Det är vad en leverans som aldrig hanterades behöver. En uppspelad <C>delivered</C>-leverans hanteras däremot en gång till, om inte mottagaren också tål samma händelse: uppspelningen upprepar originalets <C>type</C> och <C>data.object</C>, så lägg in posten i <C>data.object</C> efter dess id, och en andra kopia ändrar ingenting.
      </P>
      <P>
        Det går de första 30 dagarna. Sedan tar en nattlig körning namn och annan text ur leveransens innehåll, och retry svarar <C>400 VALIDATION_ERROR</C> i stället för att skicka den. Läs då posterna den pekar på, eller händelseflödet.
      </P>

      <H2 id="avstangning">Automatisk avstängning</H2>
      <P>Webhooken stängs av (<C>active: false</C> med orsaken i <C>disabled_reason</C>) när</P>
      <UL>
        <li>mottagaren svarar 410 Gone,</li>
        <li>mottagaren svarar med en omdirigering (3xx), som vi inte följer, som skydd mot SSRF, eller</li>
        <li>adressen pekar på en privat, lokal eller länklokal IP-adress, eller på en molntjänsts metadata, när leveransen ska skickas, eller</li>
        <li>varje leverans har varit död i sju dagar utan att webhooken har ändrats (<C>disabled_reason: "deliveries_dead_7_days"</C>).</li>
      </UL>
      <P>Slå på den igen med:</P>
      <CodeBlock label="Slå på igen" code={enable} />
      <P>
        Det tar bort <C>disabled_at</C> och <C>disabled_reason</C>, men skickar inte om leveranserna som dog medan den var avstängd. Skicka dem igen en i taget med anropet ovan.
      </P>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>Att göra om innehållet.</B> <C>JSON.parse(rawBody)</C> följt av <C>JSON.stringify(parsed)</C> ger andra byte än dem vi skickade. Kontrollera alltid signaturen mot de råa bytena.
        </li>
        <li>
          <B>Att glömma tiden.</B> Utan kontroll av <C>t</C> kan den som har fångat en signerad leverans skicka den igen hur länge som helst. Fem minuter är en lagom gräns.
        </li>
        <li>
          <B>5xx för fel i er egen logik.</B> Ett 5xx startar hela schemat med omförsök, ungefär 87 timmar. Är innehållet trasigt men kommer att vara likadant varje gång, svara 200 och lägg det i en egen kö för att utreda.
        </li>
        <li>
          <B>Att se <C>failed</C> som slutstatus.</B> En leverans som är <C>failed</C> försöker igen. Bara <C>delivered</C> och <C>dead</C> är slutstatusar. Larma inte på <C>failed</C>, utan när en leverans blir <C>dead</C>.
        </li>
      </UL>

      <H2 id="nasta-steg">Nästa steg</H2>
      <UL>
        <li>
          <A href="/docs/api/webhooks#handelser">Alla händelsetyper</A>: vad som går att prenumerera på.
        </li>
        <li>
          <A href={apiGuideHref('banktransaktioner')}>Läs in och kontera banktransaktioner</A>: <C>transaction.categorized</C> och <C>transaction.reconciled</C>.
        </li>
        <li>
          <A href={apiGuideHref('lon-och-agi')}>Kör lönen och ta fram AGI</A>: <C>salary_run.booked</C> och <C>agi.generated</C>.
        </li>
      </UL>
    </>
  )
}
