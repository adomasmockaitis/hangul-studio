import { describe, expect, it } from 'vitest'
import { conjKey, mergeConjLogs, weakConjKeys, type ConjLogEntry } from './conjWeak'
import type { WordItem } from '../types'

const DAY = 86_400_000
const T0 = Date.UTC(2026, 10, 1, 10)
const w = (id: string) => ({ id }) as WordItem
const e = (id: string, day: number, ok: boolean, f: ConjLogEntry['f'] = 'pastPolite'): ConjLogEntry => ({ w: id, f, t: T0 + day * DAY, ok })

describe('Noch unsicher (Beugung)', () => {
  it('gilt je Form: falsch → drin, an 3 Tagen richtig → raus', () => {
    const ws = [w('a')]
    expect([...weakConjKeys([e('a', 0, false)], ws)]).toEqual([conjKey('a', 'pastPolite')])
    expect([...weakConjKeys([e('a', 0, false), e('a', 1, true), e('a', 1, true), e('a', 2, true)], ws)]).toHaveLength(1)
    expect([...weakConjKeys([e('a', 0, false), e('a', 1, true), e('a', 2, true), e('a', 3, true)], ws)]).toEqual([])
  })
  it('andere Form zählt nicht mit, neuer Fehler setzt zurück', () => {
    const ws = [w('a')]
    const f2: ConjLogEntry['f'] = 'presentPolite'
    expect([...weakConjKeys([e('a', 0, false), e('a', 1, true, f2), e('a', 2, true, f2), e('a', 3, true, f2)], ws)]).toEqual([conjKey('a', 'pastPolite')])
    expect([...weakConjKeys([e('a', 0, false), e('a', 1, true), e('a', 2, true), e('a', 3, false), e('a', 4, true)], ws)]).toHaveLength(1)
  })
  it('gelöschte Wörter fallen weg; Abgleich vereinigt ohne Doppelte', () => {
    expect([...weakConjKeys([e('x', 0, false)], [w('a')])]).toEqual([])
    expect(mergeConjLogs([e('a', 0, false), e('a', 1, true)], [e('a', 0, false)])).toHaveLength(2)
  })
})
