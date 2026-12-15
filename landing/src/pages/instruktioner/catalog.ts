// What /instruktioner lists: the app's ready-made instructions for an AI. Workflows and analyses
// run inside the app, so their cards open it; each knowledge skill has its own page here with the
// skill's text (bodies/, made by scripts/skills.mjs from the files the app's agent reads).
//
// The workflows' and analyses' names and lines are the app's own (sv.json, agent-skills/analyses.ts).
import { KNOWLEDGE } from './slugs.mjs'

export type Kind = 'workflow' | 'knowledge' | 'analysis'
export type Item = {
  slug: string
  kind: Kind
  title: string
  description: string
  /** Where the card opens inside the app; knowledge opens its own page on this site instead. */
  app?: string
}

export const KINDS: { kind: Kind; label: string; hash: string; all: string; search: string; empty: string }[] = [
  { kind: 'workflow', label: 'Arbetsflöden', hash: 'arbetsfloden', all: 'Alla arbetsflöden', search: 'Sök arbetsflöden', empty: 'Inga arbetsflöden än.' },
  { kind: 'knowledge', label: 'Kunskap', hash: 'kunskap', all: 'All kunskap', search: 'Sök kunskap', empty: 'Ingen kunskap än.' },
  { kind: 'analysis', label: 'Analyser', hash: 'analyser', all: 'Alla analyser', search: 'Sök analyser', empty: 'Inga analyser än.' },
]

const KNOWLEDGE_TEXT: Record<string, [title: string, description: string]> = {
  'swedish-accounting-compliance': ['Bokföringslagen', 'Lagen, BFN:s allmänna råd, BAS-kontoplanen och vad ett verifikat ska innehålla.'],
  'swedish-vat': ['Moms', 'Momssatser, omvänd moms, handel inom EU och vad som hör till varje ruta.'],
  'swedish-invoice-compliance': ['Regler för fakturor', 'Uppgifterna en faktura ska ha, kreditfakturor och avdrag för ROT och RUT.'],
  'swedish-e-invoicing': ['E-faktura', 'Peppol och e-fakturor, och kraven när kunden är en myndighet eller kommun.'],
  'swedish-daily-bookkeeping': ['Löpande bokföring', 'Hur bankrader och kvitton bokförs varje dag, på rätt konto och med rätt moms.'],
  'swedish-year-end-closing': ['Bokslut', 'Periodiseringar, bokslutsdispositioner, skatten och att stänga året.'],
  'swedish-payroll': ['Lön och AGI', 'Arbetsgivaravgifter, skatteavdrag, förmåner, semesterlön och arbetsgivardeklarationen.'],
  'swedish-travel-expenses': ['Resor och traktamente', 'Traktamente, milersättning, logi och momsen på resor i tjänsten.'],
  'swedish-asset-accounting': ['Anläggningstillgångar', 'Inventarier, avskrivningar, leasing och vad som händer när en tillgång säljs.'],
  'swedish-financial-reporting': ['Årsredovisning och INK2', 'Årsredovisningen enligt K2 eller K3, hur den lämnas till Bolagsverket och INK2.'],
  'swedish-k3-k4-judgment': ['K3 och K4', 'När K3 gäller, bedömningarna regelverket kräver och K4 i korthet.'],
  'swedish-tax-planning': ['Skatteplanering', 'Periodiseringsfond, överavskrivningar, 3:12-reglerna och valet mellan lön och utdelning.'],
  'swedish-ef-skatteplanering': ['Skatteplanering enskild firma', 'Egenavgifter, räntefördelning och periodiseringsfond när du driver enskild firma.'],
  'swedish-project-accounting': ['Projektredovisning', 'Projekt och pågående arbeten, när intäkten tas upp och hur bidrag bokförs.'],
  'swedish-inventory': ['Varulager', 'Hur lagret värderas och bokförs, och inventeringen vid årets slut.'],
  'swedish-cash-register': ['Kassaregister', 'Vem som behöver kassaregister, personalliggaren och hur dagskassan bokförs.'],
  'swedish-sie-import-export': ['SIE', 'SIE-filen: hur den är byggd och hur den flyttar bokföringen mellan program.'],
  'swedish-sru-filing': ['SRU', 'SRU-koderna och filerna som deklarationen lämnas till Skatteverket med.'],
}

export const ITEMS: Item[] = [
  { slug: 'kvittojakten', kind: 'workflow', title: 'Kvittojakten', description: 'Letar upp kvitton och fakturor som saknas i din mejl och kopplar dem till rätt verifikat.', app: '/skills/kvittojakten' },
  { slug: 'bookkeep', kind: 'workflow', title: 'Bokför transaktioner', description: 'Går igenom obokade banktransaktioner, föreslår konto och moms och väntar på ditt godkännande.', app: '/skills/bookkeep' },
  { slug: 'quarterly-vat-review', kind: 'workflow', title: 'Momsdeklaration', description: 'Går igenom momsen ruta för ruta och förbereder deklarationen.', app: '/skills/quarterly-vat-review' },
  { slug: 'month-end-close', kind: 'workflow', title: 'Månadsavslut', description: 'Bokför klart, stämmer av, kontrollerar verifikatserien och låser perioden.', app: '/skills/month-end-close' },
  ...KNOWLEDGE.map((slug): Item => ({ slug, kind: 'knowledge', title: KNOWLEDGE_TEXT[slug][0], description: KNOWLEDGE_TEXT[slug][1] })),
  { slug: 'analys-manadsoversikt', kind: 'analysis', title: 'Månadsöversikt', description: 'Intäkter, kostnader och resultat månad för månad, med nyckeltal mot året innan, som en dashboard.', app: '/skills/analys-manadsoversikt' },
  { slug: 'analys-kassaprognos', kind: 'analysis', title: 'Kassaprognos 30 dagar', description: 'Saldot på företagskontot dag för dag de kommande 30 dagarna, med en varning om det blir för lite.', app: '/skills/analys-kassaprognos' },
  { slug: 'analys-kostnadskoll', kind: 'analysis', title: 'Kostnadskoll', description: 'Prenumerationer och återkommande kostnader: vad de kostar per år, vad som ökat och vad som är värt att se över.', app: '/skills/analys-kostnadskoll' },
]

export const KNOWLEDGE_ITEMS = ITEMS.filter((i) => i.kind === 'knowledge')
export const knowledgeBySlug = (slug: string) => KNOWLEDGE_ITEMS.find((i) => i.slug === slug)

/** A steady colour for each item, from its name (FNV-1a), so a card keeps its colour between visits. */
export function hueOf(item: Pick<Item, 'kind' | 'slug'>): number {
  let h = 0x811c9dc5
  for (const ch of `${item.kind}/${item.slug}`) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h % 360
}
