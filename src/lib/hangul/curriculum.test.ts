import { describe, expect, it } from 'vitest'
import {
  ALL_JAMO,
  BASIC_CONSONANTS,
  BASIC_VOWELS,
  COMPOUND_BATCHIM,
  COMPOUND_VOWELS,
  DOUBLE_CONSONANTS,
  MINIMAL_PAIR_SETS,
  REAL_BATCHIM_SOUNDS,
  SEJONG_CONSONANT_GROUPS,
  SYLLABLE_BLOCKS,
} from './curriculum'

const L = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const V = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ']
const T = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']

function extractSyllableJamo(word: string): string[] {
  const out: string[] = []
  for (const ch of word) {
    const code = ch.charCodeAt(0)
    if (code >= 0xac00 && code <= 0xd7a3) {
      const s = code - 0xac00
      out.push(L[Math.floor(s / 588)])
      out.push(V[Math.floor((s % 588) / 28)])
      const t = T[s % 28]
      if (t) out.push(t)
    } else {
      out.push(ch)
    }
  }
  return out
}

describe('hangul/curriculum', () => {
  it('hat die exakten Jamo- und 받침-Anzahlen 14 / 5 / 10 / 11 / 11', () => {
    expect(BASIC_CONSONANTS).toHaveLength(14)
    expect(DOUBLE_CONSONANTS).toHaveLength(5)
    expect(BASIC_VOWELS).toHaveLength(10)
    expect(COMPOUND_VOWELS).toHaveLength(11)
    expect(COMPOUND_BATCHIM).toHaveLength(11)
    expect(ALL_JAMO).toHaveLength(14 + 5 + 10 + 11)
  })

  it('hat eindeutige Jamo-Zeichen über alle 40 Jamo sowie über die 11 Doppel-받침', () => {
    const jamoList = ALL_JAMO.map((j) => j.jamo)
    expect(new Set(jamoList).size).toBe(jamoList.length)

    const batchimList = COMPOUND_BATCHIM.map((b) => b.jamo)
    expect(new Set(batchimList).size).toBe(batchimList.length)
  })

  it('jedes Jamo-Beispielwort enthält das jeweilige Jamo tatsächlich', () => {
    for (const entry of ALL_JAMO) {
      const jamos = extractSyllableJamo(entry.example.korean)
      expect(
        jamos.includes(entry.jamo),
        `Beispielwort "${entry.example.korean}" muss "${entry.jamo}" enthalten (gefunden: ${jamos.join(', ')})`,
      ).toBe(true)
      expect(entry.name.trim().length).toBeGreaterThan(0)
      expect(entry.soundDe.trim().length).toBeGreaterThan(0)
      expect(entry.romanization.trim().length).toBeGreaterThan(0)
      expect(entry.example.german.trim().length).toBeGreaterThan(0)
    }
  })

  it('jedes der 11 zusammengesetzten 받침 hat das SPEC-Beispielwort und enthält das 받침', () => {
    const specExamples = ['몫', '앉다', '많다', '읽다', '젊다', '짧다', '외곬', '핥다', '읊다', '잃다', '없다']
    expect(COMPOUND_BATCHIM.map((b) => b.example.korean)).toEqual(specExamples)

    for (const entry of COMPOUND_BATCHIM) {
      const jamos = extractSyllableJamo(entry.example.korean)
      expect(
        jamos.includes(entry.jamo),
        `받침-Beispiel "${entry.example.korean}" muss "${entry.jamo}" enthalten`,
      ).toBe(true)
    }
  })

  it('deckt alle Sejong-Artikulationsgruppen, 4 Silbenblock-Typen und 7 reale Endlaute ab', () => {
    expect(SEJONG_CONSONANT_GROUPS.map((g) => g.id)).toEqual([
      'velar',
      'alveolar',
      'bilabial',
      'dental',
      'glottal',
    ])
    const allChainConsonants = new Set(SEJONG_CONSONANT_GROUPS.flatMap((g) => g.chain))
    for (const c of [...BASIC_CONSONANTS, ...DOUBLE_CONSONANTS]) {
      expect(allChainConsonants.has(c.jamo)).toBe(true)
    }

    expect(SYLLABLE_BLOCKS.map((b) => b.kind)).toEqual([
      'KV_vertical',
      'KV_horizontal',
      'KVK',
      'KVKK',
    ])
    expect(REAL_BATCHIM_SOUNDS).toHaveLength(7)
  })

  it('enthält die vollständigen Minimalpaar-Sets aus SPEC 1.3', () => {
    const allWords = new Set(MINIMAL_PAIR_SETS.flatMap((s) => s.items.map((i) => i.korean)))
    for (const expected of [
      '가다', '까다', '카',
      '다리', '따다', '타다',
      '바다', '빠루', '파',
      '사다', '싸다',
      '자다', '짜다', '차다',
      '비싸다', '가짜', '진짜',
      '어', '오', '우', '으', '애', '에',
    ]) {
      expect(allWords.has(expected), `Minimalpaar-Wort ${expected} fehlt`).toBe(true)
    }
  })
})
