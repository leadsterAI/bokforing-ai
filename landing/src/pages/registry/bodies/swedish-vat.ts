import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om svensk moms: momssatserna med den tillfälliga livsmedelsmomsen på 6 %, perioder och deadlines, EU-handel (omvänd betalningsskyldighet, tjänster och varor, trepartshandel, OSS), import och export, representation (högst 300 kr i underlag), blandad verksamhet (HFD 2023 ref. 45), jämkning av ingående moms och hur rutorna 05–62 i momsdeklarationen motsvarar BAS 26xx.',
  md: `## Vad skillen täcker

- Momssatserna 25, 12 och 6 % med datum, där 12 % gäller bland annat hotell och restaurang. Livsmedel ligger tillfälligt på 6 % från 1 april 2026 till och med 31 december 2027, och inträde till danstillställningar har 6 % från 1 juli 2026.
- Redovisningsperioderna (år, kvartal, månad), gränserna mellan dem och deadlines.
- Rutorna 05–62 i momsdeklarationen och vilka BAS 26xx-konton som hör till varje ruta.
- Hela serien BAS 2610–2670, konto för konto.
- EU-handel: omvänd betalningsskyldighet, tjänster och varor mellan företag, trepartshandel och periodisk sammanställning.
- OSS (One Stop Shop) för försäljning till konsumenter i andra EU-länder: kvartalsdeklarationen och bokningen på 2670.
- Import och export: ruta 50 för underlaget och rutorna 60–62 för momsen vid import, som momsregistrerade företag redovisar till Skatteverket.
- Representation: momsen får dras av på högst 300 kr exklusive moms per person och tillfälle, vilket ger 36 kr vid 12 %, och med alkohol gäller schablonen 46 kr. Sedan 2017 ger måltider inget avdrag i inkomstskatten, och för enklare förtäring dras högst 60 kr per person av.
- Blandad verksamhet: proportionellt avdrag på skälig grund eller med momsdirektivets omsättningsmetod (HFD 2023 ref. 45).
- Jämkning (justering) av ingående moms på investeringsvaror.
- Frivillig beskattning vid uthyrning av lokaler.
- Skatteverkets skärpta kontroll av momsregistreringar från 1 juli 2026.
- Vanliga fel och sanktioner: 2611 i stället för 2614, omvänd moms som bara bokas på ena sidan, 2650 som inte stäms av, förseningsavgift och skattetillägg.
- Lagrum: mervärdesskattelagen (2023:200), skatteförfarandelagen och momsdirektivet 2006/112/EG.

Skillen kallar moms det område i svensk bokföring där flest fel görs, och den ska gå före modellens egen kunskap.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-vat) och spara den i ditt projekt som \`.claude/skills/swedish-vat/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-vat
description: Momssatser, omvänd moms, handel inom EU och vad som hör till varje ruta.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilen som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och referensfilen, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-vat")\`.

## Passar ihop med

- [momsdeklaration](/community/registry/momsdeklaration): momsflödet i bokföring.ai, som tar fram underlaget till deklarationen ur huvudboken.
- [swedish-invoice-compliance](/community/registry/swedish-invoice-compliance): reglerna för fakturorna som momsen sedan redovisas från.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vilken momsperiod har mitt företag?',
      a: 'Det beror på hur stort beskattningsunderlaget är under ett år (SFL 26 kap). Upp till 1 MSEK redovisar du en gång om året, över 1 och upp till 40 MSEK varje kvartal och över 40 MSEK varje månad. Du får själv begära en kortare period, till exempel månad i stället för kvartal. Skillen har deadlines, vilka rutor som ska fyllas i och vad en sen deklaration kostar: förseningsavgift 625 kr, eller 1250 kr efter ett föreläggande.',
    },
    {
      q: 'Hur fungerar OSS?',
      a: 'OSS (One Stop Shop) är ett sätt att redovisa moms på försäljning till konsumenter i andra EU-länder via Sverige. Du deklarerar här varje kvartal, och momsen går sedan vidare till länderna där kunderna bor. Gränsen 99,680 kr (10,000 euro) per år räknas för hela EU tillsammans, och över den gäller köparlandets moms. Skillen tar upp OSS-deklarationen och bokningen av momsen på 2670.',
    },
    {
      q: 'Vad är jämkning?',
      a: 'En rättelse av ingående moms som redan dragits av för en investeringsvara, när varan börjar användas på ett annat sätt. I ML 2023:200 heter det justering (15 kap). Den gäller i fem år för lös egendom med minst 50,000 kr i ingående moms, och i tio år när en fastighet har byggts, byggts till eller byggts om och momsen är minst 100,000 kr. Justeringen ökar eller minskar den ingående momsen i ruta 48. Skillen har formeln, konteringen (2641, och 2648 när den ingående momsen är vilande) och vad som utlöser en justering.',
    },
  ],
} satisfies EntryBody
