// /docs/api/guider/lonekund: a payroll customer from a new company to its first booked month.
// Facts from the app's own code: company creation, the salary settings and the eight calculation
// conventions (lib/salary/calculation-policy.ts), employees, opening balances, absence, worked
// days, recurring lines, benefits, correction runs and the vacation-year close.
import type { ReactNode } from 'react'
import { H2, H3, P, C, B, A, UL, CodeBlock, K, Note, API_BASE } from '../DocsApi'
import { apiGuideHref } from '../apiResources'

const company = `curl "${API_BASE}/companies" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Exempelbolaget AB",
    "entity_type": "aktiebolag",
    "org_number": "5566778899",
    "vat_registered": true,
    "moms_period": "monthly",
    "accounting_method": "accrual",
    "f_skatt": true
  }'`

const settings = `curl -X PATCH "${API_BASE}/companies/$COMPANY_ID/salary/settings" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "salary_pay_day": 25,
    "salary_deviation_period": "previous_month",
    "preferred_payment_format": "pain001",
    "salary_net_rounding": false,
    "salary_voucher_series": "L"
  }'`

const policy = `curl -X PATCH "${API_BASE}/companies/$COMPANY_ID/salary/settings" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{ "salary_calculation_policy": { "partial_month": "annual_calendar_days", "sick_rate": "annual_hourly", "long_leave": "calendar_after_five_workdays" } }'`

const employee = `curl "${API_BASE}/companies/$COMPANY_ID/employees" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "first_name": "Anna", "last_name": "Andersson", "personnummer": "ÅÅÅÅMMDDNNNN",
    "employment_type": "employee", "employment_start": "2024-01-15",
    "salary_type": "monthly", "monthly_salary": 35000, "employment_degree": 100,
    "workdays_per_week": 5,
    "tax_table_number": 33, "tax_column": 1, "f_skatt_status": "a_skatt",
    "vacation_rule": "sammaloneregeln", "vacation_days_per_year": 25, "semestertillagg_rate": 0.0043,
    "clearing_number": "5000", "bank_account_number": "1234567890",
    "email": "anna@exempel.test"
  }'`

const opening = `curl -X PUT "${API_BASE}/companies/$COMPANY_ID/employees/$EMPLOYEE_ID/opening-balances" \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Idempotency-Key: $(uuidgen)" \\
  -H "Content-Type: application/json" \\
  -d '{
    "cutover_date": "2026-09-01",
    "ytd_gross": 280000, "ytd_tax": 64000, "ytd_net": 216000,
    "vacation_as_of_date": "2026-07-31",
    "vacation_paid_days_remaining": 12.5,
    "vacation_days_taken_this_year": 10,
    "vacation_extra_paid_days_remaining": 2,
    "vacation_saved_days_by_year": { "2025": 5, "2024": 2 },
    "vacation_unpaid_days_remaining": 0,
    "vacation_advance_days_remaining": 3,
    "opening_semester_liability": 42000,
    "opening_semester_liability_avgifter": 13196.4,
    "opening_advance_vacation_debt": 4500,
    "karens_periods_adjustment": 1
  }'`

const absence = `curl -X PUT "${API_BASE}/companies/$COMPANY_ID/employees/$EMPLOYEE_ID/absence" \\
  -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" \\
  -d '{ "from": "2026-08-10", "to": "2026-08-12", "absence_type": "sick" }'`

const worked = `curl -X PUT "${API_BASE}/companies/$COMPANY_ID/employees/$EMPLOYEE_ID/worked-days" \\
  -H "Authorization: Bearer $API_KEY" -H "Content-Type: application/json" \\
  -d '{ "days": [
    { "work_date": "2026-08-03", "hours": 8, "start_time": "07:00", "end_time": "15:30" },
    { "work_date": "2026-08-04", "hours": 6.5, "start_time": "16:00", "end_time": "22:30" }
  ] }'`

