import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md för SRU-filerna som INK2 lämnas till Skatteverket med: INFO.SRU och BLANKETTER.SRU, fältkoderna för INK2, INK2R och INK2S, mappningen från BAS till räkenskapsschemat, kodningen ISO 8859-1, belopp i hela kronor, organisationsnummer med 12 siffror, perioderna P1–P4 och posterna #BLANKETT, #BLANKETTSLUT och #UPPGIFT.',
  md: `## Vad skillen täcker

- De två filerna: INFO.SRU med uppgiftslämnaren och leveransen, BLANKETTER.SRU med fältvärdena.
- Fältkoderna för INK2, INK2R och INK2S, med blankettens tecken (plus eller minus) för varje fält.
- Mappningen från BAS-konton till räkenskapsschemat i INK2R.
- Teckenkodningen ISO 8859-1, aldrig UTF-8.
- Beloppen: hela kronor utan decimaler och utan tusentalsavgränsare, och fält med värdet noll tas inte med.
- Organisationsnumret med 12 siffror, utan bindestreck och mellanslag.
- Periodkoden, som styrs av i vilken månad räkenskapsåret tar slut: P1 för januari–april, P2 för maj–juni, P3 för juli–augusti och P4 för september–december, där kalenderåret hamnar.
- Posterna #BLANKETT, #IDENTITET, #NAMN, #UPPGIFT och #BLANKETTSLUT för varje blankett, och #FIL_SLUT sist.
- Ett genomräknat exempel: ett aktiebolag vars räkenskapsår är kalenderåret.
- De vanligaste valideringsfelen och hur de undviks.
- E-tjänsten Filöverföring, där filerna lämnas, och Skatteverkets sida Teknisk information om filöverföring, som 2024 ersatte broschyren SKV 269.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-sru-filing) och spara den i ditt projekt som \`.claude/skills/swedish-sru-filing/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-sru-filing
description: SRU-koderna och filerna som deklarationen lämnas till Skatteverket med.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-sru-filing")\`.

## Passar ihop med

- [swedish-financial-reporting](/community/registry/swedish-financial-reporting): värdena i INK2 som SRU-filen för över.
- [swedish-year-end-closing](/community/registry/swedish-year-end-closing): bokslutet som siffrorna i filen kommer från.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vad skiljer SRU från SIE?',
      a: 'SIE är formatet som bokföringsprogram använder för att flytta bokföringen: verifikationer och saldon. SRU är formatet som Skatteverket tar emot deklarationsblanketter i (INK2, INK2R, INK2S). Filen har värden för bestämda rader på blanketten, inte saldona i huvudboken. BAS-kontona förs dit med hjälp av SRU-koder.',
    },
    {
      q: 'Varför behövs två filer?',
      a: 'INFO.SRU beskriver vem som lämnar uppgifterna och vad som skickas: organisationsnummer, namn, adress och kontaktuppgifter, och vilken datafil som hör till. BLANKETTER.SRU har själva värdena, ett block per blankett. I blankettypen står också perioden: INK2-2025P4 betyder ett räkenskapsår som tar slut i december 2025. Du laddar upp båda filerna samtidigt i e-tjänsten Filöverföring.',
    },
    {
      q: 'Vad händer om filen inte godkänns?',
      a: 'Skatteverket kontrollerar filerna vid uppladdningen. Fel i strukturen kan stoppa hela leveransen, fel i en blankett bara den blanketten. Vanligast är fel kodning (UTF-8 och inte ISO 8859-1), öre eller mellanslag i beloppen, ett organisationsnummer utan 12 siffror, en fältkod som inte finns för blankettypen, fel period och filer som webbläsaren döpt om vid nedladdningen. Skillen beskriver varje fel och hur det undviks.',
    },
  ],
} satisfies EntryBody
