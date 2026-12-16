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
    // The bank connection is not here yet: the guide walks the way that works today, a statement
    // read in as a file (the app's own names: Bankfil, Importera … transaktioner, Importhistorik).
    needs: ['Kontoutdraget som fil ur internetbanken: CSV, Excel eller XML'],
    blocks: [
      {
        ol: ['**Ta ut kontoutdraget** som fil ur internetbanken, för den period ni vill bokföra.'],
      },
      {
        ul: [
          '**Swedbank:** Konton › Transaktioner › Exportera kontoutdrag (CSV).',
          '**SEB:** Konton › Transaktioner › Exportera (CSV).',
          '**Nordea:** Konton › välj konto › Transaktioner › Exportera (CSV).',
          '**Handelsbanken:** Konton › Transaktioner › Ladda ner (CSV).',
        ],
      },
      {
        start: 2,
        ol: [
          '**Bokföring › Import och flytt.** Släpp filen i rutan överst, eller tryck **Bankfil** under den och välj filen. Banken känns igen av sig själv.',
          '**Se över raderna** och vilket bokföringskonto de hör till, vanligtvis 1930, och tryck **Importera … transaktioner**. Rader som redan finns hoppas över.',
          '**Pengar › Bankrader.** Här väntar raderna på konto, och en rad som stämmer med en faktura får den föreslagen.',
        ],
      },
      {
        p: 'Läs in ett nytt utdrag när ni vill bokföra nästa period. En rad som redan är inläst läses inte in igen.',
      },
    ],
    tips: [
      'Filer från bland andra SEB, Swedbank och sparbankerna, Handelsbanken, Nordea, Länsförsäkringar, ICA Banken, Skandia, Avanza, Lunar, Northmill och Wise känns igen, liksom standardformatet camt.053. Andra CSV-filer läser ni in genom att välja kolumnerna själva.',
      'PayPal, Pleo och Mynt läses in som filer på samma sätt.',
      'Blev det fel fil? Under **Importhistorik** tar **Ångra** bort importens obokade rader, och sedan går filen att läsa in igen.',
    ],
    related: ['koppla-skatteverket', 'godkann-forslag', 'kvitton-och-underlag'],
  },
  'koppla-skatteverket': {
    // The Skatteverket connection is not here yet: the skattekonto comes in as a file, as the app's
    // own import page says (Mina sidor › Skattekonto › Kontohändelser › Ladda ner).
    needs: ['E-legitimation för att logga in på Skatteverkets Mina sidor'],
    blocks: [
      {
        ol: [
          '**Hos Skatteverket:** logga in på skatteverket.se och gå till **Mina sidor › Skattekonto › Kontohändelser › Ladda ner**.',
          '**Bokföring › Import och flytt.** Släpp filen i rutan; den känns igen som ett skattekontoutdrag. Första gången finns också **Importera kontoutdrag** direkt på **Skatt › Skattekonto**.',
          '**Importera** händelserna. De som redan finns på skattekontot hoppas över, så nästa gång räcker det att läsa in en ny fil.',
          '**Skatt › Skattekonto** visar sedan händelserna från filen.',
        ],
      },
    ],
    tips: [
      'Moms och AGI lämnar ni in på Skatteverkets webbplats, med underlaget härifrån. Hur det går till står i **Lämna momsdeklarationen** och **Kör lönen och lämna AGI**.',
      'INK2 och NE lämnar ni som SRU-filer hos Skatteverket.',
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
          '**Import och flytt** visas i den nya kopian. Läs in SIE-filerna igen, ett år i taget och det äldsta först, och sedan kontoutdragen.',
        ],
        start: 2,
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
    needs: ['E-legitimation för den som får företräda bolaget hos Skatteverket'],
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
          '**Lämna in › Ladda ner › Fil för uppladdning (XML).** Kopplingen till Skatteverket finns inte här än, så deklarationen skickas inte härifrån.',
          '**Hos Skatteverket:** logga in på skatteverket.se och ladda upp filen under Deklarera via fil, i e-tjänsten Lämna momsdeklaration. Där skriver ni under med er e-legitimation.',
          '**Markera som inlämnad** tar sedan sidan vidare till nästa period.',
        ],
        start: 4,
      },
    ],
    tips: [
      'Obokade bankrader räknas inte in. Gå igenom **Pengar › Bankrader** innan ni deklarerar.',
      '**Momsredovisningsperiod** ställer ni in under **Inställningar › Moms och skatt**, enligt Skatteverkets beslut.',
      'Ändras bokföringen efter inlämningen säger sidan det. Ändringen når inte Skatteverket av sig själv.',
      'En varning som är markerad som granskad kommer tillbaka om underlaget ändras.',
      'Momsen betalar ni in till skattekontot från banken.',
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
          '**Ladda ner betalfil** och lägg in filen i internetbanken, där ni signerar utbetalningen. Att betala via banken direkt härifrån finns inte här än.',
          '**Bokför** körningen när pengarna har gått ut.',
          '**Ladda ner AGI-fil** och lämna in den hos Skatteverket, där ni skriver under med er e-legitimation. Att skicka AGI direkt härifrån går inte än.',
          '**Inbetalning till Skattekontot.** Skatt och arbetsgivaravgifter betalar ni från banken, med betalfilen eller direkt i internetbanken.',
        ],
        start: 3,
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
    // The Bolagsverket connection and BankID signing are not here yet: the guide follows the app's
    // own paper steps (Så lämnar du in på papper on the årsredovisning's Inlämning step).
    needs: ['Ett färdigt bokslut', 'Datum och beslut från årsstämman', 'Underskrifter från styrelsen, och VD om bolaget har en'],
    blocks: [
      {
        ol: [
          '**Bokföring › Bokslut.** När bokslutet är klart leder **Skapa årsredovisning** vidare, och därefter nås årsredovisningen också från **Rapporter › Fler rapporter › Årsredovisning**.',
          '**Företaget** till **Förvaltningsberättelse.** Gå igenom stegen i ordning och tryck **Godkänn och fortsätt** i vart och ett.',
          '**Underskrifter.** Lägg till styrelsen och VD och välj **Skriv under på papper**. Signering med BankID finns inte här än.',
          '**Granska och lås** en version. Under **Inlämning** laddar ni sedan ner den för underskrift som PDF.',
          '**Skriv ut och skriv under.** Alla styrelseledamöter, och VD om bolaget har en, skriver under och daterar. Det underskrivna exemplaret är originalet och sparas hos bolaget.',
          '**Årsstämman** fastställer resultat- och balansräkningen och beslutar om resultatet. Fyll sedan i datum och beslut under **Årsstämma** och spara med **Spara stämman**.',
          '**Fastställelseintyget.** Kopiera den underskrivna årsredovisningen. På kopian fyller en ledamot eller VD i fastställelseintyget och skriver under.',
          '**Skicka kopian** till Bolagsverket, Årsredovisningar, 851 98 Sundsvall, med en kopia av revisionsberättelsen om bolaget har revisor.',
        ],
      },
    ],
    tips: [
      'Årsredovisningen ska vara framme hos Bolagsverket inom en månad efter stämman, annars tar Bolagsverket ut en förseningsavgift.',
      'Stegen står också på sidan under **Så lämnar du in på papper**, med datumen för ert räkenskapsår.',
      'Ändras något efter låsningen behövs **Lås ny version**, och styrelsen skriver under på nytt.',
    ],
    related: ['momsdeklaration', 'bjud-in-redovisningskonsult', 'koppla-skatteverket'],
  },
}
