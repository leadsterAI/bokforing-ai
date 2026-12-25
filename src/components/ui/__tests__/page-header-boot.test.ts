import { describe, expect, it } from 'vitest'
import { bootTopBar, measureTopBar, topBarBootScript } from '@/components/ui/page-header-actions'

// bokföring.ai: the top bar's boot script is the source of two functions,
// run in the browser while the HTML is read. They must stand on their own:
// a reference to an import or a module constant would be a name the browser
// does not know there.
describe('topBarBootScript', () => {
  it('is one expression the browser can run', () => {
    const script = topBarBootScript()
    expect(() => new Function(script)).not.toThrow()
    expect(script.startsWith('(')).toBe(true)
  })

  it('names nothing from outside its own functions', () => {
    const script = topBarBootScript()
    expect(script).not.toMatch(/__vi_|__vite|_ssr_import|__turbopack|require\(|import\(/)
    for (const name of ['PHONE_QUERY', 'FOLDED_ATTR', 'SLOT_ATTRS', 'clearMarks', 'labelOf']) {
      expect(script).not.toContain(name)
    }
    // The fold's pick is passed in whole: its own definition, never a call.
    expect(script.replace(/function pickFolded\(/g, '')).not.toContain('pickFolded(')
  })

  it('never closes its own script element', () => {
    expect(topBarBootScript()).not.toMatch(/<\/script/i)
  })

  it('does nothing without a slot or a browser', () => {
    expect(() => bootTopBar(null, measureTopBar, () => [])).not.toThrow()
  })
})
