/**
 * The account row's address wraps whole instead of ending in a CSS "…": it
 * may break before its "@" and after a dot, never inside a word.
 */
import { describe, expect, it } from 'vitest'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { breakableAddress, breakableFileName } from '../breakable-address'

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

const fileHtml = (name: string) => renderToStaticMarkup(createElement(Fragment, null, breakableFileName(name)))

describe('breakableFileName', () => {
  it('lets a file name break after its underscores, never inside a word', () => {
    expect(fileHtml('Faktura_Bygg_och_Fastighetsservice.pdf')).toBe('Faktura_<wbr/>Bygg_<wbr/>och_<wbr/>Fastighetsservice.pdf')
  })

  it('keeps a code or a date in it whole, so it moves to the next line as one', () => {
    expect(fileHtml('AB_F-2026-1203.pdf')).toBe('AB_<wbr/><span class="inline-block max-w-full">F-2026-1203</span>.pdf')
  })

  it('leaves a plain name as it is', () => {
    expect(fileHtml('IMG 4412.pdf')).toBe('IMG 4412.pdf')
  })
})
