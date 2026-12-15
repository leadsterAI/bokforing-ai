// The text of each guide on /lathund/<id>, by id. Kept apart from
// lathundGuides.ts so only the guide page loads it. **x** marks a menu or
// button name as the app shows it.

export type Block =
  | { p: string }
  | { h: string }
  /** start: the number of the first step, where a picture splits a list. */
  | { ol: string[]; start?: number }
  | { ul: string[] }
  | { fig: Figure }
  /** A table inside the steps, as theirs: the first row is the head. */
  | { table: string[][] }

/**
 * A picture of the app between two steps, as theirs: public/lathund/<src>.webp, 2200 px wide
 * (the app stand-in at 1100 x h/2 px, taken twice as sharp, lossless).
 */
export type Figure = { src: string; alt: string; caption: string; h: number }

export type GuideBody = {
  /** "Du behöver": what to have at hand before starting. */
  needs?: string[]
  blocks: Block[]
  /** "Bra att veta". */
  tips?: string[]
  /** Ids of the guides under "Läs sen". */
  related: string[]
}

export const BODIES: Record<string, GuideBody> = {
  'flytta-fran-fortnox': {
    needs: [
      'Fortnox Integration, ett tillägg ni beställer i Fortnox',
      'Någon vars Fortnox-konto når bokföringen och fakturorna',
    ],
    blocks: [
      {
        p: 'Lägger ni in ert första bolag frågar appen **Var fanns bokföringen innan?** direkt efteråt. Svarar ni Fortnox där leder appen er genom samma steg som nedan.',
      },
      { h: 'Innan ni börjar' },
      {
        p: 'Kopplingen kräver Fortnox Integration, som kostar extra hos Fortnox. Tillägget beställs under Tilläggsbeställning, som öppnas från företagsnamnet högst upp i Fortnox. Logga sedan in i Fortnox som någon som ser både bokföringen och fakturorna, till exempel er redovisningskonsult.',
      },
      { h: 'Flytta' },
      {
        ol: [
          '**Bokföring › Import och flytt.** På raden **Hämta från annat system** trycker ni **Fortnox**, eller **Annat system** för hela listan.',
        ],
      },
      {
        fig: {
          src: 'flytta-fran-fortnox/1-hamta-fran-system',
          alt: 'Rutan Hämta från annat system, med Fortnox överst i listan',
          caption: 'Hämta från annat system. Fortnox står först i listan.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Fortnox › Logga in i Fortnox.** Godkänn åtkomsten i fönstret från Fortnox, så stänger det sig självt.',
          '**Räkenskapsår att hämta.** Appen bockar i de tre senaste åren, och varje körning tar högst sex. Har Fortnox fler år än så väljer appen de äldsta först, och resten tar ni i nästa körning.',
          '**Fortsätt till granskning** när kontona är kopplade mot kontoplanen. De flesta kopplas av sig själva, så se framför allt över de osäkra.',
          '**Vad vill du importera?** Här väljer ni vilka register och fakturor som följer med. Tryck sedan **Starta migrering** och bekräfta.',
          '**Hämta underlag** på Fortnox-raden lägger kvitton och fakturor på de verifikat de hör till. Ber sidan om arkivet trycker ni **Koppla om Fortnox**; i Fortnox ger ni då åtkomst till Arkiv och Koppla fil.',
        ],
        start: 2,
      },
    ],
    tips: [
      'Ingenting skrivs tillbaka till Fortnox. Bokför ni vidare där en tid kan ni slå på **Hämta nya verifikationer från Fortnox varje natt** på Fortnox-raden; den stoppar om en redan hämtad verifikation ändras i Fortnox.',
      'Bara obetalda leverantörsfakturor hämtas, eftersom de betalda redan finns som verifikat. Bocka i **Hämta även betalda (tar längre tid)** om ni vill ha hela registret.',
      'En faktura från ett räkenskapsår som inte importeras hoppas över.',
      'Trycker ni aldrig **Hämta underlag** startar hämtningen av sig själv en stund efter flytten.',
    ],
    related: ['underlag-fran-gamla-systemet', 'koppla-banken', 'gor-om-migreringen'],
  },
  'flytta-fran-bokio': {
    needs: [
      'Bokio Plus, Premium eller Business, eftersom Basic saknar egna integrationer',
      'SIE4-filer ur Bokio, en för varje år',
    ],
    blocks: [
      {
        p: 'Verifikaten kan Bokio inte lämna ut via kopplingen, så de kommer med SIE-filerna. Kopplingen sköter resten, alltså register, fakturor och underlag.',
      },
      { h: 'Bokföringen, år för år' },
      {
        ol: [
          '**Bokföring › Import och flytt.** Släpp SIE-filen för det äldsta året i rutan överst, eller tryck **SIE-fil** under den och välj filen.',
        ],
      },
      {
        fig: {
          src: 'flytta-fran-bokio/1-import-och-flytt',
          alt: 'Sidan Import och flytt med rutan för filer, SIE-fil under den och raden Hämta från annat system',
          caption: 'Import och flytt. Börja med SIE-filerna och ta sedan Hämta från annat system.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Fortsätt** efter förhandsvisningen, se över kontona och tryck **Starta import**. Sedan kan ni stänga sidan; importen syns under **Importhistorik**.',
          '**Ny import** för varje följande år, ett i taget.',
        ],
        start: 2,
      },
      {
        fig: {
          src: 'flytta-fran-bokio/2-ladda-upp-sie',
          alt: 'Steget Ladda upp SIE-fil, med en yta att släppa filen på',
          caption: 'Läs in ett år i taget och börja med det äldsta.',
          h: 1360,
        },
      },
      { h: 'Kunder, fakturor och underlag från Bokio' },
      {
        ol: [
          '**Bokföring › Import och flytt.** På raden **Hämta från annat system** trycker ni **Bokio**. Står det **SIE krävs först** behöver SIE-filerna läsas in innan.',
          '**Integrationstoken** och **Företags-ID.** Skapa en token med alla läsbehörigheter under API Tokens i Bokios inställningar. Företags-ID står i webbadressen när bolagets översikt är öppen i Bokio.',
          '**Anslut**, och välj under **Vad vill du importera?** vad som ska med. Tryck **Starta migrering**.',
          '**Hämta underlag** när flytten är klar, så får verifikaten sina kvitton och fakturor från Bokio.',
        ],
      },
    ],
    tips: [
      'Nyckeln till Bokio behövs bara för att läsa. När allt är hämtat tar ni bort den med **Ta bort nyckeln** på Bokio-raden.',
      'Fortsatte bokföringen i Bokio en tid? Läs in en färsk SIE-fil för samma år och välj **Lägg till nya verifikat**; verifikat som redan finns hoppas över.',
      'Kopplingen tar bara fakturor från år som redan finns i bokföringen. Läs därför in alla år först.',
      'Vänta med att stänga åren tills underlagen har kommit in, för ett stängt år tar inte emot fler.',
    ],
    related: ['underlag-fran-gamla-systemet', 'koppla-banken', 'gor-om-migreringen'],
  },
  'flytta-fran-visma-eller-sie': {
    needs: [
      'SIE4-filer ur det gamla systemet, en för varje år',
      'För kopplingen till Spiris: API:et påslaget i Spiris',
    ],
    blocks: [
      {
        p: 'SIE är formatet som de större bokföringsprogrammen i Sverige exporterar till, så vägen fungerar oavsett vilket system ni lämnar.',
      },
      { h: 'Ta ut SIE-filerna' },
      { p: 'Ta ut en SIE4-fil för varje räkenskapsår ur det gamla programmet.' },
      {
        ul: [
          '**Spiris Bokföring & Fakturering**, tidigare Visma eEkonomi: **Inställningar › Import och export › SIE, import och export av bokföringsdata › Ny export**.',
          '**Visma Administration:** **Arkiv › Export › SIE**, och välj SIE 4.',
          '**Andra program:** exporten till SIE 4 brukar ligga bland inställningarna eller rapporterna.',
        ],
      },
      { h: 'Läs in bokföringen år för år' },
      {
        ol: [
          '**Bokföring › Import och flytt.** Släpp SIE-filen för det äldsta året i rutan överst, eller tryck **SIE-fil** under den och välj filen.',
        ],
      },
      {
        fig: {
          src: 'flytta-fran-bokio/2-ladda-upp-sie',
          alt: 'Steget Ladda upp SIE-fil, med en yta att släppa filen på',
          caption: 'Läs in ett år i taget och börja med det äldsta.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Fortsätt** efter förhandsvisningen, se över kontona och tryck **Starta import**.',
          '**Ny import** för nästa år när det förra är klart. När importen väl har startat kan sidan stängas.',
        ],
        start: 2,
      },
      { h: 'Koppla Spiris, om ni vill' },
      {
        ol: [
          '**Bokföring › Import och flytt.** På raden **Hämta från annat system** heter Spiris Visma: tryck **Visma** och sedan **Logga in i Visma**.',
          '**Vad vill du importera?** Bocka i det som ska med, till exempel kunder och fakturor, och starta med **Starta migrering**.',
          '**Hämta underlag** efteråt, så kommer kundfakturornas PDF:er med.',
        ],
      },
      {
        p: 'Kvitton och andra underlag följer inte med kopplingen. Dem lägger ni på verifikaten som filer, under **Underlag till importerade verifikat**.',
      },
    ],
    tips: [
      'Spiris lämnar bara ut uppgifter när API:et är aktiverat under Inställningar, Appar och tillägg. Mindre Spiris-abonnemang behöver det extra tillägget Integration. Välj inte heller något standardföretag i menyn uppe till höger.',
      'SIE-filen saknar momskoder. Ta ut kontoplanen ur Spiris som CSV för samma år, under Inställningar, Import och export, och välj den med **Välj kontoplan** när kontona kopplas.',
      'Balanserar inte den ingående balansen? Oftast har förra årets resultat aldrig bokats om till eget kapital; SpeedLedger lägger det till exempel på 9030 eller 9031. Rätta i det gamla programmet, eller välj **Lägg in ingående balanser för hand**.',
      'Läs in åren i ordning. Har ett år redan en bokförd ingående balans används inte filens.',
      'Är exporten en zip-fil packar ni upp den först. Appen läser bara själva SIE-filen.',
    ],
    related: ['underlag-fran-gamla-systemet', 'koppla-banken', 'gor-om-migreringen'],
  },
  'underlag-fran-gamla-systemet': {
    needs: [
      'Verifikaten från det gamla systemet redan inlästa',
      'Från andra system: underlagen som filer, med verifikatnumret i filnamnet',
    ],
    blocks: [
      { h: 'Fortnox' },
      {
        ol: [
          '**Bokföring › Import och flytt.** På raden **Hämta från annat system** trycker ni **Annat system**; Fortnox finns i listan **Aktiva anslutningar**.',
          '**Hämta underlag** finns på raden för Fortnox. Visar raden i stället **Koppla Fortnox igen**, börja med den.',
          '**Koppla om Fortnox** om sidan ber om tillgång till arkivet. I Fortnox ger ni sedan åtkomst till Arkiv och Koppla fil.',
          '**Hämta 40 underlag**, eller det antal sidan hittar, startar hämtningen. Den går vidare även om fliken stängs.',
        ],
      },
      {
        p: 'Att hämta igen ger inga dubbletter, för det som redan sitter på ett verifikat lämnas. Nya underlag i Fortnox tar ni med **Hämta igen**.',
      },
      { h: 'Bokio' },
      {
        p: 'Bokio-raden under **Aktiva anslutningar** har samma knapp, **Hämta underlag**. Det Bokio har sparat läggs på verifikaten som SIE-filerna skapade.',
      },
      { h: 'Spiris och andra system' },
      {
        ol: [
          '**Bokföring › Import och flytt.** Under rutan för filer trycker ni **Underlag till importerade verifikat**.',
          '**Vilket räkenskapsår gäller underlagen?** Ange året, och hämta filerna med **Välj mapp** eller **Välj filer**.',
        ],
      },
      {
        fig: {
          src: 'underlag-fran-gamla-systemet/1-underlag-till-verifikat',
          alt: 'Steget Välj filer i Underlag till importerade verifikat, med valet av räkenskapsår och knapparna Välj mapp och Välj filer',
          caption: 'Välj ett år åt gången. Varje filnamn behöver verifikatnumret från det gamla systemet.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Granska** visar vilket verifikat varje fil hamnar på. Fyll i numret från det gamla systemet där filnamnet inte gick att läsa.',
          '**Koppla** sätter fast varje fil på verifikatet den hör till.',
        ],
        start: 3,
      },
    ],
    tips: [
      'Filnamnet måste innehålla verifikatnumret från det gamla systemet, som A31.pdf eller 2024-A-31.pdf.',
      'Appen tar emot PDF och bilder i JPEG, PNG eller WebP. Ligger filerna i en zip, packa upp den innan.',
      'Pekar en fil på en låst period kopplas den inte förrän perioden är upplåst. Stäng därför åren sist.',
      'En koppling till ett bokfört verifikat går inte att flytta efteråt.',
      'Filer utan träff kopplas inte. De kan i stället laddas upp under **Dokument › Inkommande**.',
    ],
    related: ['flytta-fran-fortnox', 'flytta-fran-visma-eller-sie', 'kvitton-och-underlag'],
  },
  'koppla-banken': {
    needs: [
      'Någon med BankID och behörighet till kontona i banken',
      'Abonnemang, eller ett kort inlagt under provperioden',
    ],
    blocks: [
      {
        ol: [
          '**Pengar › Inställningar › Bank.** Inställningar är den sista raden i Pengar-menyn. Tryck **Koppla bank**.',
        ],
      },
      {
        fig: {
          src: 'koppla-banken/1-bank',
          alt: 'Inställningarna för Bank, med knappen Koppla bank',
          caption: 'Pengar › Inställningar › Bank. Varje bank kopplas för sig här.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Sök bank** och välj banken i listan. Har ni en sparbank väljer ni **Swedbank och sparbankerna** och sedan er bank.',
          '**Skanna med BankID-appen**, eller tryck **Öppna BankID** på samma enhet. En del banker frågar två gånger, först vem ni är och sedan om kontona får läsas; andra skickar er till sin egen sida.',
          '**Aktivera kopplingen** när ni har bockat i kontona som ska bokföras. Vart och ett får ett bokföringskonto, och för det första i kronor föreslås 1930.',
          '**Pengar › Bankrader.** Historiken hämtas direkt, så långt bakåt som banken lämnar ut. Sedan kommer nya transaktioner två gånger per dygn, eller med en gång om ni trycker **Synka nu**.',
        ],
        start: 2,
      },
    ],
    tips: [
      'Varje bank är en egen koppling, med en egen BankID-signering. Två bankkonton ingår i abonnemanget, och varje konto därutöver kostar 20 kr i månaden.',
      'Har någon annan behörigheten i banken finns **Skicka länk till firmatecknare** i menyn på bankraden under **Inställningar › Kopplingar**. Länken fungerar en gång under 7 dagar, utan inloggning.',
      'Kopplingen gäller i högst 180 dagar. Två veckor före slutet kommer ett mejl, och **Förnya** finns på bankens rad under **Pengar › Inställningar › Bank**.',
      'Bankerna har egna krav: Handelsbanken vill att tredjepartsåtkomst redan är påslagen i internetbanken, i Swedbank väljer ni bolaget i BankID-frågan så att det inte blir privatkontona, och hos Nordea måste den som godkänner vara en företagsanvändare med den rätten.',
      'Saknas banken i listan går kontoutdrag att läsa in som fil under **Bokföring › Import och flytt**: släpp filen i rutan, eller tryck **Bankfil**. Där finns också format för PayPal, Pleo och Wise.',
    ],
    related: ['koppla-skatteverket', 'godkann-forslag', 'kvitton-och-underlag'],
  },
  'koppla-skatteverket': {
    needs: ['BankID för den som tecknar firman, i enskild firma ägaren', 'Abonnemang eller provperiod'],
    blocks: [
      {
        ol: [
          '**Skatt › Inställningar › Skatteverket.** Inställningar är den sista raden i Skatt-menyn.',
          '**Ombud för företaget.** Tryck på knappen som utser appen till ombud. Skatteverkets e-tjänst öppnas med bolaget och rollerna förvalda, och firmatecknaren signerar där med BankID.',
        ],
      },
      {
        fig: {
          src: 'koppla-skatteverket/1-skatteverket',
          alt: 'Inställningarna för Skatteverket med avsnitten Ombud för företaget och Signera deklarationer',
          caption: 'Som ombud hämtar appen skattekontot själv. Deklarationer skickas med BankID, under Signera deklarationer.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Klart** eller **Väntar på Skatteverket** står det när ni kommer tillbaka. Väntar det kontrollerar appen själv varje timme, och **Öppna länken igen** finns om signeringen inte blev klar.',
          '**Signera deklarationer.** Ska moms och AGI kunna skickas härifrån trycker ni **Anslut med BankID** och godkänner alla behörigheter på Skatteverkets sida.',
          '**Skatt › Skattekonto** visar sedan saldo och transaktioner, som hämtas varje timme.',
        ],
        start: 3,
      },
    ],
    tips: [
      'Står det **Saknar en behörighet** behöver signeringen göras om. Länken har då båda rollerna ifyllda.',
      'Inloggningen under **Signera deklarationer** håller i ungefär tio timmar, så räkna med en ny BankID-inloggning vid varje deklaration.',
      'Med **Koppla från** slutar appen hämta, men hos Skatteverket står den kvar som ombud tills ni tar bort den i e-tjänsten Ombud och behörigheter.',
      'INK2 och NE lämnar ni som SRU-filer hos Skatteverket; de går inte genom kopplingen.',
      'Ett nystartat bolag har ibland inget skattekonto än. Appen frågar då Skatteverket igen av sig själv.',
    ],
    related: ['momsdeklaration', 'kor-lonen', 'koppla-banken'],
  },
  'koppla-din-ai': {
    needs: ['Inloggning till Claude, ChatGPT eller Grok', 'För ChatGPT: Plus, Pro eller Business'],
    blocks: [
      {
        ol: [
          '**Agenter › Koppla en agent.** Ikonen för Agenter finns nederst i raden till vänster.',
        ],
      },
      {
        fig: {
          src: 'koppla-din-ai/1-koppla-en-agent',
          alt: 'Sidan Koppla en agent med kortet Koppla Claude till bokföringen och knappen Anslut till Claude',
          caption: 'Koppla en agent. ChatGPT och de andra tjänsterna står längre ner, under Använder du något annat?',
          h: 1360,
        },
      },
      {
        ol: [
          '**Eget konto › Anslut till Claude.** I claude.ai är kopplingens namn och adress redan ifyllda; godkänn med Add.',
          '**Godkänn** är det enda som inte är förvalt efter inloggningen. Lämnar ni den tom väntar allt som ska bokföras på er.',
          '**Tillåt åtkomst.** Har ni flera bolag väljer ni först **Läsa och skriva**, **Bara läsa** eller **Ingen åtkomst** för vart och ett.',
        ],
        start: 2,
      },
      {
        p: 'Prova sedan i en ny chatt i Claude, till exempel med frågan ”Vilket bolag är jag kopplad till?”.',
      },
      {
        p: 'Använder ni ChatGPT eller Grok finns de under **Använder du något annat?**, med stegen för varje tjänst. I ChatGPT slår ni först på Utvecklarläge.',
      },
      {
        p: 'Inom Claude Team eller Enterprise lägger en ägare till appen en gång för hela organisationen. Sedan kopplar var och en sitt eget konto med Connect; i appen väljer ni då **Team eller Enterprise**.',
      },
    ],
    tips: [
      'Förslagen från AI:n samlas under **Att göra › Att godkänna** och bokförs först när någon godkänner dem.',
      'Med **Godkänn** ibockad godkänner AI:n själv. Tryck då **Ingen beloppsgräns** på kopplingens rad och ange ett belopp; det som är större väntar på en person.',
      'Vill ni ändra behörigheter tar ni bort kopplingen med **Koppla från** och ansluter på nytt.',
      'En agent ni har kopplat själva påverkas inte av **AI-funktioner** under **Inställningar › Datadelning och AI**, som bara styr appens egen AI.',
    ],
    related: ['godkann-forslag', 'kvitton-och-underlag', 'bjud-in-redovisningskonsult'],
  },
  'bjud-in-redovisningskonsult': {
    needs: ['Att ni själva är Ägare eller Admin', 'Personens e-postadress'],
    blocks: [
      {
        ol: [
          '**Inställningar › Användare.** Tryck **Bjud in** högst upp.',
        ],
      },
      {
        fig: {
          src: 'bjud-in-redovisningskonsult/1-anvandare',
          alt: 'Sidan Användare under Inställningar, med knappen Bjud in',
          caption: 'Inställningar › Användare. Här står alla som har tillgång till bolaget.',
          h: 1360,
        },
      },
      {
        ol: [
          '**E-postadress.** Skriv adressen personen ska logga in med.',
          '**Roll.** Välj vad personen får göra:',
        ],
        start: 2,
      },
      {
        table: [
          ['Roll', 'För', 'Kan'],
          ['Läsbehörighet', 'Revisorn', 'Läsa allt, men ändra ingenting'],
          ['Fakturering', 'Den som bara fakturerar', 'Kunder, offerter, order, fakturor och artiklar. Bokföring, bank, lön och dokument syns inte'],
          ['Medlem', 'Konsulten som bokför', 'Allt i bokföringen, även bank och deklarationer, men inte bjuda in eller ta bort andra'],
          ['Admin', 'Den som sköter det åt er', 'Som Medlem, och dessutom bestämma vem som har tillgång'],
        ],
      },
      {
        fig: {
          src: 'bjud-in-redovisningskonsult/2-bjud-in',
          alt: 'Rutan Bjud in användare med fälten E-postadress och Roll',
          caption: 'Adressen och rollen. Rollen går att byta senare.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Bjud in** skickar ett mejl med en länk. Där skapar personen ett konto, eller loggar in med sitt befintliga.',
        ],
        start: 4,
      },
    ],
    tips: [
      'Inbjudan går ut efter 24 timmar. Knappen på personens rad skickar en ny länk, och **Kopiera inbjudningslänk** låter er dela den själva.',
      'Personen kommer bara åt det här bolaget, och rollen går att byta efteråt.',
      'Tar ni bort någon med papperskorgen sker det på en gång; appen frågar inte först.',
      'Vill en byrå ta in bolaget bland sina klienter dyker frågan upp under **Inställningar › Användare**, där ni godkänner eller avböjer.',
    ],
    related: ['koppla-din-ai', 'godkann-forslag', 'arsredovisning-till-bolagsverket'],
  },
  'gor-om-migreringen': {
    needs: ['Att ni är bolagets Ägare', 'Ett bolag som lades in för högst 90 dagar sedan'],
    blocks: [
      {
        p: 'Det som finns arkiveras och låses, och flytten görs om i en tom kopia av bolaget där verifikaten numreras från 1 igen.',
      },
      {
        ol: [
          '**Inställningar › Kopplingar.** Ta först bort banken med **Koppla bort** och Skatteverket med **Koppla från**. Med en aktiv bankkoppling eller ombudet kvar stoppas omstarten.',
          '**Inställningar › Företagsuppgifter › Riskzon.** Raden **Gör om migrering** har knappen **Starta om**. Riskzonen syns bara för ägaren.',
        ],
      },
      {
        fig: {
          src: 'gor-om-migreringen/1-riskzon',
          alt: 'Avsnittet Riskzon under Företagsuppgifter, med raden Gör om migrering och knappen Starta om',
          caption: 'Längst ner på Företagsuppgifter. Riskzonen visas bara för ägaren.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Självservice är blockerad** följs av skälen. När de är åtgärdade går det att försöka igen.',
          '**Varför behöver migreringen göras om?** Svara med minst 20 tecken, kryssa i de två bekräftelserna och skriv in bolagets namn innan ni trycker **Arkivera och börja om**.',
          '**Import och flytt** visas i den nya kopian, och kopplingen till det gamla systemet följer med. Med Fortnox tar ni **Fortsätt importen**; med Bokio eller Spiris läser ni först in SIE-filerna och väljer sedan **Kör migreringen igen**.',
          '**Pengar › Inställningar › Bank** och **Skatt › Inställningar › Skatteverket**: koppla banken och Skatteverket på nytt.',
        ],
        start: 3,
      },
    ],
    tips: [
      'Inget raderas. Det gamla bolaget laddas ner som zip med **Ladda ner arkiv**, under **Föregående migrering** på **Inställningar › Företagsuppgifter** i den nya kopian.',
      'Den nya kopian är tom tills flytten körts om, och det är flytten som tar tillbaka kunder, leverantörer och fakturor. Det ni skapade efter flytten finns kvar i arkivet.',
      'Spärrar som inte går att ta bort själv: bolaget är äldre än 90 dagar, ett räkenskapsår är låst eller stängt, eller något har lämnats in till Skatteverket eller Bolagsverket.',
      'Gäller felet ett enda år räcker det att läsa in dess SIE-fil igen och välja **Ersätt tidigare import efter granskning**. Den gamla importen makuleras då med storno, i samma bolag.',
    ],
    related: ['flytta-fran-fortnox', 'flytta-fran-bokio', 'flytta-fran-visma-eller-sie'],
  },
  'kvitton-och-underlag': {
    needs: ['Kvitton och fakturor som PDF eller foto', 'Abonnemang, för inkorgsadressen och WhatsApp'],
    blocks: [
      {
        p: 'Allt kommer in på ett och samma ställe, **Dokument › Inkommande**. Där läses det av och paras ihop med bankraden det hör till.',
      },
      { h: 'Ladda upp' },
      {
        ol: [
          '**Dokument › Inkommande.** Tryck **Ladda upp**, eller släpp filerna var som helst på listan. Flera på en gång går bra.',
        ],
      },
      {
        p: 'PDF och bilder går bra, upp till 10 MB per fil. På mobilen fungerar samma sida i webbläsaren, och där kan ni fota kvittot direkt.',
      },
      { h: 'Skicka med mejl' },
      {
        ol: [
          '**Lägg till brevlåda.** På raden **Inkorgsadress** står bolagets egen adress. Tryck **Kopiera**, eller **Skapa adress** om den inte finns än.',
          '**Mejla eller vidarebefordra** kvitton och fakturor dit. Ange gärna adressen som fakturamottagare hos leverantörerna.',
        ],
      },
      {
        p: 'Med **+lev** före @ hamnar mejlet bland leverantörsfakturorna, och med **+ver** bland övriga underlag. Ett mejl utan bilaga, som ett kvitto från en app, sparas som underlag i sig.',
      },
      { h: 'Via WhatsApp eller Kivra' },
      {
        ul: [
          '**WhatsApp:** under **Lägg till brevlåda** trycker ni **Koppla** på WhatsApp-raden och följer stegen. Sedan skickar ni bilder och PDF:er i chatten.',
          '**Kivra:** tryck **Anslut** på Kivra-raden och aktivera bokföring.ai i Kivra. Fakturor till företagets Kivra hämtas sedan av sig själva.',
        ],
      },
    ],
    tips: [
      '**Behöver dig** visar det som väntar på ett svar från er, till exempel vem som betalade.',
      '**Saknar underlag** visar köp på företagskontot som inte har något kvitto. Släpp kvittot på raden det hör till.',
      'Något som inte ska vara här tar ni bort med **Ta bort ur Inkorgen** på dokumentet. Det sparas i arkivet och finns under **Senast borttagna**.',
      'Foton i HEIC tas emot men kan inte läsas av än. Skicka dem som JPEG eller PDF.',
      'Någon import från Google Drive finns inte. Markera filerna i mappen och dra in alla på en gång i stället.',
    ],
    related: ['godkann-forslag', 'koppla-banken', 'koppla-din-ai'],
  },
  'godkann-forslag': {
    needs: ['Rollen Ägare, Admin eller Medlem', 'Abonnemang, eller en egen AI kopplad'],
    blocks: [
      {
        ol: [
          '**Att göra › Att godkänna.** Här väntar varje förslag tills någon säger ja eller nej.',
        ],
      },
      {
        fig: {
          src: 'godkann-forslag/1-att-godkanna',
          alt: 'Sidan Att godkänna med förslagen i en lista och knappen Godkänn på vart och ett',
          caption: 'Att godkänna. Varje förslag visar kontona det bokför och varför.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Granska en i taget.** Varje förslag visas med underlaget, verifikatet det bokför och en rad om varför. Med piltangenterna går ni till nästa.',
          '**Godkänn** bokför förslaget direkt som ett verifikat.',
          '**Godkänn, kan inte ångras** visas för förslag som inte går att ta tillbaka. Tryck en gång till för att godkänna.',
          '**Avvisa** öppnar en ruta där ni anger **Anledning**, till exempel Fel belopp eller Dubblett. En notering hjälper agenten att göra rätt nästa gång.',
        ],
        start: 2,
      },
    ],
    tips: [
      'Blev något fel efter godkännandet rättar ni verifikatet med **Rätta** under **Bokföring › Verifikat**. Rättelsen läggs till som ett nytt verifikat.',
      'Efter 30 dagar utan beslut stängs ett förslag av sig självt, utan att något bokförs.',
      'Avgjorda förslag finns under fliken **Historik** och under **Att göra › Gjort**.',
      'Fliken **Kan inte ångras** samlar förslag som inte går att ta tillbaka.',
      'Den som har **Läsbehörighet** kan läsa förslagen men inte besluta om dem.',
    ],
    related: ['koppla-din-ai', 'kvitton-och-underlag', 'koppla-banken'],
  },
  'skicka-faktura': {
    needs: [
      'Betalningsuppgifter under **Inställningar › Fakturor**, som bankgiro eller bankkonto',
      '**Inställningar › Företagsuppgifter** med bolagets namn och adress',
    ],
    blocks: [
      { h: 'Första gången' },
      {
        p: 'Lägg in betalningsuppgifterna under **Inställningar › Fakturor** och bolagets adress under **Inställningar › Företagsuppgifter**. Saknas något går fakturan inte att skicka, och appen säger vad som fattas.',
      },
      { h: 'Skicka' },
      {
        ol: [
          '**Försäljning › Ny faktura.** Kunden söker ni fram, och en ny kund lägger ni till direkt med **Skapa kund**. Har kunden en referens hör den hemma i **Er referens**.',
          '**Lägg till rad** för varje rad på fakturan. Skriv fritt, eller hämta en vara ur artikelregistret med **Välj artikel**.',
        ],
      },
      {
        fig: {
          src: 'skicka-faktura/1-ny-faktura',
          alt: 'Fakturaeditorn med kund, en rad och förhandsgranskningen bredvid',
          caption: 'Ny faktura. Till höger syns fakturan som kunden kommer att få.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Skicka och bokför** överst på sidan skickar fakturan med e-post; med kontantmetoden heter knappen **Skicka**. I menyn intill väljer ni andra sätt, som **Skicka som e-faktura (Peppol)**, **Kivra**, **Billo** eller **Markera som skickad och ladda ner**.',
          '**Bilagor** finns i rutan som kommer upp innan något skickas. Där följer en tidrapport eller specifikation med via **Bifoga filer** eller **Välj från arkivet**.',
        ],
        start: 3,
      },
      {
        p: 'Fakturans status, historiken och **Skapa kreditfaktura** finns sedan på fakturans egen sida.',
      },
      { h: 'E-faktura till kommuner, regioner och företag' },
      {
        ol: [
          '**Försäljning › Inställningar › E-faktura via Peppol.** Tryck **Beställ Peppol**. När tillägget är öppnat kan ni välja Peppol när ni skickar.',
          '**Er referens**, eller märkningen, behöver vara ifylld. Offentliga kunder kräver en referens, och utan den kommer e-fakturan inte fram.',
        ],
      },
    ],
    tips: [
      'En faktura kan få högst 10 bilagor och 25 MB totalt. Med e-post går PDF, bilder och Office-filer, men via Peppol bara PDF.',
      'Dokument under **Underlag** på fakturan, som grossistens faktura för materialet, stannar hos er och följer inte med till kunden.',
      'Har kommunen inte fått fakturan? Läs statusen under **Peppol** på fakturans sida. Står det **Levererad till mottagarens operatör** har den nått kundens system. Många kommuner tar emot på ett GLN-nummer, och det lägger ni i fältet **Peppol-id** på kunden.',
      'En felaktig faktura krediterar ni med **Skapa kreditfaktura** på fakturan, och gör sedan en ny.',
    ],
    related: ['godkann-forslag', 'kvitton-och-underlag', 'momsdeklaration'],
  },
  'momsdeklaration': {
    needs: [
      'BankID för den som får företräda bolaget hos Skatteverket',
      'För direkt inlämning: abonnemang eller provperiod',
    ],
    blocks: [
      {
        ol: [
          '**Skatt › Moms.** Välj perioden. Stegen överst leder er genom deklarationen i fyra delar.',
          '**Kontrollera** listar fel och varningar. Felen rättar ni, och en varning som ni har kollat stänger ni med **Markera som granskad**.',
          '**Granska** visar deklarationen som den kommer att se ut hos Skatteverket. Summan i ruta 49 är det som ska betalas, eller betalas tillbaka.',
        ],
      },
      {
        fig: {
          src: 'momsdeklaration/1-moms',
          alt: 'Momssidan med stegen Kontrollera, Granska, Bokför och Lämna in, och periodens rutor',
          caption: 'Stegen står överst. Ruta 49 längst ner visar vad ni betalar eller får tillbaka.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Bokför** gör momsredovisningen till ett verifikat: tryck **Skapa verifikat**, så förs periodens moms över till 2650.',
          '**Lämna in › Skicka till Skatteverket.** Är appen inte ansluten än börjar ni med **Anslut med BankID**.',
          '**Signera med BankID hos Skatteverket.** Fram till signaturen ligger deklarationen låst som utkast hos Skatteverket. Kvittensen hämtas sedan in automatiskt.',
        ],
        start: 4,
      },
      {
        fig: {
          src: 'momsdeklaration/2-lamna-in',
          alt: 'Steget Lämna in på momssidan, med knapparna Skicka till Skatteverket, Ladda ner och Markera som inlämnad',
          caption: 'Lämna in skickar deklarationen. Under Ladda ner finns filen om ni hellre lämnar in själva.',
          h: 1000,
        },
      },
      {
        p: 'Utan abonnemang går deklarationen in som fil. Välj **Ladda ner › Fil för uppladdning (XML)** och ladda upp den under Deklarera via fil på skatteverket.se; **Markera som inlämnad** tar sedan sidan vidare till nästa period.',
      },
    ],
    tips: [
      'Obokade bankrader räknas inte in. Gå igenom **Pengar › Bankrader** innan ni deklarerar.',
      '**Momsredovisningsperiod** ställer ni in under **Inställningar › Moms och skatt**, enligt Skatteverkets beslut.',
      'Ändras bokföringen efter inlämningen säger sidan det. Ändringen når inte Skatteverket av sig själv.',
      'En varning som är markerad som granskad kommer tillbaka om underlaget ändras.',
      'Med betalningar via banken betalar ni in momsen till skattekontot direkt från sidan, med **Betala via banken**.',
    ],
    related: ['koppla-skatteverket', 'koppla-banken', 'kor-lonen'],
  },
  'kor-lonen': {
    needs: [
      'Bolaget registrerat som arbetsgivare hos Skatteverket',
      'För varje anställd: personnummer, kommun och bankkonto',
    ],
    blocks: [
      { h: 'En gång per anställd' },
      {
        ol: [
          '**Löner › Anställda › Ny anställd.** Formuläret tar namn, personnummer, anställning, lön och bankkonto. Skattetabellen fylls i när ni väljer kommun, och ni sparar med **Skapa anställd**.',
        ],
      },
      { h: 'Sedan varje månad' },
      {
        ol: [
          '**Löner › Lönekörningar › Starta lönekörning.** Knappen visar vilken månad den skapar, och under pilen finns månaderna före. Körningen skapas som ett utkast.',
        ],
      },
      {
        fig: {
          src: 'kor-lonen/1-lonekorningar',
          alt: 'Sidan Lönekörningar med en rad för varje månad',
          caption: 'Lönekörningar. En påbörjad körning öppnar ni från listan, och nästa månad startar ni uppe till höger.',
          h: 1360,
        },
      },
      {
        ol: [
          '**Månadslön** i tabellen gäller bara den här körningen, så ändra där om månaden avviker. Öppna en anställd för frånvaro och för rader som milersättning, traktamente eller bonus, och tryck **Beräkna**.',
        ],
        start: 2,
      },
      {
        fig: {
          src: 'kor-lonen/2-lonekorning',
          alt: 'En lönekörning i utkast, med stegen Beräkna, Godkänn, Lönebesked, Betala, Bokför och AGI & skatt',
          caption: 'Körningens steg står överst och nästa steg i fältet längst ned. Siffrorna går att ändra tills den är godkänd.',
          h: 1440,
        },
      },
      {
        ol: [
          '**Till granskning** när siffrorna stämmer. Därefter godkänner någon körningen med **Godkänn**.',
          '**Betala via banken** skickar lönerna för signering med BankID. Utan den funktionen tar ni **Ladda ner betalfil** och lägger in filen i internetbanken.',
          '**Bokför** körningen när pengarna har gått ut.',
          '**Lämna in AGI › Lämna in till Skatteverket.** Saknas anslutning tar ni **Anslut med BankID** först. Deklarationen signeras sedan med BankID på Skatteverkets Mina sidor.',
          '**Inbetalning till Skattekontot.** Skatt och arbetsgivaravgifter betalar ni med **Betala via banken** eller en betalfil.',
        ],
        start: 3,
      },
      {
        p: 'Utan abonnemang skickas AGI:n inte härifrån. Ta **Ladda ner AGI-fil** och lämna filen själva hos Skatteverket.',
      },
    ],
    tips: [
      'AGI:n ska vara inne den 12:e i månaden efter utbetalningen. Är lönesumman under 40 miljoner kronor om året gäller den 17:e i januari och augusti.',
      'En anställd kan bara vara med i en körning per månad. Ska fler få lön samma månad startar ni en extra lönekörning för dem.',
      '**Utbetalningsdag** (dag 1–28) ställer ni in under **Inställningar › Löner**. Den gäller nya körningar.',
      'Visas inte Löner i menyn styrs det av **Betalar löner** under **Inställningar › Löner**, och av paketet Lön under **Inställningar › Anpassa**.',
      'En bokförd körning rättas med **Korrigera lönekörning (storno)**. Originalet vänds, en ny körning skapas, och AGI:n för perioden lämnas in på nytt.',
    ],
    related: ['koppla-skatteverket', 'koppla-banken', 'momsdeklaration'],
  },
  'arsredovisning-till-bolagsverket': {
    needs: [
      'Ett färdigt bokslut',
      'Datum och beslut från årsstämman',
      'En ledamot eller VD med BankID, som skriver under intyget',
    ],
    blocks: [
      {
        ol: [
          '**Bokföring › Bokslut.** När bokslutet är klart leder **Skapa årsredovisning** vidare, och därefter nås årsredovisningen också från **Rapporter › Fler rapporter › Årsredovisning**.',
          '**Företaget** till **Förvaltningsberättelse.** Gå igenom stegen i ordning och tryck **Godkänn och fortsätt** i vart och ett.',
          '**Underskrifter.** Lägg till styrelsen och VD. **Skicka för underskrift** låser versionen och ger var och en en länk för att skriva under med BankID; det går också att skriva under på papper.',
          '**Lämna in › Årsstämma.** Ange vilken dag stämman hölls och vad den beslutade om vinsten eller förlusten, och spara med **Spara stämman**. Saknas datumet stoppas inlämningen.',
          '**Skicka in till Bolagsverket.** Här anges avsändarens personnummer och uppgifterna om undertecknaren: personnummer, namn, roll och e-post.',
          '**Kontrollera och skicka in**, första gången **Godkänn villkoren och skicka in**, låter Bolagsverket kontrollera filen innan den laddas upp.',
          '**Fastställelseintyget skrivs under.** Bolagsverket mejlar den som ska skriva under, som signerar med BankID i deras e-tjänst. Inlämningen räknas från den signaturen.',
        ],
      },
    ],
    tips: [
      'Revisionsberättelsen, om bolaget har revisor, går in på egen hand: revisorn lämnar den från sitt program, eller så laddar ni upp revisorns iXBRL-fil med **Ladda upp revisionsberättelsen**.',
      'Bolagsverkets kontroll kan ge varningar eller fel. Varningar går att skicka förbi med **Skicka in trots varningar**; fel måste rättas först.',
      'Ändras något efter låsningen behövs **Lås ny version**, och styrelsen skriver under på nytt.',
      'Digitalt går det för aktiebolag med K2. K3 och ekonomiska föreningar lämnar in på papper, och appen visar hur.',
      'Står det **Oklar status** vid inlämningen, skicka inte igen förrän det är utrett.',
    ],
    related: ['momsdeklaration', 'bjud-in-redovisningskonsult', 'koppla-skatteverket'],
  },
}
