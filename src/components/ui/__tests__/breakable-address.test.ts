/**
 * The account row's address wraps whole instead of ending in a CSS "…": it
 * may break before its "@" and after a dot, never inside a word.
 */
import { describe, expect, it } from 'vitest'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { breakableAddress } from '../breakable-address'

const html = (text: string) => renderToStaticMarkup(createElement(Fragment, null, breakableAddress(text)))

describe('breakableAddress', () => {
  it('lets an address break before its "@"', () => {
    expect(html('test-139@bokföring.ai')).toBe('test-139<wbr/>@bokföring.ai')
  })

  it('lets a long first part break after its dots too, the domain kept whole', () => {
    expect(html('rasmus.johansson@gmail.com')).toBe('rasmus.<wbr/>johansson<wbr/>@gmail.com')
  })

  it("breaks the rail's first part alone after its dots", () => {
    expect(html('anna.karin')).toBe('anna.<wbr/>karin')
  })

  it('leaves a name with spaces to wrap at them', () => {
    expect(html('Sara Lind')).toBe('Sara Lind')
  })
})
