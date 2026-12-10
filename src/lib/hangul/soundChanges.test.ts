import { describe, expect, it } from 'vitest'
import { pronounce } from './soundChanges'

describe('hangul/soundChanges', () => {
  describe('SPEC 1.4 Pflichtbeispiele', () => {
    it.each([
      ['한국어', '한구거', 'liaison'],
      ['독일', '도길', 'liaison'],
      ['음악', '으막', 'liaison'],
      ['일어나요', '이러나요', 'liaison'],
      ['먹어요', '머거요', 'liaison'],
      ['꽃이', '꼬치', 'liaison'],
      ['좋다', '조타', 'aspiration'],
      ['괜찮다', '괜찬타', 'aspiration'],
      ['같이', '가치', 'palatalization'],
      ['굳이', '구지', 'palatalization'],
      ['읽어요', '일거요', 'liaison'],
      ['싫어하다', '시러하다', 'h_deletion'],
      ['없어요', '업써요', 'liaison'],
    ] as const)('%s → %s (enthält Regel %s)', (input, expected, expectedRule) => {
      const res = pronounce(input)
      expect(res.result).toBe(expected)
      expect(res.rules).toContain(expectedRule)
    })
  })

  describe('ㅎ-Ausfall, Aspiration, Tensierung, Nasalierung, Liquidierung & Neutralisierung', () => {
    it('wendet ㅎ-Ausfall vor Vokal korrekt an', () => {
      expect(pronounce('좋아요')).toEqual({ result: '조아요', rules: ['h_deletion'] })
      expect(pronounce('많아요')).toEqual({ result: '마나요', rules: ['h_deletion', 'liaison'] })
      expect(pronounce('싫어하다')).toEqual({ result: '시러하다', rules: ['h_deletion', 'liaison'] })
    })

    it('wendet ㅎ-Aspiration in beide Richtungen an', () => {
      expect(pronounce('많다')).toEqual({ result: '만타', rules: ['aspiration'] })
      expect(pronounce('잃다')).toEqual({ result: '일타', rules: ['aspiration'] })
      expect(pronounce('그렇지만')).toEqual({ result: '그러치만', rules: ['aspiration'] })
      expect(pronounce('따뜻하다')).toEqual({ result: '따뜨타다', rules: ['aspiration'] })
      expect(pronounce('행복하다')).toEqual({ result: '행보카다', rules: ['aspiration'] })
      expect(pronounce('연습하다')).toEqual({ result: '연스파다', rules: ['aspiration'] })
    })

    it('wendet Tensierung nach Obstruenten und Doppel-받침 korrekt an', () => {
      expect(pronounce('학교')).toEqual({ result: '학꾜', rules: ['tensification'] })
      expect(pronounce('대학생')).toEqual({ result: '대학쌩', rules: ['tensification'] })
      expect(pronounce('먹다')).toEqual({ result: '먹따', rules: ['tensification'] })
      expect(pronounce('있다')).toEqual({ result: '읻따', rules: ['final_neutralization', 'tensification'] })
      expect(pronounce('없다')).toEqual({ result: '업따', rules: ['cluster_simplification', 'tensification'] })
      expect(pronounce('읽다')).toEqual({ result: '익따', rules: ['cluster_simplification', 'tensification'] })
      expect(pronounce('읽고')).toEqual({ result: '일꼬', rules: ['cluster_simplification', 'tensification'] })
      expect(pronounce('없어요').rules).toContain('tensification')
    })

    it('wendet Nasalierung korrekt an', () => {
      expect(pronounce('합니다')).toEqual({ result: '함니다', rules: ['nasalization'] })
      expect(pronounce('감사합니다')).toEqual({ result: '감사함니다', rules: ['nasalization'] })
      expect(pronounce('작년')).toEqual({ result: '장년', rules: ['nasalization'] })
      expect(pronounce('국물')).toEqual({ result: '궁물', rules: ['nasalization'] })
      expect(pronounce('있는')).toEqual({ result: '인는', rules: ['final_neutralization', 'nasalization'] })
      expect(pronounce('없는')).toEqual({ result: '엄는', rules: ['cluster_simplification', 'nasalization'] })
    })

    it('wendet Liquidierung und Auslaut-Neutralisierung korrekt an', () => {
      expect(pronounce('신라')).toEqual({ result: '실라', rules: ['liquidization'] })
      expect(pronounce('옷')).toEqual({ result: '옫', rules: ['final_neutralization'] })
      expect(pronounce('부엌')).toEqual({ result: '부억', rules: ['final_neutralization'] })
      expect(pronounce('장미꽃')).toEqual({ result: '장미꼳', rules: ['final_neutralization'] })
    })

    it('lässt ㅇ-받침 und unveränderliche Wörter unberührt und verarbeitet Mehrwort-Ausdrücke', () => {
      expect(pronounce('고양이')).toEqual({ result: '고양이', rules: [] })
      expect(pronounce('친구')).toEqual({ result: '친구', rules: [] })
      expect(pronounce('도서관')).toEqual({ result: '도서관', rules: [] })
      expect(pronounce('춤을 추다')).toEqual({ result: '추믈 추다', rules: ['liaison'] })
    })

    it('wendet Standardaussprache-Ausnahmen an (맛없다 → 마덥따)', () => {
      const res = pronounce('맛없다')
      expect(res.result).toBe('마덥따')
      expect(res.rules).toContain('final_neutralization')
      expect(res.rules).toContain('liaison')
      expect(res.rules).toContain('tensification')

      const polite = pronounce('맛없어요')
      expect(polite.result).toBe('마덥써요')
      expect(polite.rules).toContain('liaison')
    })
  })
})
