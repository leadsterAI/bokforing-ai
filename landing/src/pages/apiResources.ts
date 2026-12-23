// The API reference's resources, one page each at /docs/api/reference/<slug>.
// Same groups and matchers as the app's endpoint registry. Kept apart from
// DocsApi.tsx so seo.ts can name the pages without loading the docs.

export type Resource = { slug: string; label: string; group: string; desc: string }

export const REF_GROUPS = ['Bolaget', 'Försäljning', 'Inköp', 'Bank', 'Bokföring', 'Lön', 'Rapporter och inlämning', 'Plattform']

export const RESOURCES: Resource[] = [
  { slug: 'companies', label: 'Bolag', group: 'Bolaget', desc: 'Lista, skapa och läs de bolag nyckeln når. Läs och ändra inställningar för betalning, kontakt, skatt och moms, skattekontot och bokföringslåset.' },
  { slug: 'company-lookup', label: 'Bolagsregistret', group: 'Bolaget', desc: 'Slå upp ett bolag i det offentliga registret på organisationsnummer: namn, adress, bolagsform, F-skatt, moms och SNI. Skickas som POST så att numret inte hamnar i adressen.' },
  { slug: 'capabilities', label: 'Förmågor', group: 'Bolaget', desc: 'Vilka byggstenar bolaget kan använda just nu, med status, skäl och vad som löser det.' },
  { slug: 'measures', label: 'Nyckeltal', group: 'Rapporter och inlämning', desc: 'Definierade tal som en agent kan citera, som moms att betala och banksaldo. Varje värde kommer från rapporten en person ser och kan förklaras ner till raden.' },
  { slug: 'packages', label: 'Paket', group: 'Bolaget', desc: 'Bolagets paket, som Lön och Kundfakturor, med status. Att slå på eller av ett paket går till godkännande.' },
  { slug: 'unexplained', label: 'Oförklarat', group: 'Rapporter och inlämning', desc: 'Skillnader som borde vara noll: reskontror mot bokföringen, bank mot böcker och skattekonto mot Skatteverket. Varje rad är ok, oförklarad eller går inte att kontrollera.' },
  { slug: 'cash-forecast', label: 'Likviditetsprognos', group: 'Bank', desc: 'Vart banksaldot är på väg: 30 dagar och 13 veckor framåt, med lägsta punkten markerad. Egna prognosrader skrivs direkt.' },
  { slug: 'portfolio', label: 'Portfölj', group: 'Bolaget', desc: 'Läget i alla bolag nyckeln når, i ett anrop i stället för ett per bolag.' },
  { slug: 'byra-tasks', label: 'Byråuppgifter', group: 'Bolaget', desc: 'En byrås återkommande uppgifter per klient. Veckan över alla klienter, och att skapa, ändra och bocka av en uppgift.' },
  { slug: 'byra-time', label: 'Tidsregister', group: 'Bolaget', desc: 'Byråteamets timmar per klient, internt och frånvaro. Skriv in tid från en planerare eller ett annat tidssystem, och lås en persons vecka.' },
  { slug: 'byra-invoicing', label: 'Fakturera tid', group: 'Bolaget', desc: 'Vad varje klient betalar byrån och vad timmarna ska faktureras för. Gör fakturautkast av timmarna, ett per klient.' },
  { slug: 'client-links', label: 'Klientlänkar', group: 'Bolaget', desc: 'En byrås länk till en klients företrädare, som kopplar företaget utan konto här: legitimering med BankID, byråns fråga, banken, Skatteverket och Kivra.' },
  { slug: 'customers', label: 'Kunder', group: 'Försäljning', desc: 'Vem ni fakturerar. Företag och privatpersoner, med kontroll av momsnummer i VIES.' },
  { slug: 'invoices', label: 'Kundfakturor', group: 'Försäljning', desc: 'Utkast, skicka, markera betald, kreditera och hämta PDF. Flera momssatser på samma faktura.' },
  { slug: 'recurring-invoice-schedules', label: 'Återkommande fakturor', group: 'Försäljning', desc: 'Scheman som skapar en faktura med samma rader var 1 till 12 månad, som utkast eller skickad direkt.' },
  { slug: 'collections', label: 'Inkasso', group: 'Försäljning', desc: 'Förfallna fakturor till det inkassobolag bolaget valt, ärendet per faktura och bokföring av det som drivits in. Överlämningen går till godkännande.' },
  { slug: 'articles', label: 'Artiklar', group: 'Försäljning', desc: 'Artikelregistret som fakturaraderna byggs av: lista det och lägg till artiklar.' },
  { slug: 'setoffs', label: 'Kvittning', group: 'Försäljning', desc: 'En motpart som är både kund och leverantör, och kvittning av en kundfaktura mot en leverantörsfaktura.' },
  { slug: 'suppliers', label: 'Leverantörer', group: 'Inköp', desc: 'Motparterna på inköpssidan. Fungerar som kunder, fast för leverantörer.' },
  { slug: 'supplier-invoices', label: 'Leverantörsfakturor', group: 'Inköp', desc: 'Registrera, attestera, bokför, markera betald och kreditera. Med ROT, RUT och omvänd moms.' },
  { slug: 'supplier-payment-batches', label: 'Betalfiler', group: 'Inköp', desc: 'Betalfil i pain.001 för leverantörsfakturor. Se vad som kan betalas, skapa filen till banken eller avbryt.' },
  { slug: 'payment-orders', label: 'Bankbetalningar', group: 'Inköp', desc: 'Betalningar via banken. Förbered och attestera, läs status och hämta länken där en person signerar med BankID.' },
  { slug: 'expense-claims', label: 'Utlägg', group: 'Inköp', desc: 'Kostnader som en ägare eller anställd betalat privat. Registrera, betala ut och matcha mot banken.' },
  { slug: 'transactions', label: 'Transaktioner', group: 'Bank', desc: 'Banktransaktioner: läs in, kontera, matcha mot fakturor och stäm av.' },
  { slug: 'reconciliation', label: 'Avstämning', group: 'Bank', desc: 'Stäm av banken mot huvudboken och läs hur matchningen ligger till.' },
  { slug: 'bank-accounts', label: 'Bankkonton', group: 'Bank', desc: 'Bolagets bankkonton, bankkopplingarna som synkar dem och bankflödet.' },
  { slug: 'pos-sales', label: 'Kassasystem', group: 'Försäljning', desc: 'Inkopplade kassasystem, dagarna de levererar och bokföring av en dag som dagskassa.' },
  { slug: 'webshop-orders', label: 'Webbshoporder', group: 'Försäljning', desc: 'Order och returer från Shopify, WooCommerce och Zettle, eller från ett eget system via API:t, med moms per sats och land, och bokföring av en order.' },
  { slug: 'journal-entries', label: 'Verifikat', group: 'Bokföring', desc: 'Bokföringsmotorn: utkast, bokför, storno och rättelse.' },
  { slug: 'voucher-gap-explanations', label: 'Luckor i serien', group: 'Bokföring', desc: 'Dokumenterade förklaringar till luckor i verifikatserien enligt BFNAR 2013:2.' },
  { slug: 'fiscal-periods', label: 'Räkenskapsår', group: 'Bokföring', desc: 'Räkenskapsår och perioder: skapa, lås, lås upp, stäng, bokslut och ingående balanser. Även övergången till K3.' },
  { slug: 'accounts', label: 'Kontoplan', group: 'Bokföring', desc: 'BAS-kontoplanen: läs, lägg till, ändra, aktivera, inaktivera och ta bort oanvända konton.' },
  { slug: 'accrual-schedules', label: 'Periodiseringar', group: 'Bokföring', desc: 'Planera om de månader i en periodisering som inte är bokförda än.' },
  { slug: 'commitments', label: 'Avtal och åtaganden', group: 'Bolaget', desc: 'Avtal, ställda säkerheter, eventualförpliktelser och koncernstruktur. Bara register, inget bokförs.' },
  { slug: 'tax-loss-carryforwards', label: 'Underskottsavdrag', group: 'Bokföring', desc: 'Underskottsregistret per räkenskapsår, med spärrar efter ägarbyte.' },
  { slug: 'fixed-assets', label: 'Anläggningstillgångar', group: 'Bokföring', desc: 'Anläggningsregistret: registrera, rätta, avyttra och skriv ned tillgångar.' },
  { slug: 'documents', label: 'Dokument', group: 'Bokföring', desc: 'Underlag: ladda upp, lista, hämta via signerad länk, koppla till verifikat och ta bort det som inte är kopplat.' },
  { slug: 'signing-requests', label: 'Signeringar', group: 'Bokföring', desc: 'BankID-signering av arkiverade PDF:er. Skicka till signerare, läs status, påminn och avbryt. Varje person signerar själv.' },
  { slug: 'company-registers', label: 'Bolagsregister', group: 'Bolaget', desc: 'Aktiebok, aktieslag, styrelse, firmatecknare, verkliga huvudmän och stämmor.' },
  { slug: 'capital-events', label: 'Kapitalhändelser', group: 'Bolaget', desc: 'Utdelning från beslut till utbetalning, KU31, aktieägartillskott och ändringar av aktiekapitalet.' },
  { slug: 'owner-tax', label: 'Ägarskatt', group: 'Bolaget', desc: 'K10-underlag per ägare och år, lån mellan bolaget och ägarna, och status för KU20.' },
  { slug: 'inbox-items', label: 'Inkorgen', group: 'Inköp', desc: 'Fakturainkorgen: läs, rätta de utlästa fälten och gör om en post till leverantörsfaktura.' },
  { slug: 'dimensions', label: 'Dimensioner', group: 'Bokföring', desc: 'Kostnadsställen, projekt och andra dimensioner att märka verifikatrader med.' },
  { slug: 'employees', label: 'Anställda', group: 'Lön', desc: 'Personalregistret för lönen. Personnummer maskas i listor.' },
  { slug: 'salary-runs', label: 'Lönekörningar', group: 'Lön', desc: 'Lönen från början till slut: skapa, räkna, attestera, markera betald, bokför och ta fram AGI. Också alla anställdas frånvaro och arbetade dagar, och löneunderlag från andra system.' },
  { slug: 'mileage-trips', label: 'Körjournal', group: 'Lön', desc: 'Resor i körjournalen och bokföring av en periods milersättning.' },
  { slug: 'reports', label: 'Rapporter', group: 'Rapporter och inlämning', desc: 'Saldobalans, resultat, balans, huvudbok, moms, INK2, NE, SIE-export och mer.' },
  { slug: 'budgets', label: 'Budgetar', group: 'Bokföring', desc: 'Budgetversioner per räkenskapsår, med belopp per konto, månad och dimension.' },
  { slug: 'imports', label: 'Importer', group: 'Bokföring', desc: 'Stora inläsningar: SIE-filer från andra system och kontoutdrag i CSV, Excel eller camt.053.' },
  { slug: 'compliance', label: 'Kontroller', group: 'Rapporter och inlämning', desc: 'Kontroll före inlämning: luckor i verifikatserien och om bokslutet är redo.' },
  { slug: 'deadlines', label: 'Deadlines', group: 'Rapporter och inlämning', desc: 'Bolagets deadlines för skatt och inlämning, med dagar kvar. Att bocka av en bokför ingenting.' },
  { slug: 'skatteverket', label: 'Skatteverket', group: 'Rapporter och inlämning', desc: 'Inlämnade momsdeklarationer och beslut, förkontroll av AGI och synk av skattekontot.' },
  { slug: 'peppol', label: 'Peppol', group: 'Försäljning', desc: 'E-faktura via Peppol: registreringsstatus och att registrera bolaget för att ta emot.' },
  { slug: 'webhooks', label: 'Webhooks', group: 'Plattform', desc: 'Prenumerera på händelser med HMAC-signerad leverans, nya försök och omspelning.' },
  { slug: 'operations', label: 'Operationer', group: 'Plattform', desc: 'Följ långa körningar som bokslut, importer och valutaomräkning.' },
  { slug: 'pending-operations', label: 'Väntande godkännanden', group: 'Plattform', desc: 'Skrivningar som väntar på en person. Lista, läs, godkänn eller avvisa. Det som skickas med ?stage=true hamnar här.' },
  { slug: 'health', label: 'Hälsa', group: 'Plattform', desc: 'Kontroll att tjänsten svarar. Kräver ingen nyckel.' },
  { slug: 'api-key', label: 'API-nyckeln', group: 'Plattform', desc: 'Vad nyckeln får göra: läge, behörigheter och vilka bolag den når.' },
  { slug: 'service-accounts', label: 'Tjänstekonton', group: 'Plattform', desc: 'En integrations eget konto med en ansvarig person. Skapa, lista och återkalla konton och deras nycklar.' },
]

