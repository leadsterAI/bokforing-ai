import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { KeepCodes } from '@/components/ui/keep-dates'

const html = (text: string) => renderToStaticMarkup(createElement(KeepCodes, { text }))

describe('KeepCodes', () => {
  it('keeps an invoice number whole in a heading', () => {
    expect(html('Bygg & Fastighetsservice i Västra Götaland Aktiebolag, faktura F-2026-1203')).toBe(
      'Bygg &amp; Fastighetsservice i Västra Götaland Aktiebolag, faktura <span class="whitespace-nowrap">F-2026-1203</span>',
    )
  })

  it('keeps dates and org numbers whole', () => {
    expect(html('Förfaller 2027-01-20 för 559990-0007')).toBe(
      'Förfaller <span class="whitespace-nowrap">2027-01-20</span> för <span class="whitespace-nowrap">559990-0007</span>',
    )
  })

  it('leaves words with a hyphen and no digit alone', () => {
    expect(html('Skicka e-post till Bygg-och Fastighets AB')).toBe('Skicka e-post till Bygg-och Fastighets AB')
  })

  it('lets a code longer than 20 characters wrap', () => {
    const long = 'REF-1234567890-1234567890'
    expect(html(`Betalning ${long}`)).toBe(`Betalning ${long}`)
  })

  it('lets a code in a box that does not grow move whole to the next line, breaking only when longer than a line (fit)', () => {
    expect(renderToStaticMarkup(createElement(KeepCodes, { text: 'Leverantörsfaktura R94-WALK-2', fit: true }))).toBe(
      'Leverantörsfaktura <span class="inline-block max-w-full">R94-WALK-2</span>',
    )
  })
})
