// The text of the article sie4-forklarad; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: the import reads the encoding from the bytes, suggests BAS
// accounts and puts class 9 postings on 2999, renumbers per series and keeps the source number,
// adds only new vouchers to a year that has an import, and Ångra import is a batch storno; the
// export (Komplett arkiv) and v1's sie-export (period_id, encoding=cp437, exclude_closing, posted
// entries only, reports:read) and imports/sie (operation_id, 50 MB upload, undo, bookkeeping:write);
// the MCP tools bokforing_sie_preflight, bokforing_list_voucher_gaps and bokforing_explain_voucher_gap.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Tack vare SIE4 kan du byta bokföringsprogram utan att knappa in allt på nytt. Här är hur formatet fungerar.' },
  { h: 'Vad är SIE4?' },
  { p: 'SIE betyder Standard Import Export. Den första versionen kom 1992, och formatet sköts av SIE-gruppen, en ideell förening där programleverantörer och branschen arbetar tillsammans. Beskrivningen är öppen och finns på [sie.se](https://sie.se/format/), där den senaste utgåvan är 4C från augusti 2025.' },
  { p: 'Formatet har fyra typer, från minst till mest.' },
  {
    table: [
      ['Typ', 'Innehåll'],
      ['SIE1', 'Årssaldon per konto'],
      ['SIE2', 'Dessutom saldon per period, och budget'],
      ['SIE3', 'Dessutom saldon per objekt, som projekt eller kostnadsställen'],
      ['SIE4', 'Dessutom varje verifikat med sina transaktioner'],
    ],
  },
  { p: 'SIE4 kommer i två former. SIE4E är exporten ur ett bokföringsprogram, med kontoplan, balanser och alla verifikat. SIE4I är en fil med bara verifikat, till exempel från ett lönesystem. När bokföringen ska flytta är det 4E du behöver, och i exporten heter den oftast bara ”SIE 4”.' },
  { h: 'Hur ser filen ut?' },
  { p: 'Det är vanlig text. En förenklad fil kan se ut så här.' },
  {
    code: `#FLAGGA 0
#FORMAT PC8
#SIETYP 4
#PROGRAM "bokföring.ai" "1.0"
#GEN 20260512
#ORGNR 556677-8899
#FNAMN "Exempelbolaget AB"
#RAR 0 20260101 20261231

#KONTO 1510 "Kundfordringar"
#KONTO 1930 "Företagskonto"
#KONTO 2641 "Debiterad ingående moms"
#KONTO 6540 "IT-tjänster"
...

#IB 0 1930 125000.00
#IB 0 1510 18000.00
#UB 0 1930 141250.00
...

#VER A 1 20260115 "Molntjänst januari"
{
#TRANS 6540 {} 800.00
#TRANS 2641 {} 200.00
#TRANS 1930 {} -1000.00
}
...`,
  },
  { p: 'En rad är en post, och ordet efter `#` säger vad det är.' },
  {
    table: [
      ['Post', 'Betyder'],
      ['`#FLAGGA 0`', 'Filen har inte lästs in än. Programmet som läser in den får ändra till 1, så att samma fil inte läses in två gånger'],
      ['`#FORMAT PC8`', 'Teckentabellen CP437 från DOS-tiden. Många program skriver PC8 även när filen i själva verket är UTF-8'],
      ['`#SIETYP 4`', 'Att filen är SIE4'],
      ['`#ORGNR`, `#FNAMN`, `#RAR`', 'Bolaget och räkenskapsåret, där 0 är innevarande år och -1 året före'],
      ['`#KONTO`', 'Ett konto i kontoplanen'],
      ['`#IB`, `#UB`, `#RES`', 'Ingående och utgående balans, och årets saldo på resultatkontona'],
      ['`#VER` med `#TRANS`', 'Ett verifikat och dess rader, som tillsammans summerar till noll'],
      ['`#KSUMMA`', 'En kontrollsumma, som är frivillig. Vi skriver ingen, och det är enligt standarden'],
    ],
  },
  { h: 'Vad finns med, och vad fattas?' },
  { p: 'Filen bär kontoplanen, balanserna, resultatet per konto, årets alla verifikat, objekten och uppgifterna om bolaget, oftast en fil för varje räkenskapsår. Den bär inte underlagen, kund- och leverantörsregistren med fakturorna, momskoderna, mallarna eller användarna. Du ser saldot på 1510 och 2440, men inte vilka fakturor det består av. Från Fortnox, Spiris och Bokio hämtar vi därför kunder, leverantörer och fakturor genom en koppling.' },
  { h: 'Hur kontrollerar jag en fil innan jag läser in den?' },
  { p: 'Öppna den i en textredigerare. Den ska likna exemplet, med `#FLAGGA`, `#PROGRAM`, `#FORMAT` och `#SIETYP 4` överst och ett helt verifikat som slutar med `}` sist. Är det bara å, ä och ö som ser konstiga ut har redigeraren gissat fel teckenkodning, men spara inte om filen. Vill du pröva den mot standarden har SIE-gruppen ett test på [sietest.sie.se](https://sietest.sie.se/).' },
  { h: 'Hur läser jag in och tar ut filer här?' },
  { p: 'Båda finns under Bokföring, Import och flytt. Vid inläsningen väljer du filen och ser över förhandsvisningen innan du startar. Ett år med några tusen verifikat går på sekunder, och sedan visas en balanskontroll per år där skillnaden ska vara 0,00. Blev något fel tar Ångra import bort importen igen med en storno.' },
  { p: 'Det här brukar dyka upp.' },
  {
    ul: [
      '**Konstiga å, ä och ö.** Filen har nästan alltid sparats om i en textredigerare. Ta ut den på nytt.',
      '**Konton som fattas.** De stoppar inte inläsningen. Förhandsvisningen föreslår konton ur BAS 2026, och poster i kontoklass 9, som ett OBS-konto 9999, föreslås på 2999.',
      '**Verifikat som inte balanserar.** Inläsningen stoppar och visar vilka. Exporten är då nästan alltid ofullständig, så ta ut den igen. Samma fil går inte att läsa in två gånger, och för ett år som redan har en import väljer du att bara lägga till nya verifikat.',
      '**Luckor i numreringen.** Inläsningen numrerar i följd inom varje serie och sparar det gamla numret på varje verifikat. Luckorna listar en agent med `bokforing_list_voucher_gaps` och förklarar med `bokforing_explain_voucher_gap`, så som en revisor vill ha det.',
    ],
  },
  { p: 'Exporten finns på samma ställe, och där ligger också Komplett arkiv med SIE, rapporter och alla underlag i en zip-fil.' },
  { h: 'Hur gör jag det med API:t?' },
  {
    code: `curl "$BAS/api/v1/companies/$BOLAG/reports/sie-export?period_id=$PERIOD" \\
  -H "Authorization: Bearer bokforing_sk_live_..." \\
  -o export_2026.se`,
  },
  { p: '`period_id` måste vara med, och ett anrop ger ett räkenskapsår. Filen är UTF-8 om inget annat anges, och `&encoding=cp437` ger den kodning äldre program kräver. Bara bokförda verifikat kommer med, och `&exclude_closing=true` lämnar bokslutsverifikatet utanför. Nyckeln behöver `reports:read`, och anropet passar bra för ett nattligt arkiv.' },
  {
    code: `curl -X POST "$BAS/api/v1/companies/$BOLAG/imports/sie" \\
  -H "Authorization: Bearer bokforing_sk_live_..." \\
  -F "file=@export_fran_gamla_programmet.se"`,
  },
  { p: 'Inläsningen svarar genast med ett `operation_id` och körs sedan i bakgrunden, så fråga `GET /api/v1/operations/{id}` tills den är klar. Nyckeln behöver `bookkeeping:write`. En fil på upp till 50 MB laddas först upp med `POST …/imports/sie/upload`, och `POST …/imports/sie/{id}/undo` ångrar. Vill du se innehållet innan något skrivs läser MCP-verktyget `bokforing_sie_preflight` filen och föreslår hur kontona ska kopplas. Adressen `$BAS` står i [API-dokumentationen](/docs/api).' },
  { h: 'Räcker SIE4 som arkiv?' },
  { p: 'Inte ensam. Enligt bokföringslagen (7 kap. 2 §) ska räkenskapsinformationen sparas till och med det sjunde året efter utgången av det kalenderår då räkenskapsåret avslutades, och i den ingår underlag som kvitton och fakturor. Sedan den 1 juli 2024 får pappersoriginalen [förstöras när de har förts över till digital form på ett betryggande sätt](https://www.bfn.se/vad-innebar-den-andrade-regeln-om-overforing-av-rakenskapsinformation-i-bokforingslagen/), så arkivet kan vara helt digitalt.' },
  { p: 'Ska du flytta finns guider för varje program i [Flytta från Fortnox](/blogg/flytta-fran-fortnox), [Flytta från Spiris](/blogg/flytta-fran-spiris) och [Från Bokio](/blogg/fran-bokio), och hela bytet i [Byta bokföringsprogram](/blogg/byta-bokforingsprogram). Själva flytten börjar när du [skapar ett konto](app:/register).' },
]

export default body
