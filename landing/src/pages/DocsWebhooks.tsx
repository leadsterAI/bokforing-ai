// Webhooks docs. Event types, headers, retry schedule and verification rules
// come from the app's webhook catalogue, dispatcher and verification code.
import { Fragment, type ReactNode } from 'react'
import { DocsLayout, H1, Lead, H2, H3, P, C, B, A, UL, OL, CodeBlock, CodeTabs, DocTable, Note, useHashTarget, API_HOST, API_BASE, API_VERSION, type Sample } from './DocsApi'

type Ev = { type: string; desc?: ReactNode }
type EvGroup = { title: string; note?: ReactNode; events: Ev[] }

const EVENT_GROUPS: EvGroup[] = [
  {
    title: 'Fakturering',
    events: [
      { type: 'invoice.created', desc: 'ett fakturautkast skapades' },
      { type: 'invoice.sent', desc: <>fakturan markerades som skickad, via mejl eller på annat sätt. <C>invoice</C> har <C>payment_reference</C>, referensen som PDF:en ber betalaren ange, och <C>payment_reference_type</C> (<C>ocr</C>: fakturanumrets siffror med en kontrollsiffra; <C>invoice_number</C>: numret som det är). Båda är <C>null</C> på ett dokument som inte ber om betalning med referens</> },
      { type: 'invoice.paid', desc: 'fakturan är helt betald, oavsett hur den reglerades (markerad som betald, matchad i banken, kopplad till ett verifikat); aldrig vid delbetalning' },
      { type: 'credit_note.created', desc: 'en kreditnota utfärdades' },
    ],
  },
  {
    title: 'Leverantörer och inköp',
    events: [
      { type: 'supplier.created' },
      { type: 'supplier_invoice.registered' },
      { type: 'supplier_invoice.approved' },
      { type: 'supplier_invoice.paid', desc: 'leverantörsfakturan är helt betald, oavsett hur; aldrig vid delbetalning' },
      { type: 'supplier_invoice.credited' },
      { type: 'supplier_invoice.uncredited', desc: 'en kreditering ångrades' },
    ],
  },
  { title: 'Kunder', events: [{ type: 'customer.created' }] },
  {
    title: 'Dimensioner',
    note: <>projekt, kostnadsställen och andra dimensionsvärden (SIE #OBJEKT); de skickas vilken väg ändringen än kom: appen, API:t, MCP eller en import. Att ta bort ett värde som ingen rad använder meddelas inte</>,
    events: [
      { type: 'dimension_value.created', desc: <>ett värde skapades under en dimension (<C>sie_dim_no</C> 6 är Projekt, 1 Kostnadsställe). Har <C>dimensionValue</C> (<C>id</C>, <C>dimension_id</C>, <C>sie_dim_no</C>, <C>dimension_name</C>, <C>code</C>, <C>name</C>, <C>is_active</C>, <C>start_date</C>, <C>end_date</C>; <C>is_active</C> false betyder arkiverat)</> },
      { type: 'dimension_value.renamed', desc: <>värdet fick ett nytt namn; <C>previousName</C> har det gamla. Koden ändras aldrig</> },
      { type: 'dimension_value.archived', desc: <>värdet arkiverades (<C>is_active</C> false): det finns kvar i historiken men nekas på nya rader</> },
      { type: 'dimension_value.unarchived', desc: 'ett arkiverat värde blev aktivt igen' },
    ],
  },
  {
    title: 'Bokföring',
    events: [
      { type: 'journal_entry.committed', desc: 'verifikatet bokfördes (från och med nu går det inte att ändra)' },
      { type: 'journal_entry.reversed', desc: 'ett stornoverifikat bokfördes' },
      { type: 'journal_entry.corrected', desc: 'en rättelse enligt BFL 5 kap 5 § bokfördes' },
    ],
  },
  {
    title: 'Transaktioner',
    events: [
      { type: 'transaction.categorized', desc: 'banktransaktionen fick konto och skattekod' },
      { type: 'transaction.reconciled', desc: 'transaktionen matchades mot ett bokfört verifikat' },
    ],
  },
  {
    title: 'Avstämning',
    events: [
      { type: 'reconciliation.matched', desc: 'en post utifrån (en bankrad eller en rad på skattekontot) kopplades till ett verifikat' },
      { type: 'reconciliation.unmatched', desc: 'en sådan koppling togs bort' },
      { type: 'reconciliation.signed_off', desc: 'ett konto signerades som avstämt till ett datum' },
      { type: 'reconciliation.reopened', desc: 'en signering öppnades igen' },
    ],
  },
  {
    title: 'Perioder',
    events: [
      { type: 'period.locked', desc: 'räkenskapsperioden stängdes för skrivningar' },
      { type: 'period.unlocked', desc: 'perioden öppnades igen' },
      { type: 'period.year_closed', desc: 'hela bokslutet är klart' },
      { type: 'period.lock_date_changed', desc: <>bolagets låsdatum, ”Bokföring låst t.o.m.”, sattes, flyttades eller togs bort. Har <C>previousLockDate</C> och <C>lockDate</C> (YYYY-MM-DD, <C>null</C> när inget finns), <C>direction</C> (<C>forward</C> eller <C>backward</C>), <C>via</C> (<C>app</C>, <C>api</C>, <C>approval</C> eller <C>auto_lock</C>) och <C>reopenedFiledVatPeriods</C>, de inlämnade momsperioder som en flytt bakåt öppnade. Skickas bara när datumet faktiskt ändras</> },
    ],
  },
  {
    title: 'Lön',
    note: <>kräver <C>payroll:read</C> utöver <C>webhooks:manage</C></>,
    events: [
      { type: 'salary_run.created' },
      { type: 'salary_run.approved' },
      { type: 'salary_run.booked', desc: 'lönens verifikat bokfördes' },
      { type: 'agi.generated', desc: 'AGI-filen togs fram' },
    ],
  },
  { title: 'Dokument', events: [{ type: 'document.uploaded' }] },
  {
    title: 'Signering',
    events: [
      { type: 'signing.signer_signed', desc: 'en person signerade med BankID' },
      { type: 'signing.declined', desc: 'en person avböjde, och begäran stängdes' },
      { type: 'signing.completed', desc: <>alla har signerat; <C>signed_document_id</C> och <C>evidence_document_id</C> är den signerade PDF:en och bevispaketet i arkivet (<C>null</C> medan förseglingen pågår: läs då begäran)</> },
    ],
  },
  {
    title: 'Frågor',
    note: <>bolagets frågelista; kräver <C>agent:read</C> utöver <C>webhooks:manage</C>. Händelsen säger vilken fråga och vilken status, aldrig frågans text, alternativ, underlag eller svar: det läser ni via MCP-servern</>,
    events: [
      { type: 'company_question.filed', desc: <>en fråga lades på listan. Har <C>questionId</C>, <C>status</C> (<C>open</C>) och <C>createdAt</C></> },
      { type: 'company_question.answered', desc: <>en öppen fråga besvarades. Har <C>questionId</C>, <C>status</C> (<C>answered</C>), <C>answeredVia</C> (<C>app</C>, <C>whatsapp</C> eller namnet på MCP-klienten, <C>null</C> om inget sparades) och <C>answeredAt</C></> },
      { type: 'company_question.closed', desc: <>en öppen fråga stängdes utan svar. Har <C>questionId</C>, <C>status</C> (<C>closed</C>), <C>closeReason</C> (<C>dont_know</C>, <C>not_relevant</C>, <C>settled</C> eller <C>withdrawn</C>), <C>answeredVia</C> och <C>answeredAt</C></> },
      { type: 'company_question.reopened', desc: <>ett svar eller en stängning ångrades och frågan är öppen igen. Har <C>questionId</C>, <C>status</C> (<C>open</C>) och <C>createdAt</C></> },
      { type: 'company_question.prepared', desc: <>ett förslag lades upp på grund av ett svar. Har <C>questionId</C> och <C>operationId</C>, som <C>{'GET /pending-operations/{id}'}</C> läser. Skickas en gång per fråga och förslag</> },
    ],
  },
]

const registerSamples: Sample[] = [
  {
    key: 'curl',
    label: 'curl',
    code: `curl "${API_BASE}/companies/$COMPANY_ID/webhooks" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "webhook_url": "https://er-tjanst.example/webhooks/bokforing",
    "event_types": ["invoice.paid", "period.locked"]
  }'`,
  },
  {
    key: 'js',
    label: 'JavaScript',
    code: `const res = await fetch(\`${API_BASE}/companies/\${companyId}/webhooks\`, {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${process.env.API_KEY}\`,
    'Idempotency-Key': crypto.randomUUID(),
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    webhook_url: 'https://er-tjanst.example/webhooks/bokforing',
    event_types: ['invoice.paid', 'period.locked'],
  }),
})
const { data } = await res.json()
// data.secret visas bara den här gången: spara den direkt`,
  },
  {
    key: 'py',
    label: 'Python',
    code: `import os
import uuid
import requests

res = requests.post(
    f"${API_BASE}/companies/{company_id}/webhooks",
    headers={
        "Authorization": f"Bearer {os.environ['API_KEY']}",
        "Idempotency-Key": str(uuid.uuid4()),
    },
    json={
        "webhook_url": "https://er-tjanst.example/webhooks/bokforing",
        "event_types": ["invoice.paid", "period.locked"],
    },
)
secret = res.json()["data"]["secret"]  # visas bara den här gången`,
  },
]

const verifySamples: Sample[] = [
  {
    key: 'js',
    label: 'Node.js',
    code: `import crypto from 'node:crypto'
import express from 'express'

const app = express()
const SECRET = process.env.WEBHOOK_SECRET // whsec_...

// Läs den råa kroppen innan något tolkar JSON: signaturen gäller
// exakt de byte vi skickade, inte JSON som serialiserats om.
app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const header = req.header('x-bokforing-signature') ?? ''
  const rawBody = req.body.toString('utf8')

  if (!verifySignature(rawBody, header, SECRET)) {
    return res.status(400).send('invalid signature')
  }

  const event = JSON.parse(rawBody)

  // Handskakningen: skicka tillbaka challenge överst i svaret.
  if (event.type === 'webhook.verification') {
    return res.status(200).json({ challenge: event.data.object.challenge })
  }

  // Hantera varje leverans en gång.
  if (alreadyProcessed(event.id)) return res.status(200).send('ok')
  handleEvent(event)
  return res.status(200).send('ok')
})

function verifySignature(body, header, secret) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=', 2)))
  const t = Number.parseInt(parts.t, 10)
  const v1 = parts.v1
  if (!t || !v1) return false

  // Neka leveranser äldre än fem minuter.
  if (Math.abs(Math.floor(Date.now() / 1000) - t) > 300) return false

  const expected = crypto.createHmac('sha256', secret).update(\`\${t}.\${body}\`).digest('hex')

  // Jämför på konstant tid.
  const a = Buffer.from(expected, 'hex')
  const b = Buffer.from(v1, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}`,
  },
  {
    key: 'py',
    label: 'Python',
    code: `import hashlib
import hmac
import json
import os
import time

from flask import Flask, abort, request

app = Flask(__name__)
SECRET = os.environ["WEBHOOK_SECRET"].encode("utf-8")  # whsec_...


@app.post("/webhook")
def webhook():
    raw_body = request.get_data()  # råa byte, inte tolkad JSON
    header = request.headers.get("X-Bokforing-Signature", "")

    if not verify_signature(raw_body, header, SECRET):
        abort(400, "invalid signature")

    event = json.loads(raw_body)

    # Handskakningen: skicka tillbaka challenge överst i svaret.
    if event["type"] == "webhook.verification":
        return {"challenge": event["data"]["object"]["challenge"]}, 200

    # Hantera varje leverans en gång.
    if already_processed(event["id"]):
        return "", 200
    handle_event(event)
    return "", 200


def verify_signature(body: bytes, header: str, secret: bytes) -> bool:
    parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
    try:
        t = int(parts["t"])
        v1 = parts["v1"]
    except (KeyError, ValueError):
        return False

    # Neka leveranser äldre än fem minuter.
    if abs(int(time.time()) - t) > 300:
        return False

    signed = f"{t}.".encode("utf-8") + body
    expected = hmac.new(secret, signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, v1)`,
  },
]

const feedSamples: Sample[] = [
  {
    key: 'curl',
    label: 'curl',
    code: `curl "${API_HOST}/api/events?after=$CURSOR&types=invoice.paid,period.locked&limit=100" \\
  -H "Authorization: Bearer $API_KEY"`,
  },
  {
    key: 'js',
    label: 'JavaScript',
    code: `const url = new URL('${API_HOST}/api/events')
url.searchParams.set('after', String(cursor))
url.searchParams.set('types', 'invoice.paid,period.locked')
url.searchParams.set('limit', '100')

const res = await fetch(url, {
  headers: { Authorization: \`Bearer \${process.env.API_KEY}\` },
})
const page = await res.json()
// Spara cursor från svaret och fortsätt därifrån nästa gång`,
  },
  {
    key: 'py',
    label: 'Python',
    code: `import os
import requests

res = requests.get(
    "${API_HOST}/api/events",
    params={"after": cursor, "types": "invoice.paid,period.locked", "limit": 100},
    headers={"Authorization": f"Bearer {os.environ['API_KEY']}"},
)
page = res.json()
# Spara cursor från svaret och fortsätt därifrån nästa gång`,
  },
]

export default function DocsWebhooks() {
  useHashTarget()
  return (
    <DocsLayout>
      <H1>Webhooks</H1>
      <Lead>
        Få en HMAC-signerad POST när något ändras: en faktura blir betald, ett verifikat bokförs, en period låses, en lön bokförs eller en AGI tas fram. Varje händelse levereras minst en gång, med nya försök under cirka 87 timmar.
      </Lead>
      <P>
        Har ni använt Stripes webhooks känner ni igen modellen. Ni anmäler en adress för en eller flera händelsetyper. Vi skickar varje händelse som signerad JSON, och er mottagare svarar med 2xx. Signaturen och schemat för nya försök fungerar på samma sätt. Händelsetyperna är våra egna.
      </P>

      <H2 id="livscykel">Livscykel</H2>
      <OL>
        <li>
          <B>Registrera en mottagare</B> med <C>{'POST /api/v1/companies/{companyId}/webhooks'}</C> och lista händelserna i <C>event_types</C>. Varje leverans bär en händelse, som står i <C>type</C> och i huvudet <C>X-Bokforing-Event</C>. Ändra listan senare med <C>PATCH</C>, där <C>event_types</C> ersätter den gamla. Svaret har signeringshemligheten <B>en enda gång</B>. Spara den direkt. Tappar ni den byter ni med <C>{'POST …/webhooks/{webhookId}/rotate-secret'}</C>: en ny hemlighet gäller direkt och den gamla slutar gälla, med samma id och historik.
        </li>
        <li>
          <B>Visa att ni äger adressen.</B> En ny webhook börjar som <C>{'verification_status: "pending"'}</C> och får ingenting förrän adressen klarat <A href="#verifiering">handskakningen</A>. Kör den med <C>{'POST …/webhooks/{webhookId}/verify'}</C> när er mottagare kan svara.
        </li>
        <li>
          <B>Något händer i bokföringen</B>, till exempel att en faktura markeras som betald i appen eller via API:t. En leverans läggs i kö.
        </li>
        <li>
          <B>Leveransen skickas direkt</B>, signerad med HMAC-SHA256 och med 10 sekunders timeout. Varje minut plockas det upp som inte hann skickas. Oftast tar det en sekund eller två, men det är inte garanterat. Räkna med snabbt, inte samtidigt.
        </li>
        <li>
          <B>Er mottagare kontrollerar signaturen</B>, hanterar händelsen så att en dubblett inte gör något, och svarar 2xx.
        </li>
        <li>
          <B>Misslyckade leveranser försöks igen</B> efter 1 min, 5 min, 30 min, 2 h, 12 h, 24 h och 48 h. Sju försök, cirka 87 timmar. Sedan markeras leveransen <C>dead</C>. Svarar ni HTTP 410 blir den <C>dead</C> direkt och webhooken stängs av. Det gör den också efter 7 dagar där varje leverans dött.
        </li>
      </OL>
      <CodeTabs samples={registerSamples} title="POST /companies/{companyId}/webhooks" />

      <H2 id="verifiering">Verifiering av adressen</H2>
      <P>
        Innan vi skickar händelser till en adress måste adressen visa att den vill ha dem. Det sker med en handskakning där ni skickar tillbaka en challenge. Den krävs för varje ny webhook och varje gång <C>webhook_url</C> ändras.
      </P>
      <H3>Anropet</H3>
      <P>
        Vi skickar en POST till er <C>webhook_url</C>, precis som en leverans: samma huvuden och samma <C>X-Bokforing-Signature</C>, signerad med webhookens egen hemlighet, så ni kontrollerar den som vanligt. <C>X-Bokforing-Event</C> och <C>type</C> är <C>webhook.verification</C>, och <C>data.object</C> har en slumpad challenge:
      </P>
      <CodeBlock
        label="json"
        code={`{
  "id": "5b0e8c1e-3f5a-4d0c-9d7e-2a61c1f0b9a4",
  "type": "webhook.verification",
  "api_version": "${API_VERSION}",
  "created": 1778846400,
  "data": {
    "object": {
      "webhook_id": "a8f1e4c2-3b5d-4e6f-8a90-1b2c3d4e5f60",
      "challenge": "k3JvNfQm7Zx2cW8pLr5TbY1uHs9DgE4aVq6oMn0iXtA"
    }
  },
  "previous_attributes": null
}`}
      />
      <H3>Svaret</H3>
      <P>Inom 10 sekunder och utan omdirigering svarar ni med valfri 2xx-status och JSON där <C>challenge</C> ligger överst:</P>
      <CodeBlock label="json" code={`{ "challenge": "k3JvNfQm7Zx2cW8pLr5TbY1uHs9DgE4aVq6oMn0iXtA" }`} />
      <P>
        Challengen ligger inuti anropet men ska tillbaka överst. Att skicka tillbaka hela anropet räcker inte. Vi läser upp till 4 KB av svaret och bryr oss inte om <C>Content-Type</C>. Allt annat, som annan status, timeout, omdirigering eller fel challenge, gör att försöket misslyckas och inget levereras.
      </P>
      <H3>När den körs</H3>
      <P>
        <C>{'POST /webhooks/{webhookId}/verify'}</C> kör den direkt. Klarar adressen den får ni 200 med <C>{'verification_status: "verified"'}</C>. Annars får ni <C>422 WEBHOOK_VERIFICATION_FAILED</C> med orsaken i <C>details.reason</C>. Ett anrop per webhook var tionde sekund, oftare ger <C>429</C>.
      </P>
      <P>
        Vi försöker också själva, efter 1 min, 5 min, 30 min, 2 h och 12 h och sedan en gång per dygn, 8 försök totalt för en ny eller ändrad adress. Varje försök har en ny challenge och ett nytt <C>X-Bokforing-Delivery</C>.
      </P>
      <H3>Var ni ser det</H3>
      <P>
        Varje läsning av en webhook har <C>verification_status</C>, <C>verified_at</C>, <C>verification_grace_ends_at</C>, <C>verification_attempts</C>, <C>verification_last_attempt_at</C>, <C>verification_last_error</C> och <C>verification_next_attempt_at</C>.
      </P>
      <DocTable
        stack
        head={[<C key="h">verification_status</C>, 'Levereras?', 'Betyder']}
        rows={[
          [<C key="a">verified</C>, 'Ja', 'Adressen har klarat handskakningen.'],
          [<C key="b">pending</C>, 'Nej', 'En ny adress, eller en ändrad med PATCH, som inte klarat den än. Händelser under tiden hoppas över, som för en avstängd webhook, och skickas inte senare.'],
          [<C key="c">grace_period</C>, 'Ja', <>En webhook som fanns innan verifieringen infördes (2026-09). Den får händelser fram till <C>verification_grace_ends_at</C>, 30 dagar efter införandet, medan vi försöker handskakningen varje dygn.</>],
          [<C key="d">paused</C>, 'Nej', <>Samma webhook när fristen gått ut utan att adressen klarat handskakningen. Leveranser i kö hålls inne (<C>error: endpoint_unverified</C>) och försöks igen enligt schemat. Klara handskakningen så fortsätter det.</>],
        ]}
      />
      <P>
        <C>{'POST /webhooks/{webhookId}/test'}</C> och <C>{'POST /webhook-deliveries/{deliveryId}/retry'}</C> skickar händelser, så de svarar <C>409 WEBHOOK_NOT_VERIFIED</C> för en webhook som är <C>pending</C> eller <C>paused</C>. Att ändra <C>webhook_url</C> nollställer verifieringen och avslutar en eventuell frist. Låt den nya mottagaren svara på <C>webhook.verification</C> innan ni byter.
      </P>

      <H2 id="handelser">Händelsetyper</H2>
      <P>
        De här händelserna kan skickas som webhooks. En typ som kräver extra behörighet ger <C>INSUFFICIENT_SCOPE</C> när ni registrerar eller ändrar med <C>PATCH</C>: <C>salary_run.*</C> och <C>agi.*</C> kräver <C>payroll:read</C>, <C>company_question.*</C> kräver <C>agent:read</C>.
      </P>
      {EVENT_GROUPS.map((g) => (
        <Fragment key={g.title}>
          <P>
            <B>{g.title}</B>
            {g.note && <> <em>({g.note})</em></>}
          </P>
          <UL>
            {g.events.map((e) => (
              <li key={e.type} id={`event-${e.type}`} className="scroll-mt-24">
                <C>{e.type}</C>
                {e.desc && <>: {e.desc}</>}
              </li>
            ))}
          </UL>
        </Fragment>
      ))}

      <H2 id="payload">Händelsens form</H2>
      <P>Varje leverans lägger händelsen i samma kuvert:</P>
      <CodeBlock
        label="json"
        code={`{
  "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
  "type": "invoice.paid",
  "api_version": "${API_VERSION}",
  "created": 1778846400,
  "data": {
    "object": {
      "invoice": { "id": "...", "invoice_number": "2026-0042", "total": 12500.00, ... },
      "paymentAmount": 12500.00,
      "paymentDate": "2026-05-15",
      "companyId": "..."
    }
  },
  "previous_attributes": null
}`}
      />
      <UL>
        <li>
          <C>id</C> är samma som leveransens id, som ni kan läsa med <C>{'GET /api/v1/companies/{companyId}/webhooks/{webhookId}/deliveries'}</C>.
        </li>
        <li>
          <C>api_version</C> är versionen webhooken låstes vid när den skapades. Formen på era händelser ändras inte förrän ni själva uppgraderar.
        </li>
        <li>
          <C>previous_attributes</C> är reserverat för att visa vad som ändrats, och är i dag alltid <C>null</C>.
        </li>
        <li>
          <C>data.object</C> har aldrig personnummer eller interna användar-id, på någon nivå. <C>personal_number</C>, <C>personnummer</C>, <C>deduction_personnummer_encrypted</C>, <C>deduction_personnummer_last4</C>, <C>personnummer_encrypted</C>, <C>personnummer_last4</C>, <C>user_id</C> och <C>userId</C> tas bort, även i inbäddade rader som fakturans kund och rader. Händelseflödet ger samma urval.
        </li>
      </UL>

      <H2 id="huvuden">Huvuden i anropet</H2>
      <P>Varje POST till er mottagare har de här huvudena:</P>
      <CodeBlock
        label="http"
        code={`POST /er-mottagare HTTP/1.1
Content-Type: application/json
X-Bokforing-Signature: t=1778846400,v1=2f5c...
X-Bokforing-Event: invoice.paid
X-Bokforing-Delivery: d290f1ee-6c54-4b01-90e6-d701748f0851
X-Bokforing-Api-Version: ${API_VERSION}
X-Request-Id: whdel_d290f1ee-6c54-4b01-90e6-d701748f0851`}
      />
      <P>
        <C>X-Bokforing-Delivery</C> är id:t att logga och att sortera bort våra nya försök med. Leverans sker minst en gång, så samma id kan komma mer än en gång efter ett nätverksfel. En uppspelning med retry-anropet är däremot en ny leverans med ett nytt id, som huvudet inte fångar: se <A href="#felsoka">Felsöka leveranser</A>. Namnen på huvudena är fasta och ändras inte.
      </P>

      <H2 id="signaturer">Kontrollera signaturen</H2>
      <P>
        Signaturen har formen <C>{'t=<unix-sekunder>,v1=<hex HMAC-SHA256>'}</C>. Det som signeras är <C>{'${t}.${rawBody}'}</C>. Tidsstämpeln är med så att ni kan neka gamla leveranser. Vi rekommenderar att ni nekar allt där <C>t</C> är äldre än fem minuter.
      </P>
      <P>
        Ni <B>måste</B> kontrollera signaturen på varje leverans innan ni hanterar den. Annars kan vem som helst som känner till adressen skicka falska händelser.
      </P>
      <CodeTabs samples={verifySamples} title="Mottagare som kontrollerar signaturen" />

      <H3 id="fallgropar">Vanliga fallgropar</H3>
      <UL>
        <li>
          <B>Tolkad JSON i stället för råa byte.</B> Serialiserar ni om kroppen, till exempel med <C>JSON.stringify(req.body)</C>, blir byten andra än de vi skickade och signaturen stämmer inte. Läs den råa kroppen innan ramverket tolkar den.
        </li>
        <li>
          <B>Ingen kontroll av tiden.</B> Utan att titta på <C>t</C> kan den som fångat en signerad leverans skicka den igen hur länge som helst. Fem minuter är vår rekommendation. Gå lägre om er klocka går rätt.
        </li>
        <li>
          <B>Nya försök tas för fel.</B> Ett nytt försök kommer när vi inte fick 2xx. Ett 200 som kommer för sent når oss inte i tid, och då försöker vi igen. Er mottagare ser då samma <C>X-Bokforing-Delivery</C> två gånger. Att hantera dubbletter är ert ansvar.
        </li>
        <li>
          <B>5xx för fel i er egen kod.</B> En 5xx startar hela schemat med nya försök, cirka 87 timmar. Är det en bugg som inte går över av sig själv: svara 200 och lägg felet i er egen kö. Svara 5xx bara när felet är tillfälligt.
        </li>
        <li>
          <B>Omdirigeringar följs.</B> Följer er mottagare omdirigeringar kan nya försök hamna på fel ställe. Moderna HTTP-klienter följer dem inte för POST. Kontrollera att er gör likadant.
        </li>
      </UL>

      <H2 id="flodet">Läs ikapp: händelseflödet</H2>
      <P>
        Varje händelsetyp ovan skrivs också till händelseloggen, som <C>GET /api/events</C> läser i ordning efter <C>sequence</C>. Behörigheten är <C>events:read</C>. <C>salary_run.*</C> och <C>agi.*</C> kräver också <C>payroll:read</C>, och <C>company_question.*</C> kräver <C>agent:read</C>. En nyckel utan den behörigheten ser inte de händelserna, och att ange en sådan typ i <C>types</C> ger <C>403 INSUFFICIENT_SCOPE</C>.
      </P>
      <P>
        Skicka <C>after</C> med den senaste <C>sequence</C> ni hanterat, gärna <C>types</C> kommaseparerat och <C>limit</C> upp till 100. Spara <C>cursor</C> från svaret. En mottagare som varit nere längre än schemat för nya försök, eller vars webhook pausats, läser ikapp från sin senaste cursor. En agent kan använda flödet i stället för en webhook.
      </P>
      <CodeTabs samples={feedSamples} title="GET /api/events" />
      <P>
        Raderna sparas så länge bolaget finns. Efter 30 dagar behåller en händelse id, datum, belopp, flaggor, status och koder. Namn, e-post, adresser, telefonnummer, referenser och annan text blir <C>null</C>. En rad från flödet har samma urval under <C>data</C> men inget leverans-id. Sortera därför bort dubbletter på händelsetyp och post, inte på <C>X-Bokforing-Delivery</C>.
      </P>
      <Note>
        <C>journal_entry.committed</C> skrivs till flödet i samma databastransaktion som bokför verifikatet. Raden finns exakt när verifikatet finns, även om anropet som bokförde det kraschade direkt efteråt. Leveransen läggs i kö efter det. En krasch emellan kan alltså kosta en leverans men aldrig raden i flödet, så stäm av mot flödet. Andra händelsetyper skrivs direkt efter att ändringen sparats.
      </Note>

      <H2 id="felsoka">Felsöka leveranser</H2>
      <P>
        <C>{'GET /api/v1/companies/{companyId}/webhooks/{webhookId}/deliveries'}</C> listar de senaste leveranserna. Varje rad har svarskod, svarets innehåll (upp till 4 KB, bara <C>text/plain</C> och <C>application/json</C> sparas, och i 30 dagar), felmeddelande och status: <C>pending</C>, <C>in_flight</C>, <C>delivered</C>, <C>failed</C> eller <C>dead</C>.
      </P>
      <P>
        Spela upp en leverans som är <C>dead</C> eller <C>delivered</C> igen med <C>{'POST /api/v1/webhook-deliveries/{deliveryId}/retry'}</C>. Det skapar en ny leverans som pekar på samma innehåll, och den gamla raden står kvar. Uppspelningen får nytt <C>id</C>, ny <C>X-Bokforing-Delivery</C> och ny <C>created</C> (tiden för försöket), medan <C>type</C> och <C>data.object</C> är originalets. Ingen leverans bär ett id för själva händelsen. När en leverans är 30 dagar gammal tar en nattlig körning namn och annan text ur innehållet, och efter det skickas den inte igen: anropet svarar <C>400 VALIDATION_ERROR</C> (se <A href="#lagring">Granskning och lagring</A>). Läs i stället posterna den pekar på.
      </P>
      <P>
        Att sortera bort dubbletter på <C>X-Bokforing-Delivery</C> fångar alltså inte en uppspelning, och en uppspelad <C>delivered</C>-leverans når en mottagare som redan har hanterat den. Gör i stället mottagaren tålig mot samma händelse: lägg in posten i <C>data.object</C> efter dess id, så att en andra kopia inte ändrar något, eller nyckla arbete som bara får göras en gång på <C>type</C> tillsammans med <C>data.object</C>.
      </P>
      <P>
        Vill ni skicka en testhändelse utan att ändra något på riktigt anropar ni <C>{'POST /api/v1/companies/{companyId}/webhooks/{webhookId}/test'}</C>. Då skickas en <C>webhook.test</C> med fast innehåll direkt, och resultatet syns normalt inom någon sekund. Webhooken måste vara verifierad, eller inom sin frist.
      </P>
      <P>
        När en webhook inte är <C>verified</C> säger <C>verification_last_error</C> varför senaste handskakningen misslyckades: <C>{'http_<status>'}</C>, <C>timeout</C>, <C>redirect_blocked</C>, <C>response_not_json</C>, <C>response_too_large</C>, <C>challenge_missing</C>, <C>challenge_mismatch</C>, <C>transport_error</C> eller <C>{'url_unsafe:<klass>'}</C>.
      </P>

      <H2 id="avstangning">Automatisk avstängning</H2>
      <P>
        Webhooken stängs av, med <C>active=false</C> och ett <C>disabled_reason</C>, och inga fler leveranser görs när:
      </P>
      <UL>
        <li>
          Mottagaren svarar <B>HTTP 410 Gone</B>, alltså ett tydligt ”sluta skicka”.
        </li>
        <li>
          Mottagaren svarar med en <B>omdirigering (3xx)</B>. Vi följer inte omdirigeringar, så att ingen kan leda leveranser till interna adresser. En stabil mottagare ska inte svara 3xx.
        </li>
        <li>
          Adressen <B>pekar på en privat eller intern IP</B> när leveransen ska göras.
        </li>
        <li>
          <B>Varje leverans har dött i 7 dagar</B>: inget levererades under tiden, den sista leveransen före dog inom tiden, och webhooken ändrades inte (<C>{'disabled_reason: "deliveries_dead_7_days"'}</C>). En ny adress, en ny hemlighet eller att slå på den igen startar nya 7 dagar.
        </li>
      </UL>
      <P>
        Slå på den igen med <C>{'PATCH /api/v1/companies/{companyId}/webhooks/{webhookId}'}</C> och <C>active: true</C>. Det rensar <C>disabled_at</C> och <C>disabled_reason</C>, men spelar inte upp de leveranser som dog under tiden. Dem spelar ni upp en och en med retry.
      </P>

      <H2 id="lagring">Granskning och lagring</H2>
      <P>
        Leveransraderna är behandlingshistorik enligt BFNAR 2013:2 kap 8 §. När de nått ett slutläge, <C>delivered</C> eller <C>dead</C>, går de inte att ändra, så det syns vem som fick veta vad och när. Själva räkenskapsinformationen, som verifikatet, fakturan och AGI-filen, ligger för sig och har sin egen lagring enligt BFL 7 kap. Leveransraderna är inte räkenskapsinformation.
      </P>
      <P>
        En rad ändras bara på ett sätt, samma som en händelse i flödet: 30 dagar efter att leveransen lades i kö behåller innehållet sina id, datum, belopp, flaggor, statusar och koder, medan namn, e-post- och postadresser, telefonnummer, referenser och annan text blir <C>null</C>. Mottagarens svar tas bort. Händelsetypen, statusen, försöken, svarskoden och felet står kvar, och retry skickar inte en sådan leverans igen.
      </P>
      <P>
        Leveransrader för bokföringshändelser (<C>journal_entry.*</C>, <C>period.*</C>, <C>salary_run.booked</C>, <C>agi.generated</C>, <C>invoice.paid</C> och <C>supplier_invoice.paid</C>) sparar vi i 7 år. Det är ett eget val för att få ett spår som håller lika länge som underlaget. <B>Lagen kräver det inte för leveranserna.</B> Kravet i BFL 7 kap 1 § gäller verifikatet, fakturan och AGI-filen. Era egna krav på lagring gäller på samma sätt det underlag ni tar emot och de kopior ni sparar, inte leveransernas metadata.
      </P>
      <P>
        Tar ni bort en webhook finns leveranshistoriken kvar. Se också guiden <A href="/docs/api/guider/webhooks">Sätt upp webhooks</A> och <A href="/docs/api/reference/webhooks">alla webhook-endpoints</A>.
      </P>
    </DocsLayout>
  )
}
