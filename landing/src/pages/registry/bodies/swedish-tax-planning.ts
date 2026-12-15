import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om hur ett aktiebolag planerar skatten: periodiseringsfond enligt IL 30 kap (högst 25 %, fonden återförs senast det sjätte året och ger schablonintäkt), överavskrivningar (30- och 20-regeln, BAS 2150 och 8850), koncernbidrag (IL 35 kap, mer än 90 % ägande), 3:12-reglerna (gränsbelopp, K10, löneunderlag och reformen 2026), begränsade ränteavdrag och kapitalförsäkring.',
  md: `## Vad skillen täcker

- Periodiseringsfond (IL 30 kap): högst 25 % av överskottet, återföring senast det sjätte beskattningsåret efter avsättningen med den äldsta fonden först, schablonintäkten, uppräkningen när fonder från före 2021 återförs, BAS 2110–2139 med en fond per avsättningsår, 8811 för avsättning och 8819 för återföring.
- Överavskrivningar: 30-regeln och 20-regeln i skatten, BAS 2150 för de samlade överavskrivningarna och 8850 för årets förändring.
- Koncernbidrag (IL 35 kap): ägande över 90 % under hela beskattningsåret, öppen redovisning i deklarationerna, BAS 8820 och 8830 och underskottsspärren.
- 3:12-reglerna (IL 56–57 kap): fåmansbolag, gränsbelopp, blankett K10, löneunderlag och reformen från 2026.
- Begränsade ränteavdrag: EBITDA-regeln (30 %), förenklingsregeln (5 MSEK) och blankett N9.
- Kapitalförsäkring i bolaget: avkastningsskatten, brytpunkten mot att äga direkt och hur uttag redovisas enligt K2.
- Lön eller utdelning för den som äger ett fåmansbolag.
- I vilken ordning besluten tas i bokslutet: först överavskrivningar, därefter periodiseringsfond och koncernbidrag och sist lön och utdelning, och hur besluten påverkar varandra.

Skillen är skriven för aktiebolag. För enskild firma, med räntefördelning, expansionsfond och egenavgifter, finns systerskillen [swedish-ef-skatteplanering](/instruktioner/swedish-ef-skatteplanering).

Beloppen ändras varje år, så skillen har en tabell med 2024–2026 års bolagsskatt, inkomstbasbelopp, prisbasbelopp, statslåneränta och arbetsgivaravgifter som ska uppdateras årligen.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-tax-planning) och spara den i ditt projekt som \`.claude/skills/swedish-tax-planning/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-tax-planning
description: Periodiseringsfond, överavskrivningar, 3:12-reglerna och valet mellan lön och utdelning.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-tax-planning")\`.

## Passar ihop med

- [periodiseringsfond](/community/registry/periodiseringsfond): bokslutsflödet i bokföring.ai, som föreslår bokslutsdispositionerna och bokar dem när du har godkänt.
- [swedish-year-end-closing](/community/registry/swedish-year-end-closing): bokslutet, där planeringen blir bokföring.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vad ändras med 3:12-reformen 2026?',
      a: 'Från inkomstår 2026 (deklarationen 2027) finns inte längre två regler att välja mellan. Alla ägare av fåmansbolag räknar på samma sätt: ett grundbelopp på fyra inkomstbasbelopp (322,400 kr för 2026) som delas på andelarna, och ett lönebaserat utrymme som är hälften av ägarens andel av löneunderlaget, sedan åtta inkomstbasbelopp (644,800 kr) dragits av. Ränta på omkostnadsbeloppet ges bara för det som överstiger 100,000 kr, och sparat utdelningsutrymme förs vidare utan uppräkning. Kravet på löneuttag och kravet på 4 % ägande försvinner, och från inkomstår 2027 blir karenstiden fyra år i stället för fem. Skillen går igenom den nya beräkningen av gränsbeloppet.',
    },
    {
      q: 'När får ett bolag ge koncernbidrag?',
      a: 'Moderbolaget måste ha ägt över 90 % av dotterbolagets andelar under hela beskattningsåret för båda bolagen, eller sedan dotterbolaget började bedriva verksamhet. Båda ska redovisa bidraget öppet i inkomstdeklarationer som lämnas vid samma tidpunkt. Givaren får avdrag och mottagaren beskattas (IL 35 kap). Skillen visar bokningen, 8830 för lämnade och 8820 för mottagna bidrag, och hur underskottsspärren efter ett ägarbyte hindrar att gamla underskott kvittas mot mottagna bidrag.',
    },
    {
      q: 'Vad är schablonintäkten på periodiseringsfonder?',
      a: 'Har ett aktiebolag periodiseringsfonder när beskattningsåret börjar ska det ta upp en schablonintäkt: fondernas summa multiplicerad med statslåneräntan den 30 november året innan, dock minst 0,5 %. Beskattningsår som slutar 2026 använder 2,55 %. Intäkten tas upp i INK2S och bokförs aldrig. Fonden är alltså en kredit utan ränta men inte gratis: vid 2,55 % kostar den ungefär 0,53 % av fondbeloppet per år.',
    },
  ],
} satisfies EntryBody
