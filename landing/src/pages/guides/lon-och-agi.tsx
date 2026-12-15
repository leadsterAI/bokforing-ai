// /docs/api/guider/lon-och-agi: one salary run from draft to booked, then the AGI XML. Facts from
// the app's own code: the salary-run routes and their errors, the 2026 payroll config (avgifter,
// the 67 tier, the youth rate and its cap), the booking accounts, the AGI reporting period (the
// payout month) and the deviation window.
import { H2, P, C, B, A, UL, CodeBlock, DocTable, Note, API_BASE } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

const create = `curl "${API_BASE}/companies/$COMPANY_ID/salary-runs" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "period_year": 2026,
    "period_month": 5,
    "payment_date": "2026-05-25",
    "voucher_series": "L"
  }'`

const created = `{
  "data": {
    "id": "8d0e5a77-...",
    "status": "draft",
    "period_year": 2026,
    "period_month": 5,
    "payment_date": "2026-05-25",
    "voucher_series": "L",
    "total_gross": 0,
    "total_tax": 0,
    "total_net": 0,
    "total_avgifter": 0,
    "total_employer_cost": 0
  }
}`

const attach = `curl "${API_BASE}/companies/$COMPANY_ID/salary-runs/$RUN_ID/employees" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "employee_id": "'$EMPLOYEE_ID'" }'`

const step = (path: string) => `curl -X POST "${API_BASE}/companies/$COMPANY_ID/salary-runs/$RUN_ID/${path}" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)"`

const calculated = `{
  "data": {
    "id": "8d0e5a77-...",
    "status": "review",
    "period_year": 2026,
    "period_month": 5,
    "total_gross":         72000.00,
    "total_tax":           20140.00,
    "total_net":           51860.00,
    "total_avgifter":      22622.40,
    "total_employer_cost": 94622.40,
    "warnings": []
  }
}`

const booked = `{
  "data": {
    "id": "8d0e5a77-...",
    "status": "booked",
    "booked_at": "2026-05-26T09:15:00Z",
    "salary_entry_id": "e41c...",
    "avgifter_entry_id": "f07a...",
    "vacation_entry_id": "1b9d...",
    "pension_entry_id": null,
    "entry_ids": ["e41c...", "f07a...", "1b9d..."]
  },
  "meta": { "request_id": "req_...", "api_version": "2026-05-12" }
}`

const agi = `{
  "data": {
    "agi_declaration_id": "5c2f...",
    "period_year": 2026,
    "period_month": 5,
    "employee_count": 2,
    "is_correction": false,
    "totals": {
      "totalTax": 20140.00,
      "totalAvgifterBasis": 72000.00,
      "totalAvgifterAmount": 22622.40,
      "avgifterByCategory": { "standard": { "basis": 72000.00, "amount": 22622.40 } }
    },
    "xml": "<?xml version=\\"1.0\\" encoding=\\"UTF-8\\"?><Skatteverket omrade=\\"Arbetsgivardeklaration\\">...</Skatteverket>",
    "xml_filename": "AGI_5566778899_202605.xml"
  }
}`

const deviationWindow = `{
  "period_year": 2026,
  "period_month": 9,
  "payment_date": "2026-09-25",
  "deviation_period_start": "2026-08-01",
  "deviation_period_end": "2026-08-31"
}`

const states = `draft ──calculate──► review ──approve──► approved ──mark-paid──► paid ──book──► booked ──generate-agi──► AGI-XML`

