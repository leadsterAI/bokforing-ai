/**
 * Company creation's refusals about the org number the caller sent
 * (createCompanyCore): a door's validation error on the number, not a
 * failure. The person reads the Swedish sentence; the API answers with its
 * own words for each (ORG_NUMBER_REFUSALS). Apart from create-company.ts so
 * a door's tests that stand in for the creation keep these.
 */

/** A personnummer sent with a form other than the enskild firma. */
export const ORG_NUMBER_IS_PERSONNUMMER =
  'Numret är ett personnummer. Det hör till en enskild firma, inte till ett bolag eller en förening.'

/** A legal person's number sent with an enskild firma. */
export const ORG_NUMBER_NOT_PERSONNUMMER = 'En enskild firma har ägarens personnummer som organisationsnummer.'

/** Each refusal about the number, with the API's words for it. */
export const ORG_NUMBER_REFUSALS: Readonly<Record<string, string>> = {
  org_number_invalid: 'Invalid organisationsnummer.',
  [ORG_NUMBER_IS_PERSONNUMMER]: 'The organisationsnummer is a personnummer: only an enskild firma uses one.',
  [ORG_NUMBER_NOT_PERSONNUMMER]: "An enskild firma's organisationsnummer is the owner's personnummer.",
}
