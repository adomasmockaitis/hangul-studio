import { describe, expect, it } from 'vitest'
import {
  basicJamo,
  composeSyllable,
  decomposeSyllable,
  expandJamo,
  hasBatchim,
  isJamo,
  isSyllable,
  jamoSequence,
  normalizeKorean,
  splitSyllable,
  stripPronunciation,
} from './hangul'

describe('Hangul-Silben-Zerlegung und -Zusammensetzung', () => {
  it('erkennt Silbenblöcke, Jamo und 받침 korrekt', () => {
    expect(isSyllable('가')).toBe(true)
    expect(isSyllable('힣')).toBe(true)
    expect(isSyllable('ㄱ')).toBe(false)
    expect(isSyllable('A')).toBe(false)
    expect(isSyllable('')).toBe(false)

    expect(isJamo('ㄱ')).toBe(true)
    expect(isJamo('ㅣ')).toBe(true)
    expect(isJamo('가')).toBe(false)
    expect(isJamo('')).toBe(false)

    expect(hasBatchim('가')).toBe(false)
    expect(hasBatchim('한')).toBe(true)
    expect(hasBatchim('닭')).toBe(true)
    expect(hasBatchim('ㄱ')).toBe(false)
  })

  it('zerlegt Silben mit und ohne 받침 sowie mit Doppel-Jamo', () => {
    expect(splitSyllable('가')).toEqual(['ㄱ', 'ㅏ'])
    expect(splitSyllable('한')).toEqual(['ㅎ', 'ㅏ', 'ㄴ'])
    expect(splitSyllable('닭')).toEqual(['ㄷ', 'ㅏ', 'ㄺ'])
    expect(splitSyllable('괜')).toEqual(['ㄱ', 'ㅙ', 'ㄴ'])
    expect(splitSyllable('ㄱ')).toEqual(['ㄱ'])
    expect(splitSyllable('')).toEqual([])

    expect(decomposeSyllable('한')).toEqual({ initial: 'ㅎ', medial: 'ㅏ', final: 'ㄴ' })
    expect(decomposeSyllable('가')).toEqual({ initial: 'ㄱ', medial: 'ㅏ', final: '' })
    expect(decomposeSyllable('쌍')).toEqual({ initial: 'ㅆ', medial: 'ㅏ', final: 'ㅇ' })
    expect(decomposeSyllable('없')).toEqual({ initial: 'ㅇ', medial: 'ㅓ', final: 'ㅄ' })
    expect(decomposeSyllable('A')).toBeNull()
  })

  it('setzt Silben aus Anlaut, Vokal und optionalem Endlaut zusammen', () => {
    expect(composeSyllable('ㄱ', 'ㅏ')).toBe('가')
    expect(composeSyllable('ㅎ', 'ㅏ', 'ㄴ')).toBe('한')
    expect(composeSyllable('ㄱ', 'ㅙ', 'ㄴ')).toBe('괜')
    expect(composeSyllable('ㄷ', 'ㅏ', 'ㄺ')).toBe('닭')
    expect(composeSyllable('ㅆ', 'ㅏ', 'ㅇ')).toBe('쌍')

    // Ungültige Kombinationen
    expect(composeSyllable('ㅏ', 'ㅏ')).toBeNull()
    expect(composeSyllable('ㄱ', 'ㄱ')).toBeNull()
    expect(composeSyllable('ㄱ', 'ㅏ', 'ㄸ')).toBeNull()
    expect(composeSyllable('ㄱ', 'ㅏ', 'ㅃ')).toBeNull()
    expect(composeSyllable('ㄱ', 'ㅏ', 'ㅉ')).toBeNull()
  })

  it('führt einen vollständigen Round-Trip über verschiedene Hangul-Silben aus', () => {
    const sample = '안녕하세요한국어읽다괜찮아요닭쌍꿈'
    for (const ch of sample) {
      const parts = decomposeSyllable(ch)
      expect(parts).not.toBeNull()
      expect(composeSyllable(parts!.initial, parts!.medial, parts!.final)).toBe(ch)
    }
  })

  it('zerlegt zusammengesetzte Jamo und extrahiert Grund-Jamo-Folgen', () => {
    expect(expandJamo('ㅘ')).toEqual(['ㅗ', 'ㅏ'])
    expect(expandJamo('ㅙ')).toEqual(['ㅗ', 'ㅏ', 'ㅣ'])
    expect(expandJamo('ㄺ')).toEqual(['ㄹ', 'ㄱ'])
    expect(expandJamo('ㄱ')).toEqual(['ㄱ'])

    expect(jamoSequence('과')).toEqual(['ㄱ', 'ㅗ', 'ㅏ'])
    expect(basicJamo('가나다')).toEqual(['ㄱ', 'ㅏ', 'ㄴ', 'ㄷ'])
  })

  it('normalisiert Koreanisch und entfernt Ausspracheklammern', () => {
    expect(normalizeKorean(' 안녕, 하세요! ')).toBe('안녕하세요')
    expect(stripPronunciation('[한구거]')).toBe('한구거')
  })
})
