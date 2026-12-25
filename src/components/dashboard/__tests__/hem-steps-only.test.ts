import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/*
 * bokföring.ai: while a Kom igång step is left, Hem is only the steps (Rasmus,
 * 25 Dec: "all this page should be about, if you haven't done a certain step,
 * is to do that step"): no date, no "Bokföringen är inte igång än.", no
 * Nästa frist, no list, notice or button beside them.
 */
const read = (p: string) => fs.readFileSync(path.resolve(__dirname, p), 'utf8')
const views = read('../att-gora-views.tsx')
const calm = views.slice(views.indexOf('export function HemCalm({'), views.indexOf('/* ---------------------------------------------------------- Behöver dig */'))

describe('Hem while a start step is left', () => {
  it('draws the steps alone, with no button in the top bar beside them', () => {
    const stepsOnly = calm.slice(calm.indexOf('if (stepsOpen && afterHeadline && !viewer) {'), calm.indexOf('return (\n    <div className="stagger-enter space-y-8">\n      <StartButton'))
    expect(stepsOnly).toContain('<HemPrimaryTaken.Provider value={false}>{afterHeadline}</HemPrimaryTaken.Provider>')
    for (const left of ['StartButton', 'dateLine', 'headline', 'facts', 'first_title', 'need_title', 'resume', 'connections', 'foot_done']) {
      expect(stepsOnly).not.toContain(left)
    }
  })

  it('shows the whole page once the steps close, and to a read-only member', () => {
    expect(calm).toContain('const [stepsOpen] = useState(stepsOnlyAtFirst)')
    // bokföring.ai: closing the steps reads Hem again (the one thing to do), never the old page.
    expect(calm).toContain('router.refresh()')
    expect(calm).toContain('if (stepsOpen && stepsClosedHere) return <HemNowSkeleton />')
    expect(calm).toContain("const viewer = useCompanyOptional()?.role === 'viewer'")
    const checklist = read('../../onboarding/NewUserChecklist.tsx')
    expect(checklist).toContain('if (closed) stepsClosed?.()')
    expect(checklist).toMatch(/const closed =\s+companyContext\?\.role === 'viewer' \|\|\s+!!state\.dismissedAt \|\|\s+retiring === 'done'/)
  })

  it('is asked for by Hem only while the steps are open', () => {
    expect(read('../AttGoraSection.tsx')).toContain("stepsOnly={view === 'hem' && !showKopplingar && !!afterHeadline}")
    const page = read('../../../app/(dashboard)/page.tsx')
    // Once the steps are done, the notices stand above Hem's one thing, and above the whole list (?vy=allt).
    expect(page).toContain("{vy === 'allt' && !setupOpen ? noticesSection : null}")
    expect(page).toContain("<Suspense fallback={<HemNowSkeleton />}>\n              {noticesSection}\n              <HemNowSection")
    expect(page).toContain("vy === 'hem' && !setupOpen ? (\n          <Suspense fallback={null}>\n            <HemLeftAfterKnownSection")
    expect(page).toContain("reserveMeta={vy === 'hem' && !setupOpen}")
  })
})
