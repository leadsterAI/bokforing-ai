import { describe, expect, it } from 'vitest'
import { heldArrivals } from '../arrivals'

const ops = (...ids: string[]) => ids.map((id) => ({ id }))

describe('heldArrivals: the list stands still while the AI adds to it', () => {
  it('holds what arrived after the view landed', () => {
    expect([...heldArrivals(ops('a', 'b', 'c', 'd'), new Set(['a', 'b']), new Set())]).toEqual(['c', 'd'])
  })

  it('holds nothing before the view has landed, or when nothing new came', () => {
    expect(heldArrivals(ops('a', 'b'), null, new Set()).size).toBe(0)
    expect(heldArrivals(ops('a', 'b'), new Set(['a', 'b']), new Set()).size).toBe(0)
  })

  it('shows the new ones once nothing the person had in view is left', () => {
    expect(heldArrivals(ops('c', 'd'), new Set(['a', 'b']), new Set()).size).toBe(0)
    expect(heldArrivals(ops('a', 'c'), new Set(['a']), new Set(['a'])).size).toBe(0)
  })

  it('never holds a row that is leaving (approved on the click)', () => {
    expect([...heldArrivals(ops('a', 'c', 'd'), new Set(['a']), new Set(['d']))]).toEqual(['c'])
  })
})
