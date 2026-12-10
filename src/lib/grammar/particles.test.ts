import { describe, expect, it } from 'vitest'
import {
  attach,
  attachDetailed,
  composeSyllable,
  decomposeSyllable,
  getBatchim,
  hasBatchim,
  hasRieulBatchim,
  isHangulSyllable,
  selectParticle,
  type Particle,
} from './particles'

describe('Hangul-Silben- und 받침-Erkennung', () => {
  it.each([
    ['책', true, 'ㄱ', false],
    ['학생', true, 'ㅇ', false],
    ['물', true, 'ㄹ', true],
    ['서울', true, 'ㄹ', true],
    ['지하철', true, 'ㄹ', true],
    ['닭', true, 'ㄺ', false],
    ['삶', true, 'ㄻ', false],
    ['여덟', true, 'ㄼ', false],
    ['값', true, 'ㅄ', false],
    ['친구', false, '', false],
    ['학교', false, '', false],
    ['바나나', false, '', false],
    ['나', false, '', false],
    ['저', false, '', false],
    ['책.', true, 'ㄱ', false],
    ['친구!', false, '', false],
    ['물?', true, 'ㄹ', true],
    ['0', true, '', false],
    ['1', true, '', true],
    ['2', false, '', false],
    ['3', true, '', false],
    ['4', false, '', false],
    ['5', false, '', false],
    ['6', true, '', false],
    ['7', true, '', true],
    ['8', true, '', true],
    ['9', false, '', false],
    ['2층', true, 'ㅇ', false],
    ['K-Pop', true, '', false],
    ['TV', false, '', false],
    ['Hotel', true, '', true],
    ['', false, '', false],
  ])('hasBatchim/getBatchim/hasRieulBatchim(%j)', (word, expectedBatchim, expectedTail, expectedRieul) => {
    expect(hasBatchim(word)).toBe(expectedBatchim)
    expect(getBatchim(word)).toBe(expectedTail)
    expect(hasRieulBatchim(word)).toBe(expectedRieul)
  })

  it('zerlegt und komponiert Hangul-Silben exakt', () => {
    expect(isHangulSyllable('한')).toBe(true)
    expect(isHangulSyllable('A')).toBe(false)
    expect(isHangulSyllable('')).toBe(false)

    expect(decomposeSyllable('한')).toEqual({
      lead: 'ㅎ',
      vowel: 'ㅏ',
      tail: 'ㄴ',
      leadIdx: 18,
      vowelIdx: 0,
      tailIdx: 4,
    })
    expect(composeSyllable('ㅎ', 'ㅏ', 'ㄴ')).toBe('한')
    expect(composeSyllable('ㄱ', 'ㅏ')).toBe('가')
  })
})

describe('Partikel-Anbindung attach(noun, particle)', () => {
  it.each<[string, Particle, string]>([
    // 이/가
    ['학생', '이/가', '학생이'],
    ['친구', '이/가', '친구가'],
    ['물', '이/가', '물이'],
    ['닭', '이/가', '닭이'],
    // 을/를
    ['밥', '을/를', '밥을'],
    ['커피', '을/를', '커피를'],
    ['물', '을/를', '물을'],
    ['K-Pop', '을/를', 'K-Pop을'],
    ['TV', '을/를', 'TV를'],
    // 은/는
    ['이름', '은/는', '이름은'],
    ['오빠', '은/는', '오빠는'],
    ['저', '은/는', '저는'],
    ['나', '은/는', '나는'],
    // 과/와
    ['빵', '과/와', '빵과'],
    ['우유', '과/와', '우유와'],
    ['김치', '과/와', '김치와'],
    ['라면', '과/와', '라면과'],
    // 이에요/예요
    ['학생', '이에요/예요', '학생이에요'],
    ['의사', '이에요/예요', '의사예요'],
    ['책', '이에요/예요', '책이에요'],
    ['고양이', '이에요/예요', '고양이예요'],
    // 이었어요/였어요
    ['학생', '이었어요/였어요', '학생이었어요'],
    ['의사', '이었어요/였어요', '의사였어요'],
    ['월요일', '이었어요/였어요', '월요일이었어요'],
    ['어제', '이었어요/였어요', '어제였어요'],
    // (으)로 inkl. ㄹ-Sonderfall und Doppel-받침
    ['집', '(으)로', '집으로'],
    ['부산', '(으)로', '부산으로'],
    ['학교', '(으)로', '학교로'],
    ['버스', '(으)로', '버스로'],
    ['지하철', '(으)로', '지하철로'],
    ['서울', '(으)로', '서울로'],
    ['물', '(으)로', '물로'],
    ['닭', '(으)로', '닭으로'],
    ['삶', '(으)로', '삶으로'],
    ['집', '으로/로', '집으로'],
    ['서울', '으로/로', '서울로'],
    // 이랑/랑
    ['친구', '이랑/랑', '친구랑'],
    ['동생', '이랑/랑', '동생이랑'],
    // 아/야 (Vokativ)
    ['민수', '아/야', '민수야'],
    ['지민', '아/야', '지민아'],
    // Unveränderliche Partikeln & ∅
    ['친구', '의', '친구의'],
    ['학교', '에', '학교에'],
    ['도서관', '에서', '도서관에서'],
    ['선생님', '께', '선생님께'],
    ['동생', '에게', '동생에게'],
    ['친구', '한테', '친구한테'],
    ['커피', '도', '커피도'],
    ['물', '만', '물만'],
    ['빵', '하고', '빵하고'],
    ['오늘', '∅', '오늘'],
  ])('attach(%j, %j) -> %j', (noun, particle, expected) => {
    expect(attach(noun, particle)).toBe(expected)
  })
})

describe('Kontraktionen und Erklärungen', () => {
  it.each<[string, Particle, string]>([
    ['나', '이/가', '내가'],
    ['저', '이/가', '제가'],
    ['너', '이/가', '네가'],
    ['누구', '이/가', '누가'],
    ['나', '의', '내'],
    ['저', '의', '제'],
    ['너', '의', '네'],
  ])('Kontraktion %s + %s -> %s', (noun, particle, expected) => {
    const detailed = attachDetailed(noun, particle)
    expect(detailed.form).toBe(expected)
    expect(detailed.contracted).toBe(true)
    expect(detailed.explanation).toContain('Kontraktion')
  })

  it('kann Kontraktionen optional deaktivieren (contract: false)', () => {
    expect(attach('나', '이/가', { contract: false })).toBe('나가')
    expect(attach('저', '의', { contract: false })).toBe('저의')
    expect(selectParticle('서울', '(으)로')).toBe('로')
  })

  it('liefert aussagekräftige deutsche Erklärungen für 3-Schritte-Feedback', () => {
    expect(attachDetailed('서울', '(으)로').explanation).toContain('ㄹ-받침')
    expect(attachDetailed('집', '(으)로').explanation).toContain('받침')
    expect(attachDetailed('학교', '(으)로').explanation).toContain('Vokal')
    expect(attachDetailed('오늘', '∅').explanation).toContain('Null-Partikel')
  })
})
