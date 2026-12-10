import { describe, expect, it } from 'vitest'
import { isSeen } from './seen'
import { buildVocabSession, countSelectionStats } from './vocab/session'
import type { WordItem } from '../types'

const NOW = 1_800_000_000_000
const word = (id: string, extra: Partial<WordItem> = {}): WordItem => ({
  id,
  korean: `단어${id}`,
  german: `Wort ${id}`,
  wordType: 'noun',
  tags: [],
  createdAt: Number(id),
  stats: { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 },
  ...extra,
})
const practiced = (id: string) =>
  word(id, { stats: { correctCount: 3, wrongCount: 1, lastReviewed: NOW - 30 * 86_400_000, streak: 1, easeFactor: 2.5 } })

describe('Gesehen-Regel', () => {
  const fresh = Array.from({ length: 8 }, (_, i) => word(String(100 + i)))
  const marked = Array.from({ length: 8 }, (_, i) => word(String(200 + i), { seenAt: NOW - 1000 }))
  const learned = [practiced('1'), practiced('2')]
  const all = [...fresh, ...marked, ...learned]

  it('erkennt gelernte, markierte und ungesehene Wörter', () => {
    expect(isSeen(fresh[0])).toBe(false)
    expect(isSeen(marked[0])).toBe(true)
    expect(isSeen(learned[0])).toBe(true)
  })

  it('Quiz/Wiederholung (mixed) fragt nie ungesehene Wörter ab, markierte aber alle (nicht auf 5 Neue begrenzt)', () => {
    const s = buildVocabSession(all, [], { mode: 'mixed', limit: 40, now: NOW })
    const ids = new Set(s.picks.map((p) => p.word.id))
    expect(fresh.some((w) => ids.has(w.id))).toBe(false)
    expect(marked.every((w) => ids.has(w.id))).toBe(true)
    expect(learned.every((w) => ids.has(w.id))).toBe(true)
  })

  it('„alle“-Modus (Fallback in Quiz/Diktat) bleibt ebenfalls bei gesehenen Wörtern', () => {
    const s = buildVocabSession(all, [], { mode: 'all', limit: 100, now: NOW })
    expect(s.picks.some((p) => fresh.includes(p.word))).toBe(false)
  })

  it('„Neue Wörter lernen“ bietet nur ungesehene Wörter an', () => {
    const s = buildVocabSession(all, [], { mode: 'new', limit: 50, now: NOW })
    expect(s.picks.map((p) => p.word.id).sort()).toEqual(fresh.map((w) => w.id).sort())
    expect(s.newCount).toBe(fresh.length)
  })

  it('ohne gesehene Wörter bleibt die Abfrage leer (die Oberfläche zeigt dann den Lern-Hinweis)', () => {
    expect(buildVocabSession(fresh, [], { mode: 'mixed', now: NOW }).picks).toHaveLength(0)
    expect(countSelectionStats(fresh, [], undefined, undefined, NOW).fresh).toBe(fresh.length)
  })
})
