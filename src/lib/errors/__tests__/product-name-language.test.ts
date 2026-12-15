/**
 * The product's name has an ö (Bokföring.ai). The language guess behind
 * isSwedishUserMessage counts å/ä/ö as Swedish, so before the name was set
 * aside every English message that named the product read as Swedish: an
 * English refusal then replaced the registry's Swedish sentence
 * (FEEDBACK_NEEDS_USER_APPROVAL's message_sv came out in English).
 */
import { describe, expect, it } from 'vitest'
import { isSwedishUserMessage, looksLikeUserFacingSwedish } from '../get-error-message'
import { getErrorEntry, listErrorCodes } from '../structured-errors'

describe('the product name in the language guess', () => {
  it('an English sentence that names the product stays English', () => {
    expect(looksLikeUserFacingSwedish('Not sent: it becomes a support case with Bokföring.ai in this company\'s name.')).toBe(false)
    expect(looksLikeUserFacingSwedish('Sent to the bokföring.ai team.')).toBe(false)
  })

  it('a Swedish sentence that names the product stays Swedish', () => {
    expect(looksLikeUserFacingSwedish('Rapporten skickades inte till Bokföring.ai.')).toBe(true)
    expect(looksLikeUserFacingSwedish('Kontot är kopplat till Bokföring.ai.')).toBe(true)
    // The common noun is Swedish, with or without the name beside it.
    expect(looksLikeUserFacingSwedish('Bokföring')).toBe(true)
  })

  it('every English registry message is judged as it would be under a name without å/ä/ö', () => {
    const differs = listErrorCodes().filter((code) => {
      const en = getErrorEntry(code)?.message_en
      if (!en || !/bokföring\.ai/i.test(en)) return false
      return isSwedishUserMessage(en) !== isSwedishUserMessage(en.replace(/bokföring\.ai/gi, 'Acme'))
    })
    expect(differs).toEqual([])
  })
})
