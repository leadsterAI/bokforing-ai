// The text of the article bruttomarginal-per-kund; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
      { p: 'Det en kund betalar är inte det du tjänar på den. Det du tjänar är bruttomarginalen: intäkten minus de kostnader som bara finns för att den kunden finns. Två kunder som betalar lika mycket kan lämna helt olika mycket kvar.' },
      { p: 'För att se skillnaden måste intäkter och kostnader höra ihop med samma kund, och finnas på samma ställe. Det stället är huvudboken.' },
      { h: 'Två mått' },
      {
        code: `bruttomarginal (procent) = (intäkter - direkta kostnader) / intäkter x 100
täckningsbidrag (kr)      = intäkter - direkta kostnader`,
      },
      { p: 'Använd båda måtten. Procenttalet visar om affären bär sig för varje krona kunden betalar. Kronorna visar hur mycket kunden faktiskt tillför. 80 procent av 2000 kr är 1600 kr, men 25 procent av 200,000 kr är 50,000 kr.' },
      { h: 'Vilka kostnader hör till kunden?' },
      { p: 'En kostnad är direkt om den försvinner när kunden försvinner. Vilka det är beror på vad bolaget gör:' },
      {
        table: [
          ['Bolag', 'Direkta kostnader'],
          ['Konsultbolag', 'Konsulternas tid, underkonsulter och resor för uppdraget'],
          ['SaaS', 'Servrar och drift som kunden använder, support och AI-kostnader som går vidare till kunden'],
          ['E-handel', 'Varorna, frakten, returerna och avgifterna till betaltjänsten'],
        ],
      },
      { p: 'Marknadsföring, administration, lokaler, ledningens löner och licenser som hela bolaget använder hör inte hit. Tar du med dem ser alla kunder sämre ut än de är, och det blir svårt att se vilka som verkligen lönar sig.' },
      { h: 'Steg 1: en dimension för kunden' },
      { p: 'En dimension är en märkning som sitter på verifikatraden tillsammans med kontot, det som i SIE kallas objekt. Kontoplanen behöver alltså inga nya konton. Slå på dimensioner under Inställningar, Bokföring, Dimensioner. Skapa sedan en dimension som heter Kund, ge den nummer 8, som är SIE:s nummer för kund, och lägg upp ett värde för varje kund, till exempel K001 och K002.' },
      { p: 'Med nummer 8 förstår andra program dimensionen när bokföringen tas ut som SIE. Via API:t skapar du dimensionen med `POST /dimensions` och värdena med `POST /dimensions/{id}/values`.' },
      { h: 'Steg 2: märk intäkterna' },
      { p: 'Välj kundens värde under Dimensioner på fakturan, så följer det med till försäljningen, betalningen och en eventuell kreditfaktura. Via API:t heter fältet `default_dimensions`, till exempel `{"8": "K007"}`. Verifikatet blir ungefär så här i SIE:' },
      {
        code: `#VER B 41 20261105 "Faktura 2026-041 Kundbolaget AB"
{
   #TRANS 1510 {8 "K007"} 25000.00
   #TRANS 3041 {8 "K007"} -20000.00
   #TRANS 2611 {8 "K007"} -5000.00
}`,
      },
      { p: '`{8 "K007"}` betyder dimension 8 med värdet K007. Märkningen ligger kvar på raden i huvudboken och går att filtrera på i rapporterna.' },
      { h: 'Steg 3: märk de direkta kostnaderna' },
      { p: 'Här behövs lite rutin. När du bokför en leverantörsfaktura eller en bankrad som hör till en kund väljer du kundens värde på raden. Tar bolaget in en underkonsult till ett uppdrag hos kunden, för 15,000 kr med moms, ser verifikatet ut så här:' },
      {
        code: `#VER C 17 20261103 "Underkonsult, uppdrag Kundbolaget AB"
{
   #TRANS 4600 {8 "K007"} 12000.00
   #TRANS 2641 {8 "K007"} 3000.00
   #TRANS 2440 {8 "K007"} -15000.00
}`,
      },
      { p: 'Mycket sköter sig självt: en leverantör som bara arbetar för en kund kan ha värdet förvalt, och en motpart som dyker upp på banken igen får märkningen från förra gången. På ett konto kan du också kräva ett värde, så att inget bokförs där utan kund.' },
      { h: 'Steg 4: räkna marginalen' },
      { p: 'Rapporten heter Resultat per dimension. Kontona står som rader och kunderna som kolumner, med en egen kolumn för det som saknar värde. Totalen är densamma som i resultatrapporten för samma period, så inget faller bort. Via API:t:' },
      {
        code: `GET /api/v1/companies/{companyId}/reports/dimension-pnl?period_id={periodId}&dim_no=8
Authorization: Bearer <nyckel>`,
      },
      { p: '`period_id` är räkenskapsåret, och med `from_date` och `to_date` kortar du perioden inom det. Har du kopplat in Claude via MCP-servern kan du fråga direkt: ”Vilken kund hade lägst marginal i år?”' },
      { p: 'Nyckeltalet Bruttomarginal, som du slår på under Anpassa, kan också visas för en enda kund. Men där räknas bara kostnaderna i klass 4, varor och material, som direkta. För ett tjänste- eller SaaS-bolag räknar du därför själv ur rapporten: intäkterna i klass 3 minus de kostnadskonton du har bestämt är direkta. Det är några rader kod, och definitionen blir din egen. Det måste den ändå vara, för ingen rapport kan veta vilka av dina konton i klass 5 till 7 som hör till en viss kund.' },
      { h: 'Vad du gör med siffrorna' },
      { p: 'Kunder med låg marginal är kandidater för ett högre pris eller ett smalare åtagande när avtalet ska förnyas. Kunder med hög marginal och stor omsättning förtjänar mer av er tid. Och en kund som går med förlust kvartal efter kvartal är lättare att avsluta när siffrorna ligger på bordet.' },
      { p: 'Räkna på de senaste sex till tolv månaderna. En kund som krävde mycket arbete i starten ser dålig ut första månaden och bra resten av året. Håll kostnaden för att vinna kunden utanför, den är ett eget mått. Och räkna på periodiserade intäkter, så att en årsavgift som betalas i januari fördelas över årets månader.' },
      { h: 'Kom igång' },
      {
        ol: [
          'Ta fram de 20 kunder som har köpt mest de senaste tolv månaderna.',
          'Lägg upp ett värde för var och en i dimensionen Kund.',
          'Märk deras fakturor från och med nu.',
          'Märk de direkta kostnaderna för varje kund.',
          'Ta fram rapporten efter en månad.',
        ],
      },
      { p: 'Efter två eller tre månader syns mönster som går att fatta beslut på. Ett datalager blir värt besväret först när kunderna räknas i tusental och siffrorna kommer från många källor. Fram till dess går det fortare att läsa direkt ur huvudboken.' },
      { note: 'I bokföring.ai följer dimensionerna med i SIE-filen åt båda hållen. En import skapar de dimensioner och värden som saknas, och en export skriver ut dem, så märkningen följer med till revisorn eller till nästa program.' },
]

export default body