export default function SalaryGuide() {
  return (
    <>
      <P>
        Guiden tar en lönekörning från utkast till bokförd och tar sedan fram arbetsgivardeklarationen på individnivå (AGI) som XML, som en person lämnar in hos Skatteverket. Det är fem statusbyten, och vart och ett tål omförsök och kan provas med dry-run. Att ta fram AGI tål omförsök men har ingen dry-run.
      </P>
      <P>
        Den hör ihop med <A href="/docs/api/reference/salary-runs">referensen för lönekörningar</A>. Hela flödet går att köra via API:t: skapa körningen, lägg till de anställda (<C>POST /salary-runs/{'{id}'}/employees</C>), lägg till egna rader vid behov, räkna, attestera, markera betald, bokför och ta fram AGI. Resultatet per anställd läser ni med <C>GET /salary-runs/{'{id}'}/employees</C>, och <C>GET /salary-runs/{'{id}'}/employees/{'{employeeId}'}</C> ger lönebeskedet med raderna och uträkningen steg för steg. Lönebeskedet som PDF hämtar ni på <C>GET /salary-runs/{'{id}'}/payslips/{'{employeeId}'}/pdf</C>.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <UL>
        <li>
          En skarp nyckel med <C>payroll:read</C> och <C>payroll:write</C>. Varje statusbyte kräver <C>payroll:write</C>. En testnyckel kan bara förhandsgranska: skrivningar med dry-run körs som dry-run, och en skrivning utan dry-run svarar <C>403 TEST_KEY_WRITE_BLOCKED</C>, så flödet går inte att köra hela vägen med en.
        </li>
        <li>
          Minst en anställd med lönefälten ifyllda: <C>monthly_salary</C> eller <C>hourly_rate</C>, <C>tax_table_number</C>, <C>tax_column</C> och <C>f_skatt_status</C>. <C>GET /employees</C> visar personnumret maskerat, och bara <C>GET /employees/{'{id}'}</C> visar hela, när någon med avsikt öppnar en anställd. Hur de anställda kommer in står i guiden <A href={apiGuideHref('lonekund')}>Ta in en lönekund</A>.
        </li>
        <li>Ett öppet räkenskapsår som omfattar utbetalningsdagen.</li>
      </UL>

      <H2 id="steg-1">1. Skapa lönekörningen</H2>
      <P>
        <C>POST /salary-runs</C> öppnar en tom körning med status <C>draft</C>. Den tar bara perioden och betalningen: <C>period_year</C>, <C>period_month</C> och <C>payment_date</C>, och om ni vill <C>voucher_series</C> och <C>notes</C>.
      </P>
      <CodeBlock label="Majlönen" code={create} />
      <CodeBlock label="Svar" code={created} />
      <P>
        Lägg sedan till varje anställd med <C>POST /salary-runs/{'{id}'}/employees</C> innan ni räknar, med <C>employee_id</C> och för den som har timlön även <C>hours_worked</C>. Då kopieras den anställdes lönevillkor till körningen och grundlönen läggs in som en rad. Engångsposter som en bonus, ett avdrag eller ett utlägg lägger ni till med <C>POST /salary-runs/{'{id}'}/employees/{'{employeeId}'}/lines</C> medan körningen är ett utkast. En ändrad rad räknar aldrig om skatten, så räkna alltid efteråt.
      </P>
      <CodeBlock label="Lägg till en anställd" code={attach} />
      <P>Summorna står på 0 tills ni har räknat.</P>

      <H2 id="steg-2">2. Räkna</H2>
      <P>
        <C>POST /salary-runs/{'{id}'}/calculate</C> kör hela uträkningen: skattetabellen för varje anställd, arbetsgivaravgifterna, förmåner, semesterlöneskuld, OB-tillägg och traktamente. Avgiften 2026 är 31,42 procent, med tre undantag efter ålder som uträkningen tar ur personnumret:
      </P>
      <UL>
        <li>
          Den som vid årets ingång har fyllt 67, alltså född 1958 eller tidigare, betalar bara ålderspensionsavgiften, 10,21 procent. Den som fyller 67 under 2026 räknas med full avgift hela året.
        </li>
        <li>
          Den som vid årets ingång har fyllt 18 men inte 23, alltså född 2003 till 2007, ger 20,81 procent på lönen upp till 25,000 kr i månaden och full avgift på resten. Det gäller lön som betalas ut från 1 april 2026 till och med september 2027.
        </li>
        <li>Den som är född 1937 eller tidigare ger ingen avgift alls.</li>
      </UL>
      <CodeBlock label="Räkna" code={step('calculate')} />
      <P>Statusen går från <C>draft</C> till <C>review</C>:</P>
      <CodeBlock label="Svar" code={calculated} />
      <P>
        Under <C>warnings</C> står sådant som inte stoppar körningen: att skattetabellen inte gick att hämta från Skatteverket och en reserv användes, att en sjukperiod passerar dag 8 (läkarintyg) eller dag 15 (Försäkringskassan), eller att en anställds F-skatt inte är kontrollerad. Körningen går ändå vidare till <C>review</C>. Siffrorna per anställd finns inte i svaret, utan i körningens detaljer och i lönejournalen.
      </P>
      <P>
        <C>review</C> är ett mjukt stopp. Uträkningen är klar men ingenting är bokfört, och det är här en person granskar.
      </P>

      <H2 id="steg-3">3. Attestera</H2>
      <P>
        <C>POST /salary-runs/{'{id}'}/approve</C> kontrollerar körningen och låser den inför betalningen. <C>PATCH</C> fungerar bara på ett utkast (<C>SALARY_RUN_PATCH_NOT_DRAFT</C>), så en körning som har lämnat <C>draft</C> går inte att ändra. <C>POST /salary-runs/{'{id}'}/unapprove</C> tar en attesterad körning tillbaka till <C>review</C>, och <C>POST /salary-runs/{'{id}'}/revert</C> en körning i <C>review</C> tillbaka till <C>draft</C>. En bokförd körning rättas med <C>POST /salary-runs/{'{id}'}/correct</C>, som först gör en storno och sedan en rättelsekörning.
      </P>
      <CodeBlock label="Attestera" code={step('approve')} />
      <P>
        Svaret har <C>status: "approved"</C> och en lista <C>warnings</C>. Alla anställda på körningen kontrolleras, och alla fel kommer på en gång, inte bara det första:
      </P>
      <UL>
        <li>bankuppgifterna, <C>clearing_number</C> och <C>bank_account_number</C>, som utbetalningen kräver,</li>
        <li>att uträkningen finns (<C>calculation_breakdown</C>), alltså att körningen har räknats.</li>
      </UL>
      <P>
        En anställd utan e-post ger bara en varning, eftersom lönebeskedet då inte kan skickas av sig självt. Fel ger <C>SALARY_RUN_APPROVE_VALIDATION_FAILED</C> med hela listan <C>issues</C>, och eventuella <C>warnings</C>, i <C>details</C>. En körning som inte står i <C>review</C> ger <C>SALARY_RUN_APPROVE_NOT_REVIEW</C>.
      </P>

      <H2 id="steg-4">4. Betala och markera betald</H2>
      <P>
        Betalfilen kommer också från API:t. <C>POST /salary-runs/{'{id}'}/payment-file</C> med <C>{'{ "format": "pain001" }'}</C>, eller <C>"bg_lb"</C>, ger filen i svaret som <C>data.content</C> med <C>data.filename</C>, antalet anställda, summan, <C>data.paying_account</C> och eventuella varningar. Utan <C>format</C> används bolagets <C>preferred_payment_format</C>, som är pain.001 om ingen har ändrat det. Välj hellre pain.001, eftersom bankerna avvecklar Bankgirots LB under 2026.
      </P>
      <P>
        En pain.001 betalar från kontot som lönen bokförs på: för en bokförd körning kontot som verifikatet krediterar, annars bolagets huvudsakliga bankkonto, som bokföringen sedan krediterar. Det kräver kontots IBAN och BIC, för LB bankgironumret, och varje anställds clearing- och kontonummer, och körningen ska vara attesterad. Spara innehållet som en fil och ladda upp den i bankens filtjänst. Att ta fram filen ändrar inte körningens status. Prova med dry-run först, så ser ni filen utan att körningen märks.
      </P>
      <P>När banken har betalat ut säger ni till:</P>
      <CodeBlock label="Markera betald" code={step('mark-paid')} />
      <P>
        Steget registrerar betalningen men bokför ingenting, det gör nästa steg. Uppdelningen är med avsikt: <C>mark-paid</C> ger er ett ställe att bekräfta att pengarna har gått iväg innan huvudboken skrivs. Anropet behöver ingen body. <C>paid_at</C> sätts av servern till tiden för anropet, och API:t tar inte emot ett eget datum, så att verifikationskedjan håller. En körning vars <C>payment_date</C> ligger efter i dag behöver <C>{'{ "confirm_payment_date_ahead": true }'}</C> här och när ni bokför, annars blir svaret <C>422 SALARY_RUN_PAYMENT_DATE_AHEAD_UNCONFIRMED</C>.
      </P>

      <H2 id="steg-5">5. Bokför</H2>
      <P>
        <C>POST /salary-runs/{'{id}'}/book</C> är steget som skriver i huvudboken. Det bokför ett till fyra verifikat, och inget alls för en nollkörning: lönen, arbetsgivaravgifterna när körningen har sådana, semesterlöneskulden och pensionen vid löneväxling. Alla kontrolleras innan det första bokförs.
      </P>
      <DocTable
        stack
        head={['Verifikat', 'Debet', 'Kredit']}
        rows={[
          ['Lön', '7210, 7010, 7220 eller 7240 (tjänstemän, kollektivanställda, företagsledare, styrelsearvoden), efter anställningsform och personalkategori', '2710 personalskatt, och bolagets bankkonto (1930 om det aldrig har ändrats)'],
          ['Arbetsgivaravgifter', '7510, på öret', '2731 i hela kronor, det Skatteverket räknar fram och drar, och 3740 för öresutjämningen'],
          ['Semesterlöneskuld', '7290 eller 7090, och 7519 för avgifterna', '2920 och 2940'],
          ['Löneväxling', '7410, och 7533 för den särskilda löneskatten', '2740 och 2514. Pensionen är löneväxlingen × 1,058'],
        ]}
      />
      <P>
        2731 är skulden för arbetsgivaravgifterna. Den bokförs när lönen bokförs och nollas mot 1930 när Skatteverket har dragit betalningen.
      </P>
      <CodeBlock label="Bokför" code={step('book')} />
      <CodeBlock label="Svar" code={booked} />
      <P>
        Stoppas bokföringen redan i kontrollen, till exempel för att perioden låstes medan ni väntade på banken, bokförs ingenting. Statusen står kvar på <C>paid</C>, och svaret har felkoden <C>PERIOD_LOCKED</C> med perioden. Avbryts den av ett tillfälligt fel mitt i, anropa <C>book</C> igen: den tar över verifikaten som redan är bokförda i stället för att bokföra dem en gång till.
      </P>

      <H2 id="steg-6">6. Ta fram AGI</H2>
      <P>
        <C>POST /salary-runs/{'{id}'}/generate-agi</C> tar fram arbetsgivardeklarationen på individnivå. Den lämnas varje månad, och XML:en kommer i JSON-svaret. Något eget anrop för filen finns inte.
      </P>
      <CodeBlock label="Ta fram AGI" code={step('generate-agi')} />
      <CodeBlock label="Svar" code={agi} />
      <P>
        Spara XML:en som en fil och ladda upp den hos Skatteverket under Arbetsgivardeklaration på Mina sidor. Filen tas emot som den är, och ingenting behöver skrivas av. Att lämna in direkt kräver BankID och görs genom kopplingen till Skatteverket i appen, inte via REST.
      </P>
      <P>
        Att ta fram XML:en sätter <C>agi_generated_at</C> på körningen och skickar händelsen <C>agi.generated</C>. Ett nytt anrop för samma period skriver över XML:en och markerar den som rättelse (<C>is_correction: true</C>), ända tills den är inlämnad. Därefter får ni tillbaka den inlämnade filen och ingenting skrivs om. Det finns inget anrop för att spara Skatteverkets kvittensnummer på körningen, så håll reda på det i ert eget system.
      </P>
      <Note>
        AGI redovisas för månaden då lönen betalas ut, inte för månaden den gäller. En körning för augusti som betalas ut den 25 september hör till AGI för september. API:t tar perioden ur <C>payment_date</C>.
      </Note>

      <H2 id="avvikelseperiod">Avvikelser från förra månaden</H2>
      <P>
        De flesta svenska löner betalar den fasta lönen för innevarande månad och tar avvikelserna från månaden före: sjukdom, vård av barn, föräldraledighet, tjänstledighet, arbetade timmar för timanställda och OB. Månaden är ju inte slut när lönen betalas. Körningen har det fönstret i <C>deviation_period_start</C> och <C>deviation_period_end</C>. Uträkningen läser <C>salary_absence_days</C> och <C>salary_worked_days</C> därifrån, och frånvarouppgifterna i AGI följer samma fönster.
      </P>
      <UL>
        <li>
          <B>För hela bolaget:</B> <C>salary_deviation_period</C> i bolagets löneinställningar, <C>same_month</C> om inget annat valts och <C>previous_month</C> för upplägget ovan. Ställ in det en gång, före den första körningen. Appen, MCP-verktyget och <C>POST /salary-runs</C> använder det när inga datum skickas.
        </li>
        <li>
          <B>För en körning:</B> skicka både <C>deviation_period_start</C> och <C>deviation_period_end</C> (datum, högst 62 dagar) med <C>POST /salary-runs</C>. Datum ni skickar går före inställningen.
        </li>
      </UL>
      <CodeBlock label="Septemberlön med augustis avvikelser" code={deviationWindow} />
      <P>
        Registrera frånvaron på de dagar den inträffade (<C>PUT /employees/{'{id}'}/absence</C> med de riktiga dagarna i augusti), så tar septemberkörningen med den. Fönstret sparas på körningen, så en ändrad inställning flyttar aldrig en körning som redan är räknad. Ett fönster som överlappar en annan aktiv körning nekas med <C>409 SALARY_RUN_DEVIATION_PERIOD_OVERLAP</C>, eftersom samma sjukdag annars skulle dras två gånger. Bara det ena datumet, ett fönster som går baklänges eller ett som är för långt nekas med <C>400 SALARY_RUN_DEVIATION_PERIOD_INVALID</C>. Det enda fönster baklänges som tas emot är det tomma, som börjar dagen efter att det slutar: då läser körningen inga avvikelser alls.
      </P>

      <P>
        En dag som blir känd först när dess körning är betald eller dess AGI inlämnad, som en sjukdag som rapporteras sent, registrerar ni på sitt riktiga datum med <C>carried_to_run_id</C> satt till nästa vanliga körning som varken är betald eller deklarerad, ett utkast där den anställda finns med. Den körningen drar dagen och dess AGI har frånvarouppgiften. Den betalda körningen rättas inte för den.
      </P>

      <H2 id="statusarna">Statusarna i ordning</H2>
      <CodeBlock code={states} />
      <P>
        Varje statusbyte tål omförsök med samma <C>Idempotency-Key</C>. Ett omförsök av ett byte som redan är gjort ger samma svar med <C>Idempotent-Replayed: true</C>. Ett byte som misslyckas flyttar inte statusen, så rätta felet och försök igen.
      </P>

      <H2 id="formaner">Förmåner</H2>
      <P>
        Har en anställd bilförmån eller fri kost anges förmånsvärdet på den anställdes förmåner, inte när körningen skapas, eftersom <C>POST /salary-runs</C> bara tar period och betalning. När ni räknar läggs förmånsvärdet till underlaget för arbetsgivaravgifterna, och AGI får en egen rad för förmånen. En bilförmåns <C>monthly_value</C> följer Skatteverkets schablon och anges av er. API:t räknar inte fram den ur bilens märke, modell eller årsmodell.
      </P>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>Bara ett utkast kan ändras eller tas bort.</B> <C>PATCH</C> och <C>DELETE</C> kräver <C>draft</C> (<C>SALARY_RUN_PATCH_NOT_DRAFT</C> och <C>SALARY_RUN_DELETE_NOT_DRAFT</C>). Ta tillbaka körningen först, med <C>unapprove</C> från attesterad och <C>revert</C> från granskning. En bokförd körning rättas med <C>correct</C>, aldrig genom att ändra eller ta bort den.
        </li>
        <li>
          <B>AGI följer utbetalningen.</B> Perioden i AGI är månaden i <C>payment_date</C>, inte körningens <C>period_month</C>. Lön i efterskott, som timlön som betalas månaden efter, hamnar därför i nästa månads AGI.
        </li>
        <li>
          <B>Frånvaro i fel månad.</B> Med <C>previous_month</C>, eller egna datum, drar septemberkörningen bara augustis frånvaro. Dagar som registreras i september hamnar i oktoberkörningen. Titta på körningens <C>deviation_period_start</C> och <C>deviation_period_end</C> innan ni registrerar.
        </li>
        <li>
          <B>F-skatten kontrollerar ni.</B> API:t litar på att <C>f_skatt_status</C> (<C>a_skatt</C>, <C>f_skatt</C>, <C>fa_skatt</C> eller <C>not_verified</C>) stämmer med vad Skatteverket har registrerat. Fel status ger en felaktig AGI, så kontrollera innan lönen körs. <C>not_verified</C> ger en varning när ni räknar, och tills den är kontrollerad dras 30 procent i skatt och full avgift.
        </li>
        <li>
          <B>Åldern räknas vid årets ingång.</B> Den som fyller 67 i februari 2026 får inte den lägre avgiften förrän 2027. Uträkningen tar åldern ur personnumret, och det finns inget eget fält för födelsedatum. Ändra inte avgiften för hand utan att ha läst Skatteverkets tabell.
        </li>
        <li>
          <B>Bruttolöneavdrag och nettolöneavdrag.</B> Ett bruttolöneavdrag sänker både lönen och avgifterna, medan ett nettolöneavdrag bara minskar det som betalas ut. Ange det ena eller det andra uttryckligen, och blanda dem inte.
        </li>
      </UL>

      <H2 id="nasta-steg">Nästa steg</H2>
      <UL>
        <li>
          <A href={apiGuideHref('webhooks')}>Sätt upp webhooks</A>: prenumerera på <C>salary_run.booked</C> och <C>agi.generated</C> för det som ska hända efter lönen.
        </li>
        <li>
          <A href={apiGuideHref('lonekund')}>Ta in en lönekund</A>: inställningarna, de anställda, saldona vid ett byte mitt i året och månadens underlag.
        </li>
        <li>
          <A href={apiGuideHref('bokslut')}>Bokslut</A>: när året ska stängas, med semesterlöneskulden och lönens skulder bokförda.
        </li>
        <li>
          <A href="/docs/api/reference/salary-runs">Referensen för lönekörningar</A>: alla parametrar och felkoder.
        </li>
      </UL>
    </>
  )
}
