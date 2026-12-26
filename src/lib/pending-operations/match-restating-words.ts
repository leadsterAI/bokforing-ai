/**
 * The words a reason that only restates a matched payment is made of besides
 * the facts its two sides show (the payer, the invoice number, the amount):
 * "Nordljus Media betalade faktura 002 på 4 000 kr." A reason with any other
 * word says something the sides do not, and is shown (reasonRestatesMatch in
 * components/pending-operations/review-model.ts). Swedish, as the reasons are.
 */
export const MATCH_RESTATING_WORDS: ReadonlySet<string> = new Set([
  'betalade',
  'betalat',
  'betalning',
  'betalningen',
  'av',
  'faktura',
  'fakturan',
  'nr',
  'på',
  'kr',
  'sek',
  'för',
  'med',
  'matchar',
  'stämmer',
  'beloppet',
  'belopp',
  'samma',
  'och',
])
