import { describe, expect, it } from 'vitest'
import { inGroupOrder, ONE_ROW_PER_KIND, sellerGroups } from '../seller-groups'

type Op = { id: string; operation_type: string; who: string | null; ok?: boolean }
const op = (id: string, who: string | null, operation_type = 'categorize_transaction', ok = true): Op => ({ id, operation_type, who, ok })
const groupsOf = (runs: Array<{ key: string; ops: Op[] }>) => sellerGroups(runs, (o) => o.who, (o) => o.ok !== false)

describe('sellerGroups: the same seller several times is one row', () => {
  it('groups one kind for the same who within a run, in the order staged', () => {
    const groups = groupsOf([{ key: 'r1', ops: [op('a', 'Clas Ohlson'), op('b', 'Jula'), op('c', 'clas ohlson ')] }])
    expect(groups.get('a')?.ops.map((o) => o.id)).toEqual(['a', 'c'])
    expect(groups.get('a')?.byKind).toBe(false)
    expect(groups.get('c')).toBe(groups.get('a'))
    expect(groups.has('b')).toBe(false)
  })

  it('never groups across kinds, runs, or a proposal that must be decided on its own', () => {
    expect(groupsOf([{ key: 'r1', ops: [op('a', 'Acme'), op('b', 'Acme', 'create_invoice')] }]).size).toBe(0)
    expect(groupsOf([{ key: 'r1', ops: [op('a', 'Acme')] }, { key: 'r2', ops: [op('b', 'Acme')] }]).size).toBe(0)
    expect(groupsOf([{ key: 'r1', ops: [op('a', 'Acme'), op('b', 'Acme', 'categorize_transaction', false)] }]).size).toBe(0)
  })

  it('new customers in a run are one row whoever each is; a booking never groups across sellers', () => {
    const byKind = (o: Op) => ONE_ROW_PER_KIND.has(o.operation_type)
    const ops = [op('a', 'Provkund Ett AB', 'create_customer'), op('u', 'Uber'), op('b', 'Provkund Två AB', 'create_customer'), op('t', 'Telia'), op('s', 'Leverantör AB', 'create_supplier')]
    const groups = sellerGroups([{ key: 'r1', ops }], (o) => o.who, (o) => o.ok !== false, byKind)
    expect(groups.get('a')?.ops.map((o) => o.id)).toEqual(['a', 'b'])
    expect(groups.get('a')?.byKind).toBe(true)
    // One supplier alone stands alone; Uber and Telia are different sellers.
    expect(groups.has('s')).toBe(false)
    expect(groups.has('u')).toBe(false)
    // Without the rule, two customers are two who: no group.
    expect(groupsOf([{ key: 'r1', ops }]).has('a')).toBe(false)
    // Never across runs.
    expect(sellerGroups([{ key: 'r1', ops: [ops[0]] }, { key: 'r2', ops: [ops[2]] }], (o) => o.who, () => true, byKind).size).toBe(0)
  })

  it('leaves out a proposal that names no one', () => {
    expect(groupsOf([{ key: 'r1', ops: [op('a', null), op('b', null)] }]).size).toBe(0)
  })
})

describe('inGroupOrder: an opened group shows its own together', () => {
  it('puts the members under the first of them and keeps everything else in its place', () => {
    const ops = [op('a', 'Uber'), op('t', 'Telia'), op('b', 'Uber'), op('s', 'Serverhall'), op('c', 'Uber')]
    const groups = groupsOf([{ key: 'r1', ops }])
    expect(inGroupOrder(ops, groups).map((o) => o.id)).toEqual(['a', 'b', 'c', 't', 's'])
  })

  it('leaves a list without groups as it is, and never adds a member the list does not hold', () => {
    const ops = [op('a', 'Uber'), op('t', 'Telia')]
    expect(inGroupOrder(ops, new Map()).map((o) => o.id)).toEqual(['a', 't'])
    const groups = groupsOf([{ key: 'r1', ops: [op('a', 'Uber'), op('b', 'Uber')] }])
    expect(inGroupOrder([op('a', 'Uber')], groups).map((o) => o.id)).toEqual(['a'])
  })
})
