import { describe, expect, it } from 'vitest'
import type { HangulProgress } from '../../types'
import {
  ALL_BATCHIM_KEYS,
  ALL_BLOCK_KEYS,
  ALL_JAMO_KEYS,
  ALL_PAIR_KEYS,
  ALL_RULE_KEYS,
  getHangulOverviewStats,
  getItemProgress,
  hangulKey,
  markHangulSeen,
  recordHangulAttempt,
  recordHangulBatch,
  summarizeKeys,
} from './progress'

const empty = (): HangulProgress => ({ items: {} })

describe('hangul/progress', () => {
  it('erzeugt konsistente Schlüssel nach Schema kind:id', () => {
    expect(hangulKey('jamo', 'ㄱ')).toBe('jamo:ㄱ')
    expect(hangulKey('block', 'KVK')).toBe('block:KVK')
    expect(hangulKey('batchim', 'ㄺ')).toBe('batchim:ㄺ')
    expect(hangulKey('rule', 'liaison')).toBe('rule:liaison')
  })

  it('markHangulSeen setzt Level mindestens auf 1, ohne höhere Level abzuwerten', () => {
    const t1 = 1_000
    const t2 = 2_000
    const s1 = markHangulSeen(empty(), 'jamo:ㄱ', t1)
    expect(s1.items['jamo:ㄱ']).toEqual({
      right: 0,
      wrong: 0,
      last: t1,
      level: 1,
      updatedAt: t1,
    })

    const practiced = recordHangulAttempt(s1, 'jamo:ㄱ', true, t2)
    expect(practiced.items['jamo:ㄱ'].level).toBe(2)

    const seenAgain = markHangulSeen(practiced, 'jamo:ㄱ', 3_000)
    expect(seenAgain.items['jamo:ㄱ'].level).toBe(2)
    expect(seenAgain.items['jamo:ㄱ'].last).toBe(3_000)
  })

  it('recordHangulAttempt mutiert den Eingabezustand nicht und steigert das Level bis 3', () => {
    const start = empty()
    const a1 = recordHangulAttempt(start, 'rule:liaison', true, 100)
    expect(start.items).toEqual({})
    expect(a1.items['rule:liaison'].level).toBe(2)
    expect(a1.items['rule:liaison'].right).toBe(1)

    const a2 = recordHangulAttempt(a1, 'rule:liaison', true, 200)
    expect(a2.items['rule:liaison'].level).toBe(2)

    const a3 = recordHangulAttempt(a2, 'rule:liaison', true, 300)
    expect(a3.items['rule:liaison'].level).toBe(3)
    expect(a3.items['rule:liaison'].right).toBe(3)
    expect(a3.items['rule:liaison'].wrong).toBe(0)
  })

  it('stuft Level 3 bei zu vielen Fehlern sauber auf 2 zurück und bleibt bei Erstfehler auf 1', () => {
    const firstWrong = recordHangulAttempt(empty(), 'batchim:ㄺ', false, 100)
    expect(firstWrong.items['batchim:ㄺ'].level).toBe(1)
    expect(firstWrong.items['batchim:ㄺ'].wrong).toBe(1)

    let state = empty()
    state = recordHangulAttempt(state, 'batchim:ㄺ', true, 10)
    state = recordHangulAttempt(state, 'batchim:ㄺ', true, 20)
    state = recordHangulAttempt(state, 'batchim:ㄺ', true, 30)
    expect(state.items['batchim:ㄺ'].level).toBe(3)

    // 3 richtig, 1 falsch => 75% => bleibt 3
    state = recordHangulAttempt(state, 'batchim:ㄺ', false, 40)
    expect(state.items['batchim:ㄺ'].level).toBe(3)

    // 3 richtig, 2 falsch => 60% < 75% => zurück auf 2
    state = recordHangulAttempt(state, 'batchim:ㄺ', false, 50)
    expect(state.items['batchim:ㄺ'].level).toBe(2)
  })

  it('recordHangulBatch wendet mehrere Updates in einem Zug an', () => {
    const next = recordHangulBatch(
      empty(),
      [
        { key: 'jamo:ㅏ', seenOnly: true },
        { key: 'rule:liaison', correct: true },
        { key: 'rule:aspiration', correct: false },
      ],
      500,
    )
    expect(getItemProgress(next, 'jamo:ㅏ').level).toBe(1)
    expect(getItemProgress(next, 'rule:liaison').level).toBe(2)
    expect(getItemProgress(next, 'rule:aspiration').level).toBe(1)
    expect(getItemProgress(next, 'jamo:ㅎ').level).toBe(0)
  })

  it('berechnet Kategorie- und Gesamtstatistiken korrekt für die Fortschrittsringe', () => {
    const emptyStats = getHangulOverviewStats(empty())
    expect(emptyStats.jamo.total).toBe(40)
    expect(emptyStats.blocks.total).toBe(4)
    expect(emptyStats.batchim.total).toBe(18) // 7 reale + 11 zusammengesetzte
    expect(emptyStats.pairs.total).toBe(ALL_PAIR_KEYS.length)
    expect(emptyStats.rules.total).toBe(ALL_RULE_KEYS.length)
    expect(emptyStats.overall.total).toBe(
      ALL_JAMO_KEYS.length +
        ALL_BLOCK_KEYS.length +
        ALL_BATCHIM_KEYS.length +
        ALL_PAIR_KEYS.length +
        ALL_RULE_KEYS.length,
    )
    expect(emptyStats.overall.percent).toBe(0)

    // Alle 4 Blöcke auf Level 3 bringen -> 100 %
    let state = empty()
    for (const k of ALL_BLOCK_KEYS) {
      state = recordHangulAttempt(state, k, true, 1)
      state = recordHangulAttempt(state, k, true, 2)
      state = recordHangulAttempt(state, k, true, 3)
    }
    const blockStats = summarizeKeys(state, ALL_BLOCK_KEYS)
    expect(blockStats).toEqual({
      total: 4,
      seen: 4,
      practiced: 4,
      mastered: 4,
      percent: 100,
    })
  })
})