const standing = `# En textrad på varje lönebesked som förklarar lönen (bara ord, inget belopp)
curl "${API_BASE}/companies/$COMPANY_ID/employees/$EMPLOYEE_ID/recurring-lines" \\
  -H "Authorization: Bearer $API_KEY" -H "Idempotency-Key: $(uuidgen)" -H "Content-Type: application/json" \\
  -d '{ "item_type": "text", "description": "Månadslön 35,000 kr, varav personligt tillägg 2000 kr", "valid_from": "2026-09-01" }'

# Bilförmån med Skatteverkets schablonvärde
curl "${API_BASE}/companies/$COMPANY_ID/employees/$EMPLOYEE_ID/benefits" \\
  -H "Authorization: Bearer $API_KEY" -H "Idempotency-Key: $(uuidgen)" -H "Content-Type: application/json" \\
  -d '{ "benefit_type": "car", "description": "Elbil, årsmodell 2025", "monthly_value": 4210, "valid_from": "2026-09-01" }'`

const run = `curl "${API_BASE}/companies/$COMPANY_ID/salary-runs" \\
  -H "Authorization: Bearer $API_KEY" -H "Idempotency-Key: $(uuidgen)" -H "Content-Type: application/json" \\
  -d '{ "period_year": 2026, "period_month": 9, "payment_date": "2026-09-25", "voucher_series": "L" }'`

const pay = `curl "${API_BASE}/companies/$COMPANY_ID/salary-runs/$RUN_ID/payment-file" \\
  -H "Authorization: Bearer $API_KEY" -H "Idempotency-Key: $(uuidgen)" -H "Content-Type: application/json" \\
  -d '{ "format": "pain001" }'`

