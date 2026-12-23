import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { useServerMarkup } from '../use-server-markup'

function Probe() {
  return createElement('i', null, String(useServerMarkup()))
}

describe('useServerMarkup', () => {
  it('is true while the server draws, so a script meant for the HTML is in it', () => {
    expect(renderToString(createElement(Probe))).toBe('<i>true</i>')
  })
})
