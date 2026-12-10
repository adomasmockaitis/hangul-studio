import { describe, expect, it } from 'vitest'
import type { CurriculumState, Folder } from '../../types'
import { emptyCurriculum } from '../mergeV3'
import {
  MIN_WORDS_FOR_HIGHER_LEVEL,
  pickStoryVocabulary,
  resolveCurrentModuleId,
  suggestStoryLevel,
} from './nextStory'

function makeFolder(id: string, name: string, parentId: string | null = null, paused?: boolean): Folder {
  return {
    id,
    name,
    parentId,
    paused,
    createdAt: 1,
    updatedAt: 1,
  }
}

describe('pickStoryVocabulary', () => {
  const folders: Folder[] = [
    makeFolder('f-active', 'Kapitel 1', null, false),
    makeFolder('f-paused', 'Kapitel 2', null, true),
    makeFolder('f-paused-child', 'Kapitel 2.1', 'f-paused', false),
  ]

  const ST = { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 }

  it('liefert nur aktive Wörter inkl. Wörtern ohne Ordner und schließt pausierte Ordner samt Unterordner aus', () => {
    const words = [
      { id: '1', korean: '사과', folderId: 'f-active', seenAt: 1, stats: ST },
      { id: '2', korean: '우유', folderId: 'f-paused', seenAt: 1, stats: ST },
      { id: '3', korean: '빵', folderId: 'f-paused-child', seenAt: 1, stats: ST },
      { id: '4', korean: '물', seenAt: 1, stats: ST },
    ]

    const picked = pickStoryVocabulary(words, folders)
    expect(picked.map((w) => w.id)).toEqual(['1', '4'])
  })

  it('nimmt nur gesehene Wörter (keine Mindestanzahl, kein Rückfall auf ungesehene)', () => {
    const words = [
      { id: '1', korean: '우유', folderId: 'f-active', stats: ST },
      { id: '2', korean: '빵', folderId: 'f-active', seenAt: 3, stats: ST },
      { id: '3', korean: '물', stats: { ...ST, correctCount: 2, lastReviewed: 5, streak: 2 } },
    ]

    expect(pickStoryVocabulary(words, folders).map((w) => w.id)).toEqual(['2', '3'])
    expect(pickStoryVocabulary([words[0]], folders)).toEqual([])
  })

  it('gibt bei leerer Wortliste ein leeres Array zurück', () => {
    expect(pickStoryVocabulary([], folders)).toEqual([])
  })
})

describe('suggestStoryLevel', () => {
  it('leitet Stufe anhand der Modulgrenzen m3/m4 und m6/m7 ab (bei >= 120 aktiven Wörtern)', () => {
    expect(suggestStoryLevel('m0', MIN_WORDS_FOR_HIGHER_LEVEL)).toBe(1)
    expect(suggestStoryLevel('m3', MIN_WORDS_FOR_HIGHER_LEVEL)).toBe(1)
    expect(suggestStoryLevel('m4', MIN_WORDS_FOR_HIGHER_LEVEL)).toBe(2)
    expect(suggestStoryLevel('m6', MIN_WORDS_FOR_HIGHER_LEVEL)).toBe(2)
    expect(suggestStoryLevel('m7', MIN_WORDS_FOR_HIGHER_LEVEL)).toBe(3)
    expect(suggestStoryLevel('m9', 250)).toBe(3)
  })

  it('unterstützt auch numerische Modulstände und fällt bei unklaren Eingaben auf Stufe 1 zurück', () => {
    expect(suggestStoryLevel(3, 150)).toBe(1)
    expect(suggestStoryLevel(4, 150)).toBe(2)
    expect(suggestStoryLevel(6, 150)).toBe(2)
    expect(suggestStoryLevel(7, 150)).toBe(3)
    expect(suggestStoryLevel(null, 200)).toBe(1)
    expect(suggestStoryLevel(undefined, 200)).toBe(1)
    expect(suggestStoryLevel('', 200)).toBe(1)
    expect(suggestStoryLevel('unbekannt', 200)).toBe(1)
    expect(suggestStoryLevel(-1, 200)).toBe(1)
  })

  it('begrenzt bei weniger als 120 aktiven Wörtern immer auf Stufe 1', () => {
    expect(suggestStoryLevel('m4', 0)).toBe(1)
    expect(suggestStoryLevel('m5', 119)).toBe(1)
    expect(suggestStoryLevel('m7', 119)).toBe(1)
    expect(suggestStoryLevel('m9', 50)).toBe(1)
  })
})

describe('resolveCurrentModuleId', () => {
  it('liefert m0 bei leerem Kursfortschritt', () => {
    expect(resolveCurrentModuleId(emptyCurriculum())).toBe('m0')
    expect(resolveCurrentModuleId(null)).toBeNull()
  })

  it('nimmt das nächste freigeschaltete Modul nach bestandenen Gold-Modulen', () => {
    const state: CurriculumState = {
      modules: {
        m0: { status: 'gold', updatedAt: 1, results: [] },
        m1: { status: 'gold', updatedAt: 2, results: [] },
        m2: { status: 'gold', updatedAt: 3, results: [] },
        m3: { status: 'gold', updatedAt: 4, results: [] },
      },
      bosses: {},
    }
    expect(resolveCurrentModuleId(state)).toBe('m4')
  })

  it('berücksichtigt auch ein höheres bereits begonnenes Modul', () => {
    const state: CurriculumState = {
      modules: {
        m7: { status: 'in_progress', updatedAt: 10, results: [] },
      },
      bosses: {},
    }
    expect(resolveCurrentModuleId(state)).toBe('m7')
  })
})
