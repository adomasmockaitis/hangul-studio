import { describe, expect, it } from 'vitest'
import {
  ERROR_SPOTTING_ITEMS,
  ERROR_SPOTTING_SETS,
} from './errorSpotting'

describe('ERROR_SPOTTING_ITEMS (Säule 3.2 Punkt 2)', () => {
  it('enthält mindestens 60 Fehler-Sätze', () => {
    expect(ERROR_SPOTTING_ITEMS.length).toBeGreaterThanOrEqual(60)
  })

  it('hat eindeutige IDs und vertritt alle Sets A bis F', () => {
    const ids = ERROR_SPOTTING_ITEMS.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)

    const setCounts = new Map<string, number>()
    for (const item of ERROR_SPOTTING_ITEMS) {
      setCounts.set(item.set, (setCounts.get(item.set) ?? 0) + 1)
    }

    for (const s of ERROR_SPOTTING_SETS) {
      expect(setCounts.get(s)).toBeGreaterThan(0)
    }
  })

  it('hat bei jedem Eintrag einen gültigen errorIndex, abweichende Korrektur und exakt passende koKorrekt', () => {
    for (const item of ERROR_SPOTTING_ITEMS) {
      expect(item.tokens.length).toBeGreaterThanOrEqual(3)
      expect(Number.isInteger(item.errorIndex)).toBe(true)
      expect(item.errorIndex).toBeGreaterThanOrEqual(0)
      expect(item.errorIndex).toBeLessThan(item.tokens.length)

      const wrongToken = item.tokens[item.errorIndex]
      expect(wrongToken.trim().length).toBeGreaterThan(0)
      expect(item.correction.trim().length).toBeGreaterThan(0)
      expect(item.correction).not.toBe(wrongToken)

      const rebuilt = [
        ...item.tokens.slice(0, item.errorIndex),
        item.correction,
        ...item.tokens.slice(item.errorIndex + 1),
      ].join(' ')
      expect(rebuilt).toBe(item.koKorrekt)

      expect(item.de.trim().length).toBeGreaterThan(0)
    }
  })

  it('liefert für jeden Satz die 3-Schritte-Logik (verb, contrast, batchim)', () => {
    for (const item of ERROR_SPOTTING_ITEMS) {
      expect(item.explanation).toHaveLength(3)
      expect(item.explanation.map((e) => e.step)).toEqual([
        'verb',
        'contrast',
        'batchim',
      ])
      for (const step of item.explanation) {
        expect(step.text.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('enthält alle drei Pflichtbeispiele aus SPEC 3.2', () => {
    const rawSentences = new Set(
      ERROR_SPOTTING_ITEMS.map((item) => item.tokens.join(' ')),
    )
    expect(rawSentences.has('우리 어머니가 커피가 마셔요')).toBe(true)
    expect(rawSentences.has('저는 돈을 없어요')).toBe(true)
    expect(rawSentences.has('내일에 학교에 가요')).toBe(true)
  })
})
