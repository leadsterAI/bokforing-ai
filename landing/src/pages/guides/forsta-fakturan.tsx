// /docs/api/guider/forsta-fakturan: the quickstart, from the first call to a paid invoice. Facts
// from the app's own code: the companies, customers and invoices routes, dry-run (and the writes
// that refuse it), send and mark-paid, VIES on commit (10 s timeout) and the F-skatt note on the PDF.
import type { ReactNode } from 'react'
import { H2, P, C, B, A, UL, CodeBlock, CodeTabs, API_BASE, type Sample } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

type Step = { t: string; text: ReactNode; samples: Sample[]; response?: { label: string; code: string }; after?: ReactNode }

const COMPANIES = `{
  "data": [
    {
      "id": "8fd5b1f4-...",
      "name": "Exempelbolaget AB",
      "org_number": "556677-8899",
      "entity_type": "aktiebolag",
      "role": "owner",
      "created_at": "2026-01-04T08:00:00Z"
    }
  ],
  "meta": { "request_id": "req_...", "api_version": "2026-05-12", "next_cursor": null }
}`

const CUSTOMER_PREVIEW = `{
  "data": {
    "dry_run": true,
    "preview": {
      "id": null,
      "name": "Exempel AB",
      "customer_type": "swedish_business",
      "email": "ekonomi@exempel.test",
      "org_number": "556677-8899",
      "default_payment_terms": 30,
      "created_at": null
    }
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const SENT = `{
  "data": {
    "id": "0e9c...",
    "invoice_number": "2026-0042",
    "status": "sent",
    "total": 12000,
    "sent_to": "ekonomi@exempel.test",
    "journal_entry_id": "7b3a..."
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const STEPS: Step[] = [
  {
    t: 'Hämta bolagets id',
    text: <>Anropet visar att nyckeln fungerar och ger <C>id</C> för varje bolag som nyckelns användare når, med en skarp nyckel och med en testnyckel. Spara bolagets <C>id</C> som <C>COMPANY_ID</C>. JavaScript och Python bygger vidare på hjälpfunktionen härifrån.</>,
    response: { label: 'Svar, förkortat', code: COMPANIES },
    samples: [
      {
        key: 'curl',
        label: 'curl',
        code: `curl ${API_BASE}/companies \\
  -H "Authorization: Bearer $API_KEY"`,
      },
      {
        key: 'js',
        label: 'JavaScript',
        code: `const BASE = '${API_BASE}'
const API_KEY = process.env.API_KEY

async function api(method, path, body, idempotencyKey) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      Authorization: \`Bearer \${API_KEY}\`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  return res.json()
}

const { data: companies } = await api('GET', '/companies')
const companyId = companies[0].id`,
      },
      {
        key: 'py',
        label: 'Python',
        code: `import os
import uuid
import requests

BASE = "${API_BASE}"
HEADERS = {"Authorization": f"Bearer {os.environ['API_KEY']}"}

def api(method, path, body=None, idempotency_key=None):
    headers = dict(HEADERS)
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    return requests.request(method, BASE + path, headers=headers, json=body).json()

companies = api("GET", "/companies")["data"]
company_id = companies[0]["id"]`,
      },
    ],
  },
  {
    t: 'Skapa en kund, först som dry-run',
    text: <>De flesta skrivningar tar <C>?dry_run=true</C>: svaret visar det som skulle sparas, utan att något sparas. Inte alla: importer, låsning, stängning och bokslut av räkenskapsår, <C>match-invoice</C>, <C>generate-agi</C> och uppladdning av dokument kan inte provköras, och de nekar flaggan med <C>400 VALIDATION_ERROR</C>. Låt en agent prova sina uppgifter på det här sättet innan något händer på riktigt.</>,
    response: { label: 'Svar på dry-run', code: CUSTOMER_PREVIEW },
    after: <>Svaret har huvudet <C>X-Dry-Run: true</C>, och ingen rad sparas. Kunden ligger under <C>data.preview</C>, och <C>data.dry_run: true</C> låter en agent se att det är en förhandsvisning utan att läsa huvudena. Med en skarp nyckel och utan <C>?dry_run=true</C> sparas kunden: då försvinner <C>dry_run</C> och <C>preview</C>, och kunden kommer direkt under <C>data</C> med ett riktigt <C>id</C> och <C>created_at</C>. Spara <C>data.id</C> som <C>CUSTOMER_ID</C>. En testnyckel kör alltid som dry-run, så med den får ni förhandsvisningen varje gång och <C>id</C> förblir <C>null</C>. Därför behöver guiden en skarp nyckel.</>,
    samples: [
      {
        key: 'curl',
        label: 'curl',
        code: `curl "${API_BASE}/companies/$COMPANY_ID/customers?dry_run=true" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Exempel AB",
    "customer_type": "swedish_business",
    "email": "ekonomi@exempel.test",
    "org_number": "556677-8899",
    "default_payment_terms": 30
  }'`,
      },
      {
        key: 'js',
        label: 'JavaScript',
        code: `const customer = {
  name: 'Exempel AB',
  customer_type: 'swedish_business',
  email: 'ekonomi@exempel.test',
  org_number: '556677-8899',
  default_payment_terms: 30,
}

// Provkör först: data.dry_run är true och data.preview visar kunden
const preview = await api('POST', \`/companies/\${companyId}/customers?dry_run=true\`, customer, crypto.randomUUID())

// Spara på riktigt
const { data: saved } = await api('POST', \`/companies/\${companyId}/customers\`, customer, crypto.randomUUID())
const customerId = saved.id`,
      },
      {
        key: 'py',
        label: 'Python',
        code: `customer = {
    "name": "Exempel AB",
    "customer_type": "swedish_business",
    "email": "ekonomi@exempel.test",
    "org_number": "556677-8899",
    "default_payment_terms": 30,
}

# Provkör först: data.dry_run är True och data.preview visar kunden
preview = api("POST", f"/companies/{company_id}/customers?dry_run=true", customer, str(uuid.uuid4()))

# Spara på riktigt
saved = api("POST", f"/companies/{company_id}/customers", customer, str(uuid.uuid4()))["data"]
customer_id = saved["id"]`,
      },
    ],
  },
  {
    t: 'Gör ett fakturautkast',
    text: <>Fakturan får sin moms efter kundens typ (företag i Sverige, företag i ett annat EU-land eller privatperson), och varje rad kan ha sin egen momssats med <C>vat_rate</C>. Det här är det minsta som behövs:</>,
    after: <>Ett nytt utkast har <C>invoice_number: null</C>. Numret i serien sätts först när fakturan skickas, för serien ska vara obruten och bara innehålla fakturor som faktiskt har gått iväg, så ett utkast som slängs får inte ta ett nummer. Svaret har momsraderna och summorna uträknade. Något verifikat finns inte än, för ett utkast bokförs inte. Ange <C>delivery_date</C> när leveransen skedde ett annat datum än fakturadatumet.</>,
    samples: [
      {
        key: 'curl',
        label: 'curl',
        code: `curl "${API_BASE}/companies/$COMPANY_ID/invoices" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "customer_id": "'$CUSTOMER_ID'",
    "invoice_date": "2026-05-15",
    "due_date": "2026-06-14",
    "delivery_date": "2026-05-15",
    "currency": "SEK",
    "items": [
      { "description": "Konsultation, maj 2026", "quantity": 8, "unit": "tim", "unit_price": 1200, "vat_rate": 25 }
    ]
  }'`,
      },
      {
        key: 'js',
        label: 'JavaScript',
        code: `const { data: invoice } = await api('POST', \`/companies/\${companyId}/invoices\`, {
  customer_id: customerId,
  invoice_date: '2026-05-15',
  due_date: '2026-06-14',
  delivery_date: '2026-05-15',
  currency: 'SEK',
  items: [
    { description: 'Konsultation, maj 2026', quantity: 8, unit: 'tim', unit_price: 1200, vat_rate: 25 },
  ],
}, crypto.randomUUID())

console.log(invoice.status, invoice.total) // "draft" 12000`,
      },
      {
        key: 'py',
        label: 'Python',
        code: `invoice = api("POST", f"/companies/{company_id}/invoices", {
    "customer_id": customer_id,
    "invoice_date": "2026-05-15",
    "due_date": "2026-06-14",
    "delivery_date": "2026-05-15",
    "currency": "SEK",
    "items": [
        {"description": "Konsultation, maj 2026", "quantity": 8, "unit": "tim", "unit_price": 1200, "vat_rate": 25},
    ],
}, str(uuid.uuid4()))["data"]

print(invoice["status"], invoice["total"])  # draft 12000`,
      },
    ],
  },
  {
    t: 'Skicka fakturan',
    text: <>Nu får fakturan sitt nummer, bokförs och mejlas till kunden med PDF. Skapa nyckeln en gång och använd samma vid varje nytt försök, så skickas fakturan aldrig två gånger.</>,
    response: { label: 'Svar', code: SENT },
    after: <>Svaret har fakturans nummer och id:t för verifikatet som bokfördes. Använd <C>data.invoice_number</C> och <C>data.journal_entry_id</C> som hänvisning till bokföringen. Gick något efter utskicket snett finns <C>data.warnings</C>, till exempel <C>PDF_JOURNAL_LINK_FAILED</C>. Fakturan är ändå skickad och bokförd.</>,
    samples: [
      {
        key: 'curl',
        label: 'curl',
        code: `SEND_KEY=$(uuidgen)
curl -X POST "${API_BASE}/companies/$COMPANY_ID/invoices/$INVOICE_ID/send" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $SEND_KEY"`,
      },
      {
        key: 'js',
        label: 'JavaScript',
        code: `const sendKey = crypto.randomUUID() // samma nyckel vid varje nytt försök
const { data: sent } = await api('POST', \`/companies/\${companyId}/invoices/\${invoice.id}/send\`, undefined, sendKey)

console.log(sent.invoice_number, sent.journal_entry_id)`,
      },
      {
        key: 'py',
        label: 'Python',
        code: `send_key = str(uuid.uuid4())  # samma nyckel vid varje nytt försök
sent = api("POST", f"/companies/{company_id}/invoices/{invoice['id']}/send", None, send_key)["data"]

print(sent["invoice_number"], sent["journal_entry_id"])`,
      },
    ],
  },
  {
    t: 'Markera den som betald',
    text: <>När kunden betalar markerar ni fakturan som betald. Betalningen bokförs, debet bolagets huvudsakliga bankkonto och kredit 1510 kundfordringar, och kopplas till fakturan. Det finns inget fält för belopp: utan andra uppgifter bokförs hela det som är kvar att betala (<C>remaining_amount</C>). För en delbetalning skickar ni egna <C>lines</C>, minst två rader som går jämnt ut.</>,
    samples: [
      {
        key: 'curl',
        label: 'curl',
        code: `curl -X POST "${API_BASE}/companies/$COMPANY_ID/invoices/$INVOICE_ID/mark-paid" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "payment_date": "2026-05-22" }'`,
      },
      {
        key: 'js',
        label: 'JavaScript',
        code: `await api('POST', \`/companies/\${companyId}/invoices/\${invoice.id}/mark-paid\`, {
  payment_date: '2026-05-22',
}, crypto.randomUUID())`,
      },
      {
        key: 'py',
        label: 'Python',
        code: `api("POST", f"/companies/{company_id}/invoices/{invoice['id']}/mark-paid", {
    "payment_date": "2026-05-22",
}, str(uuid.uuid4()))`,
      },
    ],
  },
]

export default function QuickstartGuide() {
  return (
    <>
      <P>
        Guiden tar er från det första anropet till en betald faktura: hämta bolaget, skapa en kund, gör ett utkast, skicka fakturan och markera den som betald. Varje steg finns som curl, JavaScript och Python.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <P>
        Kör hela guiden med en skarp nyckel med behörigheterna <C>companies:read</C>, <C>customers:write</C>, <C>invoices:draft</C> och <C>invoices:write</C>. En testnyckel sparar inget och ger därför inga id att bygga vidare på.
      </P>

      {STEPS.map((s, i) => (
        <section key={s.t}>
          <H2 id={`steg-${i + 1}`}>
            {i + 1}. {s.t}
          </H2>
          <P>{s.text}</P>
          <CodeTabs samples={s.samples} />
          {s.response && <CodeBlock label={s.response.label} code={s.response.code} />}
          {s.after && <P>{s.after}</P>}
        </section>
      ))}

      <H2 id="vad-som-hande">Vad som hände</H2>
      <P>
        Ni skapade en kund, gjorde ett utkast med en rad, bokförde verifikatet när fakturan skickades, mejlade PDF:en och registrerade betalningen. Det är fem anrop som gör något, att lista bolagen, skapa kunden, skapa fakturan, skicka den och markera den betald, plus dry-run i steg 2 om ni körde den. Bokföringen väljer BAS-konton, numrerar verifikaten, kontrollerar att perioden är öppen, skriver loggen och gör PDF:en. Kör anropen som gör något med en skarp nyckel. En testnyckel kan kontrollera anropens form med dry-run först, men sparar aldrig något och kan därför inte föra id:n vidare till nästa steg.
      </P>
      <P>
        PDF:en som kunden fick har allt som mervärdesskattelagen kräver på en faktura: underlaget för varje momssats (en rad per sats när fakturan har flera), säljarens organisationsnummer, ett löpnummer, momssatsen på varje rad och dagen för leveransen. Skicka <C>delivery_date</C> när varan eller tjänsten levererades ett annat datum än fakturadatumet.
      </P>
      <P>
        Godkänd för F-skatt ska stå på varje faktura från en säljare som har F-skatt. Köparen ser på den om skatt ska dras av på betalningen, och saknas den kan ansvaret flyttas till köparen. För e-fakturor till offentlig sektor via Peppol stoppas fakturan i kontrollen. PDF:en tar med texten när bolagets <C>f_skatt</C> är satt. Håll den i takt med vad Skatteverket har registrerat, med <C>PATCH /settings/tax-profile</C> och <C>{'{ "f_skatt": true }'}</C> (behörigheten <C>companies:write</C>) eller i inställningarna i appen. Är flaggan av fast bolaget har F-skatt blir fakturorna felaktiga, inte bara utan en valfri rad.
      </P>
      <P>
        Summorna i JSON-svaret (<C>subtotal</C>, <C>vat_amount</C> och <C>total</C>) finns för er integration. Det som gäller är fakturan, alltså PDF:en.
      </P>

      <H2 id="nasta-steg">Nästa steg</H2>
      <UL>
        <li>
          <A href={apiGuideHref('webhooks')}>Prenumerera på händelser</A>: få veta när en faktura betalas, i stället för att fråga.
        </li>
        <li>
          <A href={apiGuideHref('banktransaktioner')}>Läs in banktransaktioner</A>: skicka in camt.053 eller CSV och kontera raderna.
        </li>
        <li>
          <A href={apiGuideHref('moms')}>Räkna fram momsen</A>: momsdeklarationens rutor och inlämningen hos Skatteverket.
        </li>
        <li>
          <A href="/docs/api/reference/invoices">Referensen för kundfakturor</A>: alla anrop och alla valfria fält.
        </li>
      </UL>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>En nyckel för varje handling.</B> Nyckeln är en sträng som vi inte tolkar. UUID rekommenderas, men alla unika värden fungerar. Skapa en ny för varje handling och använd samma vid varje nytt försök med just den, aldrig vid ett nytt försök med något annat. Samma nyckel med ett annat innehåll nekas med <C>IDEMPOTENCY_KEY_REUSE</C>.
        </li>
        <li>
          <B>Testnycklar skickar och bokför aldrig.</B> En testnyckel provkör bara: varje skrivning blir dry-run, så <C>/send</C> mejlar aldrig kunden, tar inget fakturanummer och bokför inget verifikat. Den når samma riktiga bolag som en skarp nyckel, inte ett eget testbolag, så använd en skarp nyckel för att verkligen skicka en faktura.
        </li>
        <li>
          <B>Låsta perioder stoppar skrivningar.</B> En faktura med <C>invoice_date</C> i ett låst räkenskapsår nekas med <C>PERIOD_LOCKED</C> (400). Kontrollera med <C>GET /fiscal-periods</C> innan ni bakdaterar.
        </li>
        <li>
          <B>Momsnumret kontrolleras i VIES när kunden sparas.</B> Det görs bara när ni skapar en kund av typen <C>eu_business</C> med <C>vat_number</C>, aldrig för en svensk kund som den ovan. Dry-run hoppar över kontrollen, och det riktiga anropet väntar på VIES i upp till 10 sekunder. Det finns inget eget anrop för att kontrollera numret i förväg, så låt dry-run kontrollera resten av uppgifterna först.
        </li>
      </UL>
    </>
  )
}