/** The calculation conventions: each one's name and what it changes, then its two values side by side. */
function RuleList({ rules }: { rules: { name: string; what: ReactNode; dflt: ReactNode; fortnox: ReactNode }[] }) {
  return (
    <div className="mt-5 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
      {rules.map((r) => (
        <div key={r.name} className="px-4 py-3.5">
          <p className="text-[14px] leading-[1.6] text-ink-2">
            <C>{r.name}</C> <span className="ml-1">{r.what}</span>
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-x-5 gap-y-2.5 text-[14px] leading-[1.6] text-ink-2 sm:grid-cols-2">
            <div>
              <p className="text-[12.5px] font-medium text-muted">Om inget anges</p>
              <p className="mt-0.5">{r.dflt}</p>
            </div>
            <div>
              <p className="text-[12.5px] font-medium text-muted">Som Fortnox</p>
              <p className="mt-0.5">{r.fortnox}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

/** The opening balance fields: the field, the name the previous system prints, and what it is. */
function FieldList({ fields }: { fields: { name: ReactNode; old?: string; what: ReactNode }[] }) {
  return (
    <div className="mt-5 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
      {fields.map((f, i) => (
        <div key={i} className="px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span className="flex flex-wrap gap-1.5 text-[14px]">{f.name}</span>
            {f.old && <span className="ml-auto text-[12.5px] text-muted">{f.old}</span>}
          </div>
          <p className="mt-1.5 text-[14px] leading-[1.6] text-ink-2">{f.what}</p>
        </div>
      ))}
    </div>
  )
}

export default function PayrollCustomerGuide() {
  return (
    <>
      <P>
        För lönebyråer och andra som sköter lönen för många bolag via API:t: skapa bolaget, ställ in lönen, lägg in de anställda och deras saldon vid bytet, för in månadens avvikelser, kör lönen, betala, bokför och lämna AGI. Allt här går via API:t, och inget kräver appen.
      </P>
      <P>
        Guiden <A href={apiGuideHref('lon-och-agi')}>Kör lönen och ta fram AGI</A> går igenom själva lönekörningen steg för steg. Här handlar det om det ni gör en gång för varje kund och det ni för in varje månad.
      </P>

      <H2 id="det-har-behover-du">Det här behöver du</H2>
      <UL>
        <li>
          En skarp nyckel med <C>companies:write</C>, <C>payroll:read</C> och <C>payroll:write</C>. En nyckel når alla bolag som dess användare hör till, så ett bolag ni skapar med nyckeln går att nå med samma nyckel direkt.
        </li>
        <li>
          En <C>Idempotency-Key</C> på varje anrop som ändrar något (<C>uuidgen</C> räcker). Ett omförsök ger det första svaret igen med <C>Idempotent-Replayed: true</C>.
        </li>
        <li>
          <C>?dry_run=true</C> på allt ni är osäkra på. Anropet kontrolleras och visas, men ingenting sparas.
        </li>
      </UL>

      <H2 id="steg-1">1. Skapa bolaget</H2>
      <CodeBlock label="Ett nytt aktiebolag" code={company} />
      <P>
        Svaret har bolagets <C>id</C>, som är <C>COMPANY_ID</C> i resten av guiden. Kontoplanen enligt BAS läggs in när bolaget skapas, och räkenskapsåret följer <C>fiscal_year_start_month</C>, januari om inget annat anges. <C>f_skatt</C> måste anges, eftersom F-skatt aldrig antas.
      </P>
      <P>
        Lönens betalfil i pain.001 betalar från kontot som lönen bokförs på, bolagets huvudsakliga bankkonto, med kontots IBAN och BIC. Ett bolag som skapas via API:t börjar med ett bankkonto, 1930, utan eget IBAN. Då används IBAN och BIC från <C>PATCH /companies/{'{id}'}/settings</C>, och där anges också bankgironumret som en fil för Bankgirots LB skickas från.
      </P>

      <H2 id="steg-2">2. Ställ in lönen, en gång, före första körningen</H2>
      <CodeBlock label="Löneinställningar" code={settings} />
      <UL>
        <li>
          <C>salary_deviation_period</C> är avvikelseperioden. Med <C>previous_month</C> läser en körning för september augustis frånvaro, sjukdagar, vård av barn och arbetade timmar, det vanliga upplägget med innevarande månads lön och föregående månads avvikelser. <C>same_month</C> läser september. Fönstret sparas på varje körning när den skapas, så bestäm det före den första. Byter ni från <C>same_month</C> till <C>previous_month</C> senare läser nästa körning inga avvikelser alls, eftersom förra körningen redan läste sin månad. Fönstret är då tomt, och körningen betalar bara den fasta lönen. Byter ni åt andra hållet läser nästa körning också den månad som förra körningen lämnade oläst.
        </li>
        <li><C>salary_pay_day</C> sätter bara vilken <C>payment_date</C> nya körningar får om inget anges.</li>
        <li>
          Det finns ingen lönebank att ställa in. Filen betalar från det huvudsakliga bankkontot, och appen visar den bankens instruktioner för uppladdning. <C>salary_default_bank</C> tas fortfarande emot, som reserv för en bank som appen saknar instruktioner för.
        </li>
        <li>
          <C>salary_voucher_series</C> är verifikatserien som lönen bokförs i. Ett nytt bolag får K om inget anges, så skicka bokstaven när ni lägger upp kunden, så blir det aldrig en överraskning.
        </li>
      </UL>
      <P>
        Läs tillbaka inställningarna med <C>GET /salary/settings</C>. Något eget avtal finns inte att ställa in: det lagen bestämmer, som arbetsgivaravgifter, traktamenten, karens och sjuklön, finns för varje år på ett ställe och hålls uppdaterat av oss.
      </P>

      <H3 id="berakningsregler">Beräkningsregler</H3>
      <P>
        Lagen bestämmer vad som betalas: sjuklön med 80 procent, ett karensavdrag per sjuklöneperiod och semesterlön. Hur en månadslön blir en dag, en timme eller en del av en månad bestäms av anställningsavtalet och kollektivavtalet, och varje lönesystem har sina vanor. <C>salary_calculation_policy</C> på samma adress gör dem uttryckliga för varje bolag. Varje regel har två värden. Det första är det vi alltid har räknat med och gäller om inget anges. Det andra är så Fortnox räknar, så att en kund ni tar över därifrån behåller samma ören på lönebeskeden. Skicka bara de regler ni ändrar. De slås ihop med det som är sparat, och svaret visar alltid alla åtta.
      </P>
      <CodeBlock label="Räkna som Fortnox" code={policy} />
      <RuleList
        rules={[
          { name: 'partial_month', what: 'Grundlönen den månad en anställning börjar eller slutar. Behövs för varje Fortnox-kund med någon som börjar eller slutar mitt i månaden.', dflt: <><K>workdays</K>: månadslön × arbetsdagar i anställning / arbetsdagar i månaden.</>, fortnox: <><K>annual_calendar_days</K>: (månadslön × 12 / 365, på öret) × kalenderdagar i anställning. En hel månad ger hela lönen.</> },
          { name: 'sick_rate', what: 'Sjukdag 1 till 14. Karensavdraget, 20 procent av en genomsnittlig veckas sjuklön, är detsamma med båda.', dflt: <><K>daily_divisor</K>: månadslön / 21 per dag (annan delare vid deltid), viktat efter timmar.</>, fortnox: <><K>annual_hourly</K>: timlön = månadslön × 12 / (52 × veckoarbetstid). Sjukavdraget är timlönen per timme och sjuklönen 80 procent av den.</> },
          { name: 'short_leave_rate', what: 'Vård av barn, och tjänstledighet eller föräldraledighet så länge den räknas per arbetsdag.', dflt: <><K>daily_divisor</K>: månadslön / dagdelare per dag, viktat efter timmar.</>, fortnox: <><K>annual_hourly</K>: per frånvarotimme, med samma timlön som ovan.</> },
          { name: 'long_leave', what: <>Föräldraledighet, tjänstledighet utan lön och sjukfrånvaro från dag 15. Bara för femdagarsveckor: med regeln på nekar uträkningen en månadsanställd med annat <K>workdays_per_week</K>.</>, dflt: <><K>workdays</K>: ett dagsavdrag per frånvarodag.</>, fortnox: <><K>calendar_after_five_workdays</K>: upp till fem arbetsdagar räknas per arbetsdag. Längre perioder räknas per kalenderdag, helger med, till månadslön × 12 / 365, och en hel månad drar exakt månadslönen. Sjukdag 15 och framåt räknas alltid per kalenderdag.</> },
          { name: 'leave_context', what: <>Bara med <K>calendar_after_five_workdays</K>. Välj <K>through_deviation_end</K> när kunden registrerar ledighet månad för månad.</>, dflt: <><K>all_registered</K>: dagar som registrerats efter avvikelseperiodens slut räknas in i gränsen på fem dagar.</>, fortnox: <><K>through_deviation_end</K>: bara dagar till och med periodens slut räknas, så en senare registrering ändrar aldrig en avslutad månad.</> },
          { name: 'net_rounding', what: <>Bara när <K>salary_net_rounding</K> är på.</>, dflt: <><K>up</K>: avrundningen till hela kronor går alltid uppåt.</>, fortnox: <><K>nearest</K>: till närmaste krona. En negativ skillnad bokförs som kredit på 3740.</> },
          { name: 'one_off_tax_rounding', what: <>Engångsskatt på rader med <K>one_off_tax_percent</K> (steg 5). Behåll lagens sätt om ni inte återskapar ett annat systems historik.</>, dflt: <><K>truncate</K>: engångsskatt = belopp × procent, och örena stryks, som lagen säger.</>, fortnox: <><K>nearest</K>: till närmaste krona.</> },
          { name: 'vacation_day_value', what: 'Bara hur semesterlöneskulden värderas (rapporten, semesterårets avslut och omvärderingen), aldrig vad ett lönebesked betalar.', dflt: <><K>daily_divisor</K>: en betald semesterdag enligt sammalöneregeln är värd månadslön / 21 (annan delare vid deltid).</>, fortnox: <><K>percent_4_6</K>: 4,6 procent av månadslönen per betald dag.</> },
        ]}
      />
      <P>
        Reglerna läses när ni räknar och sparas på körningen i <K>calculation_params.salary_calculation_policy</K>, så en ändring flyttar aldrig en körning som redan är räknad. Räkna om ett utkast för att ta med en ändring, och rätta en bokförd körning med <C>correct</C>. Ställ in reglerna i det här steget, och jämför ett gammalt lönebesked från det tidigare systemet med en dry-run innan den första riktiga månaden.
      </P>

      <H2 id="steg-3">3. De anställda</H2>
      <CodeBlock label="En anställd med månadslön" code={employee} />
      <P>
        Den som har timlön får <C>"salary_type": "hourly"</C> och till exempel <C>"hourly_rate": 210</C>, utan <C>monthly_salary</C>. Bruttolönen räknas då fram ur de arbetade dagar ni registrerar i steg 5. Jämkning (<C>jamkning_percentage</C> med <C>jamkning_valid_from</C> och <C>jamkning_valid_to</C>), extra skatteavdrag som den anställda har bett om (<C>extra_tax_amount</C> i kronor per körning, eller <C>extra_tax_percentage</C> som en total, det ena eller det andra), växa-stöd och deltid (<C>workdays_per_week</C>) är fält på samma anställda. Personnumret maskeras i listan och visas helt bara på den anställdas egen adress.
      </P>

      <H2 id="steg-4">4. Saldon vid bytet, bara när ni tar över mitt i året</H2>
      <CodeBlock label="Ingående saldon för en anställd" code={opening} />
      <P>Varje fält motsvarar en rad i semestersaldot som det tidigare systemet skriver ut för varje anställd. Namnet till höger är det Fortnox och Azets använder:</P>
      <FieldList
        fields={[
          { name: <C>cutover_date</C>, what: 'Första dagen i den första månaden vi kör, alltid den 1:a. Hittills i år och semestersaldona gäller härifrån.' },
          { name: <><C>ytd_gross</C> <C>ytd_tax</C> <C>ytd_net</C></>, old: 'Ackumulerat i år', what: <>Brutto, avdragen skatt och utbetalt netto hittills under kalenderåret. Skicka <C>"ytd_net": null</C> om det gamla systemet inte kan ta fram nettot. Då skriver lönebeskedet Underlag saknas i stället för en felaktig nolla. Skicka aldrig brutto minus skatt som netto.</> },
          { name: <C>vacation_as_of_date</C>, old: 'Saldo per', what: <>Dagen som semestersaldona nedan gäller per. Utan den dagen före <C>cutover_date</C>. Se regeln under listan.</> },
          { name: <C>vacation_paid_days_remaining</C>, old: 'Betalda (kvar)', what: 'Betalda dagar kvar det här semesteråret.' },
          { name: <C>vacation_days_taken_this_year</C>, old: 'Betalda (uttagna)', what: 'Betalda dagar som redan är tagna i år. Tillsammans med dagarna som är kvar ger de årets rätt.' },
          { name: <C>vacation_extra_paid_days_remaining</C>, old: 'Extra betalda', what: 'Betalda dagar utöver lagens 25, från kollektivavtal eller anställningsavtal, kvar i år. De räknas till de betalda dagarna.' },
          { name: <C>vacation_saved_days_by_year</C>, old: 'Sparade per år', what: 'Sparade dagar efter intjänandeåret de kommer från, högst fem år tillbaka. Varje år förfaller för sig.' },
          { name: <C>vacation_unpaid_days_remaining</C>, old: 'Obetalda', what: 'Obetalda dagar som den anställda får ta i år. De förfaller när semesteråret stängs.' },
          { name: <C>vacation_advance_days_remaining</C>, old: 'Förskott', what: 'Dagar förskottssemester som beviljats men inte tagits. Tagna dagar minskar nästa års rätt.' },
          { name: <><C>opening_semester_liability</C> <C>opening_semester_liability_avgifter</C></>, old: 'Semesterlöneskuld', what: 'Kronor på 2920 och 2940 vid bytet. Bara för rapporten: själva saldona kommer in med SIE-importen.' },
          { name: <C>opening_advance_vacation_debt</C>, old: 'Förskottsskuld', what: <>Det den anställda är skyldig för förskottssemester som redan är tagen. Den får dras när anställningen upphör inom fem år, och skrivs annars av. Bara för rapporten: en egen rad i <C>GET /reports/vacation-liability</C> som minskar skulden.</> },
          { name: <C>karens_periods_adjustment</C>, what: 'Sjuklöneperioder under de tolv månaderna före bytet som det tidigare systemet hanterade, så att högriskskyddet (högst tio karensavdrag på tolv månader) följer med.' },
        ]}
      />
      <P>
        <B>Regeln för saldodagen.</B> Semesterreskontran drar en bokförd körnings semesterdagar bara när körningens avvikelseperiod slutar efter <C>vacation_as_of_date</C>. En körning vars fönster slutade samma dag eller tidigare räknas som redan med i saldot. Med <C>same_month</C> stämmer standardvärdet, dagen före bytet: septemberkörningen drar september. Med <C>previous_month</C> drar septemberkörningen augusti, så ett saldo per 31 augusti innehåller redan augustis ledighet och körningen hoppas över. Om det gamla systemet skulle ha dragit augusti i sin egen septemberkörning innehåller dess saldo per 31 augusti inte de dagarna, och då skickar ni <C>"vacation_as_of_date": "2026-07-31"</C> så att vi drar dem. Fråga kunden vilken månads ledighet den sista lönen i det gamla systemet drog. Saldodagen är den månadens sista dag.
      </P>
      <P>
        Ett pågående sjukfall registreras som vanlig frånvaro på de riktiga dagarna (steg 5), och uträkningen lägger ihop dem med sjuklöneperioden som pågår. <C>PUT /employees/{'{employeeId}'}/opening-balances</C> sätter en anställd, och <C>PUT /employees/opening-balances</C> utan id tar hela personalen i ett anrop. Båda ersätter allt: ett saldo som utelämnas blir 0. Saldona låses när den första körningen bokförs.
      </P>

      <H2 id="steg-5">5. Månadens underlag</H2>
      <P>
        Registrera avvikelser på de dagar de inträffade. Körningen läser dem ur sin avvikelseperiod, inte efter dagen ni registrerade dem.
      </P>
      <P>
        Frånvaro, som sjukdom, vård av barn, föräldraledighet och tjänstledighet. Helger hoppas över om ni inte skickar <C>include_weekends</C>:
      </P>
      <CodeBlock label="Sjuk 10 till 12 augusti" code={absence} />
      <P>
        Karensavdrag, sjuklön dag 2 till 14, dag 15 och framåt (Försäkringskassan), återinsjuknande och högriskskydd räknas fram ur datumen. Ingenting behöver ställas in.
      </P>
      <P>Arbetade dagar för timanställda, och för OB och skifttillägg för alla:</P>
      <CodeBlock label="Arbetade dagar" code={worked} />
      <P>
        Fasta rader och förmåner ligger på den anställda och tas med i varje körning vars utbetalningsdag ligger inom deras giltighetstid:
      </P>
      <CodeBlock label="Fast rad och bilförmån" code={standing} />
      <P>
        En fast rad är ett avdrag med negativt belopp (API:t nekar fel tecken för radtypen) eller en textrad utan belopp. Fasta tillägg nekas, eftersom delmånader, frånvaro, sjuklön och semestertillägg bara läser den anställdas <C>monthly_salary</C>: lägg en bestående löneökning där. Förmånsvärdet läggs till underlaget för skatt och avgifter när ni räknar. Ange Skatteverkets schablonvärde, för API:t räknar inte fram det ur bilen.
      </P>
      <P>
        Uttagen semester är också en rad på lönebeskedet: <C>item_type: "vacation"</C> med antalet dagar i <C>quantity</C>, och <C>vacation_category</C> när dagarna inte är årets betalda. Det kan vara <C>saved</C>, med <C>vacation_saved_year</C> om ni vill välja år (annars tas det äldsta sparade året först), <C>unpaid</C>, <C>advance</C> eller <C>extra_paid</C>, så att reskontran drar dagarna från rätt saldo från steg 4. Utelämna beloppet, så prissätter uträkningen dagarna efter den anställdas semesterregel: semestertillägg enligt sammalöneregeln (<C>semestertillagg_rate</C> av månadslönen per betald dag), semesterlöneavdrag och semesterlön enligt procentregeln (12 procent av förra årets semesterlönegrundande lön per intjänad betald dag, ur körningarnas historik), avdrag för obetalda dagar och ingenting för förskott. Ett belopp på raden betalas som det står. En anställd med procentregeln vars förra år inte finns hos oss, som när en kund byter mitt i året, nekas med <C>SALARY_RUN_VACATION_PAY_UNDETERMINED</C> tills ni anger semesterlönen på raden.
      </P>
      <P>
        Engångsrader, som en bonus, ett avdrag eller ett utlägg, läggs på körningen när den finns: <C>POST /salary-runs/{'{id}'}/employees/{'{employeeId}'}/lines</C>. En bonus, provision eller semesterersättning vid slutlön som beskattas som engångsbelopp får <C>one_off_tax_percent</C> med den procentsats ni har kontrollerat för den anställdas årsinkomst. Raden beskattas då med den satsen i stället för med månadstabellen (ett giltigt jämkningsbeslut går ändå först). Rader med samma procentsats läggs ihop innan örena stryks, och lönebeskedets uträkning visar ett steg Engångsskatt med satsen. En annan grundlön för en enda månad sätter ni med <C>PATCH /salary-runs/{'{id}'}/employees/{'{employeeId}'}</C> och <C>monthly_salary</C>.
      </P>

      <H2 id="steg-6">6. Kör lönen</H2>
      <CodeBlock label="Septemberlönen" code={run} />
      <P>
        Svaret visar <C>deviation_period_start</C> och <C>deviation_period_end</C>, här 1 till 31 augusti med <C>previous_month</C>. Skicka båda för att välja andra datum för en enda körning. Lägg sedan till personalen (<C>POST /salary-runs/{'{id}'}/employees</C> för varje anställd), räkna med <C>POST /salary-runs/{'{id}'}/calculate</C>, läs varje lönebesked med sin uträkning steg för steg (<C>GET /salary-runs/{'{id}'}/employees/{'{employeeId}'}</C>) och attestera med <C>POST /salary-runs/{'{id}'}/approve</C>. Svaret på uträkningen har varningar som inte stoppar något, som att läkarintyg behövs, att något ska anmälas till Försäkringskassan eller att F-skatt inte är kontrollerad, och dem bör ni visa för kunden.
      </P>

      <H2 id="steg-7">7. Betala</H2>
      <CodeBlock label="Betalfilen" code={pay} />
      <P>
        Filen kommer i svaret som <C>data.content</C> med <C>data.filename</C>. Spara den och ladda upp den i bankens filtjänst. pain.001 kräver oftast ett avtal om filöverföring med banken, inte bara den vanliga internetbanken. Att ta fram filen ändrar inte körningens status. När banken har betalat ut anropar ni <C>POST /salary-runs/{'{id}'}/mark-paid</C>.
      </P>

      <H2 id="steg-8">8. Bokför och lämna AGI</H2>
      <P>
        <C>POST /salary-runs/{'{id}'}/book</C> bokför verifikaten, med brutto, skatt, netto, avgifter och semesterskuld, i körningens verifikatserie. <C>POST /salary-runs/{'{id}'}/generate-agi</C> ger arbetsgivardeklarationen som XML för utbetalningsmånaden. Att lämna in den hos Skatteverket kräver att bolagets ombud signerar med BankID, och det är med avsikt. Prenumerera på <C>salary_run.approved</C>, <C>salary_run.booked</C> och <C>agi.generated</C> med webhooks för att styra ert eget arbetsflöde.
      </P>
      <P>
        En bokförd månad som visar sig vara fel rättas med <C>POST /salary-runs/{'{id}'}/correct</C>. Körningens verifikat vänds med storno, så ingenting ändras eller tas bort, originalet märks <C>corrected</C>, och ett nytt utkast för samma period kommer tillbaka som <C>correction_run</C> med originalets personal och rader. Ändra raderna och räkna, attestera, betala och bokför som vanligt, och ta fram AGI för perioden igen. Dagar inom avvikelseperioden för en körning som är räknad, attesterad, betald eller bokförd är låsta för frånvaro och arbetade dagar (<C>409 SALARY_REGISTER_DATES_LOCKED_BY_RUN</C>). Registrera dagarna när rättelsekörningen finns.
      </P>

      <H2 id="steg-9">9. Årets slut</H2>
      <P>
        <C>POST /salary/vacation-year-close</C> stänger semesteråret, först som beredning och sedan på riktigt, och <C>GET /reports/vacation-liability</C> ger semesterskulden per anställd när som helst. <C>GET /reports/salary-journal</C> är lönejournalen till kundens redovisningskonsult.
      </P>

      <H2 id="vanliga-fallgropar">Vanliga fallgropar</H2>
      <UL>
        <li>
          <B>Inställningar före körningar.</B> <C>salary_deviation_period</C> och <C>salary_voucher_series</C> kopieras till varje körning när den skapas. Ställ in dem i steg 2, inte efter att den första körningen finns.
        </li>
        <li>
          <B>En dag som blir känd för sent.</B> En sjukdag, en dag med vård av barn eller timmar som kommer fram först när månaden är betald eller dess AGI inlämnad är inget skäl att rätta den månaden. Registrera dagen på sitt riktiga datum med <C>carried_to_run_id</C> satt till nästa körning som varken är betald eller deklarerad, ett utkast där den anställda finns med. Den körningen drar dagen, lönebeskedet visar datumen och dess AGI har frånvarouppgiften.
        </li>
        <li>
          <B>Dagar, inte månader.</B> Frånvaro och arbetade dagar gäller kalenderdagar. En sjukperiod över ett månadsskifte registreras som ett enda intervall, och varje körning tar dagarna inom sitt eget fönster.
        </li>
        <li>
          <B>Timanställda utan arbetade dagar får noll.</B> Registrera dagarna innan ni räknar, eller ange <C>hours_worked</C> när den anställda läggs till på körningen om ni bara har en summa.
        </li>
        <li>
          <B>En betalfil är ingen betalning.</B> <C>mark-paid</C> är er bekräftelse på att banken har betalat, och AGI följer utbetalningsmånaden.
        </li>
        <li>
          <B>Testnycklar skriver aldrig.</B> En testnyckel kör varje ändring som dry-run, så den kan inte skapa ett bolag eller en körning. Använd den för att kontrollera anropen och byt sedan till den skarpa nyckeln.
        </li>
      </UL>
      <Note>
        Vill ni se hela kedjan för en enda körning, med alla statusar och felkoder, finns den i <A href={apiGuideHref('lon-och-agi')}>Kör lönen och ta fram AGI</A>.
      </Note>
    </>
  )
}
