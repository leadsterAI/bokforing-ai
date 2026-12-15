import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om lön i Sverige: arbetsgivardeklarationen (AGI), arbetsgivaravgifter på 31,42 %, skatteavdrag efter skattetabell, förmåner (bil, kost, friskvård), semesterlöneskuld, OB och övertid, traktamente, utlägg och milersättning, F-skatt mot A-skatt, kontona i BAS 7xxx, brutto- och nettolöneavdrag, löneväxling och sjuklön.',
  md: `## Vad skillen täcker

- AGI: huvuduppgiften och individuppgiften för varje anställd, fältkoderna (till exempel 011 för kontant bruttolön, 001 för avdragen skatt, 012 för förmåner, 013 för bilförmån och 018 för drivmedel vid bilförmån), rättelser med samma specifikationsnummer, frånvarouppgifter vid föräldraledighet sedan 2025 och inlämning som XML-fil eller via API i Skatteverkets utvecklarportal.
- Arbetsgivaravgifter på 31,42 % (2026), bara 10,21 % för den som fyllt 67 vid årets början (födda 1938–1958 för 2026), och den tillfälliga sänkningen för unga som vid årets början fyllt 18 men inte 23 (födda 2003–2007 för 2026): 20,81 % upp till 25,000 kr i månaden, på lön utbetald 1 april 2026–30 september 2027.
- Växa-stöd: från redovisningsperioden januari 2026 görs inget avdrag i AGI, utan arbetsgivaren söker återbetalning hos Skatteverket.
- Skatteavdrag: skattetabellerna med tabell och kolumn, jämkning och 30 % på sidoinkomst.
- Förmåner: bil (nybilspris, nedsättning för miljöbilar), kost (2026: 310 kr för en hel dag, 124 kr för lunch eller middag, 62 kr för frukost), friskvård (skattefri upp till 5000 kr om året), personaloptioner, telefon, cykel, gåvor och laddning på arbetsplatsen.
- Semesterlöneskuld: procentregeln på 12 % eller sammalöneregeln, bokförd med 7290 mot 2920.
- OB och övertid: styrs av kollektivavtal eller anställningsavtal, inte av lag, och är vanlig kontant lön i AGI.
- Traktamente: 300 kr per hel dag inrikes 2026, och det som betalas utöver beskattas som lön.
- Utlägg och milersättning: skattefritt 25 kr per mil med egen bil 2026, 12 kr med förmånsbil och 9,50 kr med förmånsbil som är elbil.
- F-skatt, A-skatt och FA-skatt: vad arbetsgivaren ska dra och betala i varje fall, och kontrollen av F-skatten före första betalningen.
- BAS 7xxx: löner på 7010 och 7210, semesterlöneskuld på 7090 och 7290, förmåner på 7381–7385, arbetsgivaravgifter på 7510 och särskild löneskatt på 7533.
- Brutto- och nettolöneavdrag: ordningen när lönen räknas och vilka avdrag som påverkar AGI och avgifterna.
- Sjuklön: 80 % av lönen dag 1–14, med ett karensavdrag som är en femtedel av sjuklönen för en genomsnittlig vecka, läkarintyg från dag 8 och Försäkringskassan från dag 15.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-payroll) och spara den i ditt projekt som \`.claude/skills/swedish-payroll/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-payroll
description: Arbetsgivaravgifter, skatteavdrag, förmåner, semesterlön och arbetsgivardeklarationen.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-payroll")\`.

## Passar ihop med

- [lon-och-agi](/community/registry/lon-och-agi): löneflödet i bokföring.ai, som går igenom månadens lönekörning och tar fram arbetsgivardeklarationen.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vad skiljer arbetsgivaravgifter från egenavgifter?',
      a: 'Arbetsgivaravgifterna, 31,42 %, betalar en arbetsgivare för sina anställda, och de bokförs med 7510 mot 2731. Egenavgifterna, 28,97 %, betalar den som driver enskild firma på sitt överskott, och de tas ut med den slutliga skatten efter inkomstdeklarationen. För en anställd som fyllt 67 vid årets början (2026 födda 1938–1958) tas bara ålderspensionsavgiften på 10,21 % ut, och den som är född före 1938 betalar inga avgifter alls. Skillen har procentsatserna och åldersgränserna.',
    },
    {
      q: 'Hur beräknas förmånsvärdet för en bil?',
      a: 'Förmånsvärdet bygger på fyra saker: nybilspriset i Skatteverkets billista, prisbasbeloppet, statslåneräntan och fordonsskatten. För miljöbilar sätts nybilspriset ned. Det redovisas i fält 013 i AGI. Drivmedel som arbetsgivaren betalar till en förmånsbil redovisas för sig, i fält 018. Skillen har de tre formlerna, som beror på när bilen blev förmånsbil, och nedsättningarna för miljöbilar.',
    },
    {
      q: 'Vad är löneväxling?',
      a: 'Den anställde avstår en del av lönen och får i stället mer i pension. Arbetsgivaren betalar då särskild löneskatt på 24,26 % på premien i stället för arbetsgivaravgifter på 31,42 % på lönen, och mellanskillnaden läggs ofta på premien med faktorn 1,058. Skillen visar bokningen (premien på 7410, särskild löneskatt med 7533 mot 2514) och varnar om lönen efter växlingen hamnar under ungefär 8,07 inkomstbasbelopp om året, cirka 56,000 kr i månaden 2026, eftersom den anställde då förlorar allmän pension.',
    },
  ],
} satisfies EntryBody
