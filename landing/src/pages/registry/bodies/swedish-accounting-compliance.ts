import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md som slår upp vad svensk bokföringslag kräver: BFL, BFNAR, BAS-kontoplanen, K2 och K3, momsdeklarationen, bokföringsskyldighet, verifikationer, löpande bokföring och årsbokslut. Skriven för agenter och för utvecklare som bygger bokföringsprogram för Sverige.',
  md: `## Vad skillen täcker

- Bokföringslagen (BFL, SFS 1999:1078): vem som är bokföringsskyldig, löpande bokföring och hur snabbt den ska göras, verifikationer, rättelser, arkivering i sju år, SFS 2024:342 (sedan 1 juli 2024 får pappersoriginal förstöras när de har digitaliserats) och vad som krävs för att förvara räkenskapsinformation utomlands.
- BFN:s allmänna råd: BFNAR 2013:2 om bokföring, 2016:10 (K2) för årsredovisning i mindre företag och 2012:1 (K3) för årsredovisning och koncernredovisning.
- BAS-kontoplanen: klasserna, de vanligaste kontona, momskontona och omläggningen i BAS 2026, bland annat i klass 4 och i 12xx och 78xx.
- Momsdeklarationen: vilka BAS 26xx-konton som hör till rutorna, EU-handel och omvänd betalningsskyldighet.
- Verifikationer: vad BFL 5 kap kräver, vilka underlag som behövs (kvitto, faktura) och när en digital kopia får ersätta originalet.
- Skatteverket: arbetsgivaravgifter och AGI, F-skatt, skattekontot, momsregistrering och ROT och RUT.
- SIE4, och systemdokumentationen och behandlingshistoriken som BFL 5 kap 11 § och kapitel 9 i BFNAR 2013:2 kräver.
- Ändrade regler 2024–2026 med datum: K2-ändringarna i BFNAR 2025:2, 3:12-reformen från inkomstår 2026, gränsen för momsbefrielse som höjdes till 120,000 kr 2025, livsmedelsmomsen på 6 % mellan 1 april 2026 och 31 december 2027 och de tillfälligt sänkta arbetsgivaravgifterna för unga.

Skillen är ett uppslagsverk som agenten läser vid behov, inte ett flöde som gör jobbet. Den används oftast tillsammans med ett flöde som gör det, till exempel [manadsbokslut](/community/registry/manadsbokslut).

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-accounting-compliance) och spara den i ditt projekt som \`.claude/skills/swedish-accounting-compliance/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-accounting-compliance
description: Lagen, BFN:s allmänna råd, BAS-kontoplanen och vad ett verifikat ska innehålla.
---
\`\`\`

Då hittar Claude Code den själv när du arbetar i projektet. Referensfilerna som texten nämner följer inte med kopian.

I bokföring.ai behöver du inte installera något: agenten läser redan skillen. I Claude.ai, ChatGPT och andra AI-tjänster lägger du till bokföring.ai som connector ([så här gör du](/docs/api/connect-claude)), och sedan kan AI:n hämta skillen med \`bokforing_load_skill("horizontal/swedish-accounting-compliance")\`.

## När skillen används

Agenten tar fram skillen vid frågor som "följer det här lagen?", "vad säger BFL om det här?", "vilka verifikationer krävs?" eller "K2 eller K3?". När BFL, BFNAR, BAS-kontoplanen, SIE4, K2 och K3, momsdeklarationen, verifikationer, löpande bokföring eller bokföringsskyldighet kommer upp läser den skillen och svarar utifrån regelverket i stället för sin allmänna träning. I bokföring.ai följer den med från start i flödena Bokför transaktioner, Kvittojakten, Månadsavslut och Momsdeklaration.

Den är skriven för det som modeller ofta minns fel: exakta paragrafer i BFL, vad varje BFNAR omfattar, vad kontona i varje BAS-klass betyder och kraven på verifikationsserier och obruten numrering.

## Licens

MIT. Skriven av communityn bakom den öppna koden som bokföring.ai bygger på. Vill du föreslå en ändring finns en knapp för det på [skillens sida](/instruktioner/swedish-accounting-compliance).`,
  faq: [
    {
      q: 'Vad är det här för skill?',
      a: 'En SKILL.md med svensk bokföringslag för AI-agenter. Agenten läser den så fort frågan rör BFL, BFNAR, BAS, SIE4, K2 och K3, momsdeklarationen, verifikationer, bokföringsskyldigheten eller något liknande. Den beskriver vad reglerna kräver och är ingen handledning för den som bokför.',
    },
    {
      q: 'Hur skiljer den sig från flödena i bokföring.ai?',
      a: 'Ett flöde, som månadsavslutet, använder verktyg mot ett visst företags huvudbok och gör själva jobbet. Den här skillen ger agenten reglerna innan den bestämmer något. De kompletterar varandra, och i bokföring.ai har flödena den med från start.',
    },
    {
      q: 'Behöver skillen bokföring.ai?',
      a: 'Nej. Den är kunskap om regelverket, inte en koppling till ett program. Den fungerar för en utvecklare som bygger ett eget bokföringssystem, för en agent som kontrollerar bokföringen i vilket program som helst och för en byrå som vill ha stöd när lagen ska tolkas. På några ställen beskriver den hur bokföring.ai gör, till exempel vid rättelser.',
    },
  ],
} satisfies EntryBody
