// The text of the article ekonomiavdelning-i-claude; its title, lead and date are in ../blogPosts.ts.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { bold: 'Kort sagt:', tldr: 'koppla Claude till bokföring.ai, kör tre prompter en gång för hand och lägg dem sedan på schema. Arbetet väntar på dig som förslag i appen, och du godkänner.' },
  { h: 'Det här behöver du' },
  {
    ul: [
      'En betald Claude-plan, Pro eller högre. Schemalagda uppgifter finns inte i gratisplanen.',
      'Ett svenskt bolag i bokföring.ai med banken kopplad. Bankkopplingen ingår i Auto, som är gratis i 30 dagar.',
      'Mejlkorgen där kvittona hamnar, kopplad till Claude.',
    ],
  },
  { h: 'Steg 1: Ge Claude åtkomst' },
  {
    ol: [
      'Koppla bokföring.ai till Claude med länken i guiden Koppla Claude. Den öppnar Claude med namn och adress ifyllda. Behåll inställningarna och lägg till kopplingen.',
      'Logga in i bokföring.ai när Claude ber om det.',
      'Appen frågar sedan vad Claude får göra. Allt är ifyllt utom Godkänn. Låt det vara så, så blir varje bokföring ett förslag som du själv godkänner.',
      'Koppla också din mejlkorg bland Claudes egna kopplingar.',
    ],
  },
  { p: 'Är bolaget nytt hos oss börjar du med den här prompten. I slutet får du länkar för att koppla banken och Skatteverket. Koppla åtminstone banken, för bokföraren arbetar utifrån den.' },
  { prompt: 'Ladda skillen onboarding från bokföring.ai och följ den för att lägga upp mitt bolag. Utgå från det du redan vet om mig och bolaget och fråga bara efter det som saknas. Håll det kort.' },
  { p: 'Berätta sedan om bolaget. Uppgifterna sparas i bokföring.ai och inte i chatten, så att alla roller kan läsa dem.' },
  { prompt: 'Ladda skillen company-facts-import från bokföring.ai och följ den. Spara det du vet om mitt bolag, men visa mig listan innan något sparas.' },
  { h: 'Steg 2: Tre roller' },
  { p: 'Kör varje prompt en gång för hand i en vanlig chatt och läs vad som kommer tillbaka. Lägg aldrig en prompt på schema innan du har sett den arbeta. Har du flera bolag börjar du varje prompt med "Arbeta bara i bolaget" och bolagets namn.' },
  { h3: 'Bokföraren' },
  { p: 'Går igenom banken varje morgon. Den ser hur samma leverantör har bokförts tidigare, matchar betalningar mot fakturor och frågar när den är osäker. Ligger mycket obokfört, kör den för hand några gånger först och ta en månad i taget.' },
  { prompt: 'Du är min bokförare. Ladda skillen bookkeep från bokföring.ai och följ den. Gå igenom alla bankrader som inte är bokförda. Matcha dem mot fakturor och kvitton som redan finns, och lägg varje bokföring som ett förslag till mig, med motivering. Är du osäker på en rad, gissa inte: skriv upp den med din fråga. Jag är inte med medan du arbetar, så vänta inte på svar. Avsluta med tre rader: föreslaget, matchat och det som behöver mig.' },
  { h3: 'Kvittojägaren' },
  { p: 'Tar köpen som saknar kvitto och letar efter vart och ett i din mejl. Leverantör, belopp och datum måste stämma.' },
  { prompt: 'Du är min kvittojägare. Ladda skillen kvittojakten-claude från bokföring.ai och följ den. Ta köpen från de senaste 14 dagarna som saknar kvitto, leta upp kvittona i min mejl, för in dem i bokföring.ai och lägg kopplingarna som förslag till mig. Passar två kvitton lika bra, välj inget av dem och säg till. Jag är inte med medan du arbetar, så vänta inte på svar. Avsluta med fyra grupper: hittade, osäkra, inte hittade och det jag måste hämta själv, med länk.' },
  { p: 'Bra att veta innan du lägger den på schema: Claude för in ett kvitto genom att vidarebefordra mejlet till bolagets adress i bokföring.ai, och frågar dig först. På schema finns ingen som svarar, så den kan hitta kvittona och vänta, eller hoppa över det steget. Du kan tillåta vidarebefordran för uppgiften. Låter du den fråga ser du i stället allt som lämnar din mejlkorg, och svarar ja på morgonen.' },
  { p: 'Vissa leverantörer mejlar aldrig sina fakturor, och papperskvitton finns inte i mejlen alls. Dem tar du med Kvittojakten för hand i Claudes app för datorn, som pelarsidan visar.' },
  { h3: 'Controllern' },
  { p: 'Allt som har ett sista datum: moms, lön och leverantörsfakturor. Den förbereder dem i god tid. Byt lönedagen i prompten mot er egen.' },
  { prompt: 'Du är min controller och sköter moms, lön och leverantörsfakturor. Lönedagen är den 25:e. Titta på mina nästa deadlines i bokföring.ai.\n\n- Ska momsen in inom 14 dagar: ladda quarterly-vat-review och förbered deklarationen så att jag kan granska den.\n- Är det högst 7 dagar till lönedagen: ladda payroll-monthly och förbered lönekörningen.\n- Ska arbetsgivardeklarationen in inom 7 dagar: säg vad som återstår.\n\nSedan leverantörsfakturorna. Kontrollera med bokforing_get_payments_availability om vi kan betala via banken. Kan vi det, ta de fakturor som är förfallna eller förfaller inom 10 dagar, hoppa över dem som redan ligger i en betalning och lägg resten med bokforing_prepare_payments, var och en på sitt förfallodatum. Är betalningsuppgifterna nya eller ändrade, eller ser fakturan konstig ut, lägg den inte utan skriv upp den. Kan vi inte betala via banken, lista vad som förfaller och när.\n\nMotivera allt du förbereder. Lämna, skicka, godkänn eller signera aldrig något. Börja med nästa deadline och dess datum, sedan det som behöver mitt ja. Är inget på gång, säg det på en rad. Jag är inte med medan du arbetar, så lista dina frågor i stället för att vänta.' },
  { p: 'Lönen tar mer än ett varv: du godkänner lönekörningen som den föreslår och ber den sedan fortsätta. Skatten räknas ut av bokföring.ai, inte av Claude. Att betala leverantörer från appen kräver Auto och en bank som går att betala från. Betalningarna signerar du med BankID, och deklarationerna lämnar du alltid själv.' },
  { h: 'Steg 3: Lägg dem på schema' },
  { p: 'I Claude väljer du Scheduled i menyn till vänster, sedan New task och Set up manually. Ge uppgiften ett namn, klistra in prompten, välj hur ofta och spara. Gör det för alla tre:' },
  {
    table: [
      ['Roll', 'Hur ofta', 'Klockan'],
      ['Bokföraren', 'Vardagar', '07.00'],
      ['Kvittojägaren', 'Varje fredag', '08.00'],
      ['Controllern', 'Varje måndag', '08.30'],
    ],
  },
  { p: 'Uppgifterna körs i Claudes moln, så datorn kan vara avstängd. Varje körning tar lite av din Claude-plan, så kör dem inte oftare än du behöver. Kvitton och deadlines behöver sällan en daglig körning.' },
  { p: 'På morgonen öppnar du bokföring.ai och går till Att göra och Att godkänna. Där ligger arbetet. Öppna ett förslag, läs bokföringen och motiveringen och godkänn. Är något fel avvisar du det och berättar för Claude vad som är rätt. Säg "kom ihåg det till nästa gång", så sparas en anteckning i bokföring.ai som alla roller följer. Vill du godkänna sådana anteckningar också slår du på Granska nya minnen i appen.' },
  { h: 'Fler roller' },
  { p: 'En analytiker bokför ingenting. Den visar kassan för de närmaste 30 dagarna, vad prenumerationerna kostar och vilka som har blivit dyrare, och hur förra månaden gick. En gång i veckan, på måndag morgon, räcker.' },
  { prompt: 'Du är min analytiker. Kör analyserna analys-kassaprognos, analys-kostnadskoll och analys-manadsoversikt från bokföring.ai och visa dem som en översikt. Varna överst om saldot går under en månads utbetalningar, säg vilka återkommande kostnader som har ökat och hur förra månaden gick mot samma månad förra året. Första måndagen i månaden: ladda också month-end-close för förra månaden och säg vad som hindrar att den låses. Ändra ingenting.' },
  { p: 'Eller en analys som är din egen. Byt frågan mot din.' },
  { prompt: 'Ladda skillen create-skill från bokföring.ai. Jag vill ha en egen analys: bruttomarginalen per månad, och hur en dålig månad ser ut för oss.' },
  { note: 'Kontrollerat den 12 december 2026. Menyer och planer i Claude och i bokföring.ai kan ändras. Claude görs av Anthropic, som inte har något med den här sidan att göra.' },
]

export default body
