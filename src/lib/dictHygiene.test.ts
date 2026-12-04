import { describe, expect, it } from 'vitest'
import type { WordItem } from '../types'
import { applyHygieneFix, checkDictHygiene, checkWordHygiene } from './dictHygiene'

function makeWord(partial: Partial<WordItem> & Pick<WordItem, 'korean' | 'german'>): WordItem {
  return {
    id: 'w-1',
    wordType: 'noun',
    tags: [],
    createdAt: 1000,
    stats: {
      correctCount: 0,
      wrongCount: 0,
      lastReviewed: null,
      streak: 0,
      easeFactor: 2.5,
    },
    ...partial,
  }
}

describe('dictHygiene', () => {
  it('1. erkennt den Tippfehler 도사관 → 도서관 mit 1-Klick-Fix', () => {
    const w = makeWord({ id: 'w1', korean: '도사관', german: 'Bibliothek' })
    const res = checkWordHygiene(w)
    expect(res).toHaveLength(1)
    expect(res[0].issue).toBe('typo')
    expect(res[0].fix).toEqual({ korean: '도서관' })
    const fixed = applyHygieneFix(w, res[0], 5000)
    expect(fixed.korean).toBe('도서관')
    expect(fixed.updatedAt).toBe(5000)
  })

  it('2. erkennt weitere bekannte Tippfehler (선셍님, 김치찌게, 안영하세요)', () => {
    expect(checkWordHygiene(makeWord({ korean: '선셍님', german: 'Lehrer' }))[0]?.fix).toEqual({ korean: '선생님' })
    expect(checkWordHygiene(makeWord({ korean: '김치찌게', german: 'Kimchi-Eintopf' }))[0]?.fix).toEqual({ korean: '김치찌개' })
    expect(checkWordHygiene(makeWord({ korean: '안영하세요', german: 'Hallo', wordType: 'other' }))[0]?.fix).toEqual({ korean: '안녕하세요' })
  })

  it('3. erkennt phonetische Schreibfehler wie 한국거 → 한국어 und 마싯다 → 맛있다', () => {
    const r1 = checkWordHygiene(makeWord({ korean: '한국거', german: 'Koreanisch' }))
    expect(r1[0]?.issue).toBe('typo')
    expect(r1[0]?.fix).toEqual({ korean: '한국어' })

    const r2 = checkWordHygiene(makeWord({ korean: '마싯다', german: 'lecker sein', wordType: 'adjective' }))
    expect(r2[0]?.issue).toBe('typo')
    expect(r2[0]?.fix).toEqual({ korean: '맛있다' })
  })

  it('4. erkennt mitgespeicherten Kontextrest „친구와 함께“', () => {
    const res = checkWordHygiene(makeWord({ korean: '친구와 함께', german: 'Freund' }))
    expect(res[0]?.issue).toBe('particle_remnant')
    expect(res[0]?.fix).toEqual({ korean: '친구' })
  })

  it('5. erkennt mitgespeicherten Kontextrest „가족과 같이“', () => {
    const res = checkWordHygiene(makeWord({ korean: '가족과 같이', german: 'Familie' }))
    expect(res[0]?.issue).toBe('particle_remnant')
    expect(res[0]?.fix).toEqual({ korean: '가족' })
  })

  it('6. erkennt Orts-/Richtungspartikel „학교에“', () => {
    const res = checkWordHygiene(makeWord({ korean: '학교에', german: 'Schule' }))
    expect(res[0]?.issue).toBe('particle_remnant')
    expect(res[0]?.fix).toEqual({ korean: '학교' })
  })

  it('7. erkennt Objektpartikel „밥을“ und „사과를“', () => {
    expect(checkWordHygiene(makeWord({ korean: '밥을', german: 'Reis' }))[0]?.fix).toEqual({ korean: '밥' })
    expect(checkWordHygiene(makeWord({ korean: '사과를', german: 'Apfel' }))[0]?.fix).toEqual({ korean: '사과' })
  })

  it('8. erkennt weitere Partikelreste wie „집에서“ und „선생님에게“', () => {
    expect(checkWordHygiene(makeWord({ korean: '집에서', german: 'Haus' }))[0]?.fix).toEqual({ korean: '집' })
    expect(checkWordHygiene(makeWord({ korean: '선생님에게', german: 'Lehrer' }))[0]?.fix).toEqual({ korean: '선생님' })
  })

  it('9. erkennt Subjekt-/Themapartikel „친구가“ und „책은“', () => {
    expect(checkWordHygiene(makeWord({ korean: '친구가', german: 'Freund' }))[0]?.fix).toEqual({ korean: '친구' })
    expect(checkWordHygiene(makeWord({ korean: '책은', german: 'Buch' }))[0]?.fix).toEqual({ korean: '책' })
  })

  it('10. erkennt Verb ohne -다-Grundform über wordType („먹어요“ → „먹다“)', () => {
    const res = checkWordHygiene(makeWord({ korean: '먹어요', german: 'essen', wordType: 'verb' }))
    expect(res[0]?.issue).toBe('missing_da_base')
    expect(res[0]?.fix).toEqual({ korean: '먹다' })
  })

  it('11. erkennt Verb ohne -다-Grundform über deutschen Infinitiv bei wordType other („공부해요“ → „공부하다“)', () => {
    const res = checkWordHygiene(makeWord({ korean: '공부해요', german: 'lernen', wordType: 'other' }))
    expect(res[0]?.issue).toBe('missing_da_base')
    expect(res[0]?.fix).toEqual({ korean: '공부하다', wordType: 'verb' })
  })

  it('12. erkennt Adjektiv und formelle Form ohne -다-Grundform („예뻐요“ → „예쁘다“, „갑니다“ → „가다“)', () => {
    const r1 = checkWordHygiene(makeWord({ korean: '예뻐요', german: 'hübsch sein', wordType: 'adjective' }))
    expect(r1[0]?.issue).toBe('missing_da_base')
    expect(r1[0]?.fix).toEqual({ korean: '예쁘다' })

    const r2 = checkWordHygiene(makeWord({ korean: '갑니다', german: 'gehen', wordType: 'verb' }))
    expect(r2[0]?.issue).toBe('missing_da_base')
    expect(r2[0]?.fix).toEqual({ korean: '가다' })
  })

  it('13. erkennt Leerzeichen-, Zero-Width- und Satzzeichen-Müll mit Fix', () => {
    const res = checkWordHygiene(makeWord({ korean: '  도서관.  ', german: '  Bibliothek, ' }))
    expect(res[0]?.issue).toBe('whitespace_punctuation')
    expect(res[0]?.fix).toEqual({ korean: '도서관', german: 'Bibliothek' })
  })

  it('14. erkennt gemischte Schriften (Latein in Koreanisch oder Hangul in Deutsch) sowie vertauschte Felder', () => {
    const mixed = checkWordHygiene(makeWord({ korean: '학교 school', german: 'Schule' }))
    expect(mixed[0]?.issue).toBe('mixed_script')
    expect(mixed[0]?.fix).toEqual({ korean: '학교' })

    const swapped = checkWordHygiene(makeWord({ korean: 'Schule', german: '학교' }))
    expect(swapped[0]?.issue).toBe('mixed_script')
    expect(swapped[0]?.fix).toEqual({ korean: '학교', german: 'Schule' })

    const hangulInDe = checkWordHygiene(makeWord({ korean: '물', german: 'Wasser (물)' }))
    expect(hangulInDe[0]?.issue).toBe('mixed_script')
  })

  it('15. erzeugt keine Fehlalarme bei korrekten Wörtern inkl. scheinbarer Partikel-Endungen', () => {
    const validWords: WordItem[] = [
      makeWord({ id: 'v1', korean: '도서관', german: 'Bibliothek', wordType: 'noun' }),
      makeWord({ id: 'v2', korean: '사과', german: 'Apfel', wordType: 'noun' }),
      makeWord({ id: 'v3', korean: '포도', german: 'Weintraube', wordType: 'noun' }),
      makeWord({ id: 'v4', korean: '수도', german: 'Hauptstadt', wordType: 'noun' }),
      makeWord({ id: 'v5', korean: '가을', german: 'Herbst', wordType: 'noun' }),
      makeWord({ id: 'v6', korean: '겨울', german: 'Winter', wordType: 'noun' }),
      makeWord({ id: 'v7', korean: '고양이', german: 'Katze', wordType: 'noun' }),
      makeWord({ id: 'v8', korean: '어머니', german: 'Mutter', wordType: 'noun' }),
      makeWord({ id: 'v9', korean: '노래', german: 'Lied', wordType: 'noun' }),
      makeWord({ id: 'v10', korean: '춤을 추다', german: 'tanzen', wordType: 'verb' }),
      makeWord({ id: 'v11', korean: '함께', german: 'zusammen', wordType: 'other' }),
      makeWord({ id: 'v12', korean: '내일', german: 'morgen', wordType: 'noun' }),
      makeWord({ id: 'v13', korean: '좋다', german: 'gut sein', wordType: 'adjective' }),
    ]

    expect(checkDictHygiene(validWords)).toEqual([])
  })

  it('16. prüft eine gemischte Wörterbuch-Liste gebündelt über checkDictHygiene', () => {
    const list = [
      makeWord({ id: 'a', korean: '도사관', german: 'Bibliothek' }),
      makeWord({ id: 'b', korean: '학교', german: 'Schule' }),
      makeWord({ id: 'c', korean: '밥을', german: 'Reis' }),
      makeWord({ id: 'd', korean: '마셔요', german: 'trinken', wordType: 'verb' }),
    ]
    const suggestions = checkDictHygiene(list)
    expect(suggestions.map((s) => s.wordId)).toEqual(['a', 'c', 'd'])
  })
})