export const refHref = (slug: string) => `/docs/api/reference/${slug}`
export const resourceBySlug = (slug: string) => RESOURCES.find((r) => r.slug === slug)

// The API guides, one page each at /docs/api/guider/<slug>. Their steps are in DocsApi.tsx.
export const API_GUIDES: { slug: string; title: string; summary: string }[] = [
  { slug: 'forsta-fakturan', title: 'Skicka er första faktura', summary: 'Skapa en kund, gör ett utkast, skicka fakturan och markera den som betald.' },
  { slug: 'banktransaktioner', title: 'Läs in och kontera banktransaktioner', summary: 'Skicka in CSV eller camt.053, kontera raderna och matcha betalningar.' },
  { slug: 'moms', title: 'Räkna fram och granska momsen', summary: 'Räkna fram rutorna 05 till 62 och stäm av innan ni lämnar in till Skatteverket.' },
  { slug: 'lon-och-agi', title: 'Kör lönen och ta fram AGI', summary: 'Räkna, attestera, markera betald, bokför och ta fram AGI-filen.' },
  { slug: 'lonekund', title: 'Ta in en lönekund', summary: 'Skapa bolaget, ställ in lönen, lägg in de anställda och kör första månaden.' },
  { slug: 'webhooks', title: 'Sätt upp webhooks och kontrollera signaturer', summary: 'Prenumerera på händelser, kontrollera HMAC och hantera nya försök.' },
  { slug: 'bokslut', title: 'Bokslut', summary: 'Kör kontrollerna, sedan ett anrop som stänger året och öppnar nästa.' },
]

export const apiGuideHref = (slug: string) => `/docs/api/guider/${slug}`
