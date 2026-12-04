import { describe, expect, it } from 'vitest'
import { ALL_STORIES, LEVEL1_STORIES, LEVEL2_STORIES, LEVEL3_STORIES, validateStory } from './index'

describe('stories corpus (ALL_STORIES)', () => {
  it('enthält insgesamt 18 Geschichten in Reihenfolge Stufe 1 (8), Stufe 2 (6), Stufe 3 (4)', () => {
    expect(ALL_STORIES).toHaveLength(18)
    expect(LEVEL1_STORIES).toHaveLength(8)
    expect(LEVEL2_STORIES).toHaveLength(6)
    expect(LEVEL3_STORIES).toHaveLength(4)

    expect(ALL_STORIES.filter((s) => s.level === 1)).toHaveLength(8)
    expect(ALL_STORIES.filter((s) => s.level === 2)).toHaveLength(6)
    expect(ALL_STORIES.filter((s) => s.level === 3)).toHaveLength(4)

    expect(ALL_STORIES.slice(0, 8).every((s) => s.level === 1)).toBe(true)
    expect(ALL_STORIES.slice(8, 14).every((s) => s.level === 2)).toBe(true)
    expect(ALL_STORIES.slice(14, 18).every((s) => s.level === 3)).toBe(true)
  })

  it('hat eindeutige Geschichten-IDs', () => {
    const ids = ALL_STORIES.map((s) => s.id)
    expect(new Set(ids).size).toBe(18)
  })

  it('alle 18 Geschichten bestehen validateStory ohne Fehler', () => {
    for (const story of ALL_STORIES) {
      expect(validateStory(story), `Validierungsfehler in ${story.id}`).toEqual([])
    }
  })

  it('jede Geschichte hat zwischen 6 und 10 Sätze', () => {
    for (const story of ALL_STORIES) {
      expect(story.sentences.length).toBeGreaterThanOrEqual(6)
      expect(story.sentences.length).toBeLessThanOrEqual(10)
    }
  })

  it('validateStory erkennt absichtliche Fehler zuverlässig', () => {
    const base = ALL_STORIES[0]
    const broken = {
      ...base,
      id: '',
      quiz: base.quiz.slice(0, 2),
      sentences: [
        {
          ...base.sentences[0],
          ko: 'Abweichender Satz.',
        },
        ...base.sentences.slice(1),
      ],
    }
    const errs = validateStory(broken)
    expect(errs.length).toBeGreaterThanOrEqual(3)
  })
})
