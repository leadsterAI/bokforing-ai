import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HemNow } from '../HemNow'

/* The note under Hem's copy button names the person's AI as a link to an empty chat there. */
describe('HemNow note', () => {
  const props = (noteLink?: { text: string; href: string }) => ({
    kicker: 'Nu',
    title: 'Bokför det som har kommit in.',
    body: 'Din AI gör det åt dig.',
    action: { kind: 'copy' as const, label: 'Kopiera uppdraget till din AI', done: 'Kopierat', failed: 'Det gick inte', prompt: 'Bokför', note: 'Klistra in det i Claude.', noteLink },
    byHand: null,
  })

  it("links the AI's name to a new chat, the prompt never in the address", () => {
    const html = renderToStaticMarkup(createElement(HemNow, props({ text: 'Claude', href: 'https://claude.ai/new' })))
    expect(html).toContain('Klistra in det i <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer"')
    expect(html).toContain('>Claude</a>.')
    expect(html).not.toContain('claude.ai/new?')
  })

  it('says the note as it is when no AI is known', () => {
    const html = renderToStaticMarkup(createElement(HemNow, props()))
    expect(html).toContain('Klistra in det i Claude.')
    expect(html).not.toContain('<a href="https://claude.ai')
  })
})
