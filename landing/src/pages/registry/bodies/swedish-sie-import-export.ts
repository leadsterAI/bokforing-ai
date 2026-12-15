import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om SIE4-formatet: posterna (#FLAGGA, #KONTO, #SRU, #RAR, #IB, #UB, #RES, #VER, #TRANS, #KSUMMA med flera), SIE-typerna 1, 2, 3, 4E och 4I, hur teckenkodningen avgörs (CP437, UTF-8, Latin-1), trasiga å, ä och ö, verifikationer som balanserar, IB och UB mellan åren, flytt av flera år och verifieringskedjan enligt BFL.',
  md: `## Vad skillen täcker

- Posterna i SIE4 och vad varje post innehåller, bland annat #FLAGGA, #FORMAT, #RAR, #KONTO, #SRU, #DIM, #OBJEKT, #IB, #UB, #RES, #VER, #TRANS och #KSUMMA.
- SIE-typerna 1, 2, 3, 4E och 4I i den specifikation som gäller nu, utgåva 4C från 2025-08-06.
- Teckenkodningen: CP437 är den enda som specifikationen tillåter, men molnprogram skriver ofta UTF-8 och anger ändå PC8, och Latin-1 förekommer också. Skillen avgör kodningen från filens byte innan något läses.
- Trasiga å, ä och ö (mojibake): hur de känns igen och rättas.
- Balans i varje verifikation: summan av raderna i en #VER ska vara exakt noll.
- UB för ett år ska vara samma som IB för nästa, och resultatkontona börjar året på noll.
- Flytt av flera räkenskapsår och hur åren anges med #RAR.
- #FLAGGA som spärr mot att samma fil läses in två gånger.
- Verifieringskedjan enligt BFL: serier, löpande nummer och luckor i numreringen.
- BAS-kontoklasser och kopplingen till SRU-koder.
- Det som SIE inte bär, som momskoder, och vad som återstår efter en import.
- Vanliga fel och hur de rättas vid källan: en differens ska spåras och rättas, aldrig täckas med en extra rad som får verifikationen att gå jämnt ut.

Skillen ska gå före modellens egen kunskap, eftersom formatet har fällor som är lätta att missa.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-sie-import-export) och spara den i ditt projekt som \`.claude/skills/swedish-sie-import-export/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-sie-import-export
description: SIE-filen: hur den är byggd och hur den flyttar bokföringen mellan program.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-sie-import-export")\`.

## Passar ihop med

- [revisorspaket-sie](/community/registry/revisorspaket-sie): så tar du fram SIE-filen och rapporterna som revisorn behöver.
- I bokföring.ai skriver \`bokforing_export_sie\` en SIE 4-fil per räkenskapsår, och \`bokforing_import_sie\` läser in SIE-typerna 1–4 efter ditt godkännande. Båda följer formatet som skillen går igenom.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vilken SIE-typ innehåller vad?',
      a: 'Typ 1 har kontoplanen och årets saldon per konto, med SRU-koder. Typ 2 lägger till saldon per månad. Typ 3 lägger till saldon för objekt, som kostnadsställen och projekt. Typ 4 har verifikationerna och används när hela bokföringen ska flyttas. Den finns i två former: 4E är en export med typ 1:s uppgifter och alla verifikationer, och 4I är en importfil med bara verifikationer, som ett lönesystem eller ett kassasystem kan lämna ifrån sig.',
    },
    {
      q: 'Varför ser å, ä och ö trasiga ut i en SIE-fil?',
      a: 'Filen läses med en annan teckenkodning än den skrevs med. Specifikationen kräver CP437, märkt #FORMAT PC8, och det gäller fortfarande i utgåva 4C från 2025. Ändå skriver många program UTF-8 och märker filen med PC8. Skillen avgör kodningen från filens byte innan något läses in, så att inga tecken går förlorade. Ett typiskt tecken: läses UTF-8 som Latin-1 eller CP1252 blir å till Ã¥.',
    },
    {
      q: 'Vad är #KSUMMA?',
      a: 'En kontrollsumma (CRC-32) som filen kan ha. Den räknas på allt mellan ett första och ett sista #KSUMMA, och finns bara det första har filen klippts av. Summan bygger på filens byte i CP437, så den kan inte kontrolleras i en fil som i själva verket är UTF-8. Skillen beskriver beräkningen och när en summa som inte stämmer kan lämnas därhän.',
    },
  ],
} satisfies EntryBody
