import { describe, expect, it } from 'vitest'
import { sellerGroups } from '../seller-groups'

type Op = { id: string; operation_type: string; who: string | null; ok?: boolean }
const op = (id: string, who: string | null, operation_type = 'categorize_transaction', ok = true): Op => ({ id, operation_type, who, ok })
const groupsOf = (runs: Array<{ key: string; ops: Op[] }>) => sellerGroups(runs, (o) => o.who, (o) => o.ok !== false)

describe('sellerGroups: the same seller several times is one row', () => {
  it('groups one kind for the same who within a run, in the order staged', () => {
    const groups = groupsOf([{ key: 'r1', ops: [op('a', 'Clas Ohlson'), op('b', 'Jula'), op('c', 'clas ohlson ')] }])
    expect(groups.get('a')?.ops.map((o) => o.id)).toEqual(['a', 'c'])
    expect(groups.get('c')).toBe(groups.get('a'))
    expect(groups.has('b')).toBe(false)
  })

  it('never groups across kinds, runs, or a proposal that must be decided on its own', () => {
    expect(groupsOf([{ key: 'r1', ops: [op('a', 'Acme'), op('b', 'Acme', 'create_invoice')] }]).size).toBe(0)
    expect(groupsOf([{ key: 'r1', ops: [op('a', 'Acme')] }, { key: 'r2', ops: [op('b', 'Acme')] }]).size).toBe(0)
    expect(groupsOf([{ key: 'r1', ops: [op('a', 'Acme'), op('b', 'Acme', 'categorize_transaction', false)] }]).size).toBe(0)
  })

  it('leaves out a proposal that names no one', () => {
    expect(groupsOf([{ key: 'r1', ops: [op('a', null), op('b', null)] }]).size).toBe(0)
  })
})
