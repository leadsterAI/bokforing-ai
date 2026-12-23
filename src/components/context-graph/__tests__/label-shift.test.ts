import { describe, expect, it } from 'vitest'
import { labelShift } from '../GraphStage'

// bokföring.ai: a name under a dot near the stage's edge moves inward, never past the edge.
describe('labelShift', () => {
  it('leaves a name that fits where it is', () => {
    expect(labelShift(300, 100, 600)).toBe(0)
  })

  it('moves a name at the right edge left, and one at the left edge right, to 4 px inside', () => {
    // "Lokalhyra 01/2026" at 985: the dot 46 px from the right, the name 107 px wide.
    expect(labelShift(573, 107, 619)).toBeCloseTo(615 - 626.5)
    expect(labelShift(10, 80, 619)).toBe(4 - (10 - 40))
  })

  it('centres a name wider than the stage on it', () => {
    expect(labelShift(50, 700, 600)).toBe(250)
  })
})
