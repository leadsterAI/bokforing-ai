import type { McpPrompt } from './types'

/**
 * Single-action prompts. Each one is a Swedish slash-shortcut that directs
 * the model to call exactly one tool and report a short answer.
 * kvittojakten is the exception: its one call loads a skill, which then
 * carries the workflow; gor_nasta and dubbelkolla start get_task, whose
 * answer carries theirs.
 */
export const prompts: McpPrompt[] = [
  // bokföring.ai: "Vad ska vi göra nu?" and "gör nästa" are all the person has to
  // say, again and again: first in the client's prompt menu, as the one list Hem shows.
  {
    name: 'gor_nasta',
    description: 'Vad ska vi göra nu? Gör nästa sak i bokföringen',
    text:
      'Vad ska vi göra nu? Anropa gnubok_get_task med kind "next" och gör alla jobb du kan, ett efter ett, utan att stanna emellan. ' +
      'Fråga mig bara det som bara jag kan svara på, och spara frågorna till slutet. ' +
      'Avsluta med ett enda meddelande: det som bara jag kan göra, en lista med det som väntar på mitt ja, och frågorna numrerade.',
  },
  {
    name: 'dubbelkolla',
    description: 'Dubbelkolla bokföringen',
    text:
      'Dubbelkolla bokföringen i Bokföring.ai: anropa gnubok_get_task med kind "check" och följ det du får tillbaka. ' +
      'Säg vad som ser fel ut och föreslå hur det rättas, men ändra inget utan att jag godkänner.',
  },
  {
    name: 'whats_overdue',
    description: 'Kunder som inte har betalat i tid',
    text:
      'Lista mina förfallna kundfakturor. Anropa gnubok_list_invoices med status="overdue" ' +
      'och svara på svenska med en kort lista: kundnamn, belopp, antal dagar förfallen. ' +
      'Inga rekommendationer: bara fakta.',
  },
  {
    name: 'cash_today',
    description: 'Visa banksaldo just nu',
    text:
      'Hur mycket pengar har jag på företagskontot just nu? Anropa gnubok_list_cash_accounts ' +
      '(syns det inte i verktygskatalogen: anropa det via gnubok_call_tool) och ' +
      'rapportera bankens rapporterade saldo (balance, available_balance) per konto med tidsstämpeln ' +
      'balance_updated_at. Saknas rapporterat saldo (manuellt konto eller aldrig synkat): anropa ' +
      'gnubok_get_cash_forecast (via gnubok_call_tool om det inte syns) och rapportera opening.amount, ' +
      'samma siffra som Hem visar: ett inläst kontoutdrags saldo per as_of, där det som bokförts efter ' +
      'kontoutdraget (booked_since) redan ingår, eller det bokförda saldot när source är booked. Säg ' +
      'vilket det är, och säg att siffran kan sakna något när complete är false. Visa även de senaste 5 transaktionerna ' +
      'via gnubok_list_uncategorized_transactions (limit=5, sortera nyast först: men inkludera även ' +
      'kategoriserade om verktyget tillåter). Svara kort på svenska.',
  },
  {
    name: 'last_month_result',
    description: 'Resultat förra månaden',
    text:
      'Visa resultaträkningen för föregående kalendermånad. Anropa gnubok_get_income_statement ' +
      'med rätt datumintervall och svara på svenska med tre siffror: intäkter, kostnader, resultat. ' +
      'Ingen analys.',
  },
  {
    name: 'vat_due',
    description: 'Moms att betala eller få tillbaka',
    text:
      'Vad är min momsskuld eller momsfordran för innevarande momsperiod? Anropa gnubok_get_vat_report ' +
      'och rapportera enbart ruta 49 (att betala / att få tillbaka) samt deadline för deklarationen. ' +
      'Ingen analys.',
  },
  {
    name: 'uncategorized_count',
    description: 'Bankrader som väntar på att bokföras',
    text:
      'Hur många banktransaktioner är okontrerade? Anropa gnubok_list_uncategorized_transactions ' +
      'och svara på svenska med tre uppgifter: antal, datum för äldsta transaktion, totalbelopp. ' +
      'Inga åtgärdsförslag.',
  },
  {
    name: 'kvittojakten',
    description: 'Hitta kvitton som saknas',
    text:
      'Kör Kvittojakten. Anropa gnubok_load_skill med slug "kvittojakten" och följ instruktionen: ' +
      'hitta underlagen som saknas i min mejl, lägg in dem i Bokföring.ai och föreslå kopplingar som jag får godkänna.',
  },
]

export function findPrompt(name: string): McpPrompt | null {
  return prompts.find((p) => p.name === name) ?? null
}

export type { McpPrompt }
