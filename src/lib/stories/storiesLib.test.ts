import { describe, expect, it } from 'vitest'
import { ALL_STORIES } from '../../data/stories'
import { emptyStories } from '../mergeV3'
import { buildLibraryIndex, filterByQuery } from './library'
import { romanizeHangul } from './romanize'
import {
  buildKnownWordSet,
  countUnknownVocab,
  createWordItemFromStory,
  isKnownLemma,
  isQuizPassed,
  mapPosToWordType,
} from './vocab'

describe('romanizeHangul', () => {
  it('romanisiert Hangul-Silben und entfernt eckige Klammern', () => {
    expect(romanizeHangul('[도서관]')).toBe('doseogwan')
    expect(romanizeHangul('안녕하세요')).toBe('annyeonghaseyo')
    expect(romanizeHangul('[한구거]')).toBe('hangugeo')
    expect(romanizeHangul('한국어')).toBe('hangukeo')
  })
})

describe('vocab & completion helpers', () => {
  it('bewertet Quiz-Bestehen ab 2/3 richtig', () => {
    expect(isQuizPassed(undefined)).toBe(false)
    expect(isQuizPassed({ at: 1, quizScore: 1, quizTotal: 3 })).toBe(false)
    expect(isQuizPassed({ at: 1, quizScore: 2, quizTotal: 3 })).toBe(true)
    expect(isQuizPassed({ at: 1, quizScore: 3, quizTotal: 3 })).toBe(true)
  })

  it('erkennt bekannte Lemmas unabhängig von Satzzeichen/Whitespace', () => {
    const known = buildKnownWordSet([{ korean: '독일' }, { korean: '공부하다' }])
    expect(isKnownLemma('독일', known)).toBe(true)
    expect(isKnownLemma('공부하다', known)).toBe(true)
    expect(isKnownLemma('대학교', known)).toBe(false)

    const unknownCount = countUnknownVocab(ALL_STORIES[0], known)
    expect(unknownCount).toBeGreaterThan(0)
    expect(unknownCount).toBeLessThan(ALL_STORIES[0].vocab.length)
  })

  it('mappt Wortarten korrekt und baut gültige WordItems für FSRS', () => {
    expect(mapPosToWordType('Verb')).toBe('verb')
    expect(mapPosToWordType('Adjektiv')).toBe('adjective')
    expect(mapPosToWordType('Nomen')).toBe('noun')
    expect(mapPosToWordType('Konjunktion')).toBe('other')

    const item = createWordItemFromStory({
      korean: '도서관',
      german: 'Bibliothek',
      pos: 'Nomen',
      pronunciation: '[도서관]',
      example: { ko: '도서관에 가요.', de: 'Ich gehe in die Bibliothek.' },
    })
    expect(item.korean).toBe('도서관')
    expect(item.wordType).toBe('noun')
    expect(item.pronunciation).toBe('도서관')
    expect(item.srs).toBeUndefined()
    expect(item.examples).toHaveLength(1)
  })
})

describe('buildLibraryIndex & filterByQuery', () => {
  it('enthält ohne bestandene Geschichten keine Einträge', () => {
    const idx = buildLibraryIndex(ALL_STORIES, emptyStories())
    expect(idx.completedCount).toBe(0)
    expect(idx.totalItems).toBe(0)
  })

  it('schaltet Vokabeln, Verben, Partikeln, Satzmuster und Grammatikregeln nach bestandenem Quiz frei', () => {
    const progress = emptyStories()
    // Nicht bestanden (1/3) darf nicht freischalten
    progress.completed[ALL_STORIES[1].id] = { at: 100, quizScore: 1, quizTotal: 3 }
    // Bestanden (2/3) schaltet frei
    progress.completed[ALL_STORIES[0].id] = { at: 200, quizScore: 2, quizTotal: 3 }

    const idx = buildLibraryIndex(ALL_STORIES, progress)
    expect(idx.completedCount).toBe(1)
    expect(idx.woerter.length).toBeGreaterThan(0)
    expect(idx.verben.length).toBeGreaterThan(0)
    expect(idx.partikeln.length).toBeGreaterThan(0)
    expect(idx.satzmuster.length).toBeGreaterThan(0)
    expect(idx.grammatik.length).toBe(ALL_STORIES[0].grammar.length)

    // Echtzeit-Suche auf Hangul und Deutsch
    const byKo = filterByQuery(idx.woerter, '독일', (w) => [w.ko, w.lemma, w.de])
    expect(byKo.some((w) => w.lemma === '독일')).toBe(true)
    const byDe = filterByQuery(idx.woerter, 'Universität', (w) => [w.ko, w.lemma, w.de])
    expect(byDe.some((w) => w.lemma === '대학교')).toBe(true)
  })
})
