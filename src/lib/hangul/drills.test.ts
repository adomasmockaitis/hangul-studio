import { describe, expect, it } from 'vitest'
import {
  SOUND_CHANGE_ITEMS,
  checkSoundChangeAnswer,
  createMinimalPairDrills,
  createSoundChangeDrills,
} from './drills'

function seededRng(seed = 42): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}

describe('hangul/drills', () => {
  describe('createMinimalPairDrills', () => {
    it('erzeugt die gewünschte Anzahl Aufgaben ohne direkte Wiederholung', () => {
      const drills = createMinimalPairDrills({ filter: 'all', count: 16, rng: seededRng(1) })
      expect(drills).toHaveLength(16)
      for (let i = 0; i < drills.length; i++) {
        const d = drills[i]
        expect(d.options.some((o) => o.korean === d.target.korean)).toBe(true)
        if (i > 0) {
          expect(d.target.korean).not.toBe(drills[i - 1].target.korean)
          expect(d.setId).not.toBe(drills[i - 1].setId)
        }
      }
    })

    it('filtert sauber nach Konsonanten und Vokalen', () => {
      const cons = createMinimalPairDrills({ filter: 'consonant', count: 10, rng: seededRng(7) })
      expect(cons).toHaveLength(10)
      expect(cons.every((d) => d.kind === 'consonant')).toBe(true)

      const vow = createMinimalPairDrills({ filter: 'vowel', count: 8, rng: seededRng(9) })
      expect(vow).toHaveLength(8)
      expect(vow.every((d) => d.kind === 'vowel')).toBe(true)
      for (let i = 1; i < vow.length; i++) {
        expect(vow[i].target.korean).not.toBe(vow[i - 1].target.korean)
      }
    })
  })

  describe('createSoundChangeDrills & checkSoundChangeAnswer', () => {
    it('enthält für jedes Wort im Pool eine echte Lautveränderung', () => {
      for (const item of SOUND_CHANGE_ITEMS) {
        const drills = createSoundChangeDrills({ filter: item.category, count: 1, rng: seededRng(3) })
        expect(drills[0].expected.length).toBeGreaterThan(0)
        expect(drills[0].rules.length).toBeGreaterThan(0)
      }
    })

    it('mischt Ausspracheregeln ohne direkte Wiederholung desselben Wortes', () => {
      const drills = createSoundChangeDrills({ filter: 'all', count: 15, rng: seededRng(11) })
      expect(drills).toHaveLength(15)
      for (let i = 1; i < drills.length; i++) {
        expect(drills[i].word).not.toBe(drills[i - 1].word)
      }
    })

    it('prüft Antworten über soundChanges.pronounce inkl. 맛없다 → 마덥따', () => {
      expect(checkSoundChangeAnswer('독일', '도길')).toMatchObject({
        correct: true,
        expected: '도길',
      })
      expect(checkSoundChangeAnswer('독일', '독일')).toMatchObject({
        correct: false,
        expected: '도길',
      })
      expect(checkSoundChangeAnswer('좋다', '조타')).toMatchObject({
        correct: true,
        expected: '조타',
      })
      expect(checkSoundChangeAnswer('같이', '가치')).toMatchObject({
        correct: true,
        expected: '가치',
      })
      expect(checkSoundChangeAnswer('읽어요', '일거요')).toMatchObject({
        correct: true,
        expected: '일거요',
      })
      expect(checkSoundChangeAnswer('맛없다', '마덥따')).toMatchObject({
        correct: true,
        expected: '마덥따',
      })
      expect(checkSoundChangeAnswer('독일', '  도길! ')).toMatchObject({
        correct: true,
      })
      expect(checkSoundChangeAnswer('독일', '')).toMatchObject({
        correct: false,
      })
    })
  })
})
