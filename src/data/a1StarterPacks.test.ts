import { describe, expect, it } from 'vitest'
import {
  A1_PART_1,
  A1_PART_2,
  A1_STARTER_PACKS,
  normalizeKoreanForStarter,
  planStarterImport,
  starterEntryToWordItem,
} from './a1StarterPacks'
import type { Folder, WordItem } from '../types'

const SPEC_PART_1_WORDS = [
  // Familie & Personen
  '할머니', '할아버지', '어머니', '아버지', '오빠', '형', '언니', '누나',
  '남동생', '여동생', '친구', '사람', '대학생', '선생님', '회사원', '의사',
  // Orte & Länder
  '집', '학교', '대학교', '도서관', '병원', '회사', '식당', '카페', '커피숍',
  '마트', '호텔', '미장원', '헬스장', '노래방', '나라', '수도', '한국', '독일',
  '미국', '일본', '중국', '프랑스', '서울', '베를린', '프랑크푸르트', '다름슈타트',
  // Essen & Trinken
  '밥', '빵', '케이크', '김치', '라면', '고기', '피자', '스파게티', '불고기',
  '비빔밥', '과일', '사과', '바나나', '수박', '딸기', '아이스크림', '설탕', '소금',
  '물', '우유', '커피', '차', '주스', '콜라',
  // Zeit & Wetter
  '시간', '지금', '어제', '오늘', '내일', '모레', '아침', '점심', '저녁', '밤',
  '생일', '날씨', '비', '눈',
  // Alltag, Körper & Hobbys
  '이름', '직업', '책', '신문', '편지', '이메일', '숙제', '돈', '핸드폰', '컴퓨터',
  '텔레비전', '영화', '드라마', '음악', '노래', '춤', '태권도', '쇼핑', '운동',
  '개', '강아지', '고양이', '옷', '신발', '구두', '머리', '얼굴', '마음',
  '손', '입', '귀', '코',
  // Basis-Verben & Adjektive
  '이다', '있다', '없다', '가다', '오다', '살다', '먹다', '마시다', '보다', '듣다',
  '읽다', '쓰다', '사다', '만들다', '하다', '공부하다', '배우다', '일하다', '요리하다',
  '노래하다', '쇼핑하다', '사랑하다', '좋아하다', '싫어하다', '만나다', '기다리다',
  '주다', '보내다', '자다', '일어나다', '춤을 추다', '좋다', '싫다', '맛있다',
  '맛없다', '재미있다', '예쁘다', '멋있다', '귀엽다', '크다', '작다', '싸다',
  '비싸다', '아프다', '춥다', '덥다', '따뜻하다', '맵다', '바쁘다', '피곤하다', '괜찮다',
]

const SPEC_PART_2_WORDS = [
  // Nomen & Transport
  '버스', '기차', '지하철', '택시', '자전거', '역', '방', '부엌', '주말', '약속',
  '시험', '축구', '조깅', '산책', '피아노', '테니스', '수영', '재즈', '클래식',
  '여름', '겨울', '생선', '야채', '맥주', '얼음', '장미꽃', '선물',
  // Verben, Adjektive & Honorativ
  '타다', '걷다', '묻다', '받다', '치다', '쉬다', '놀다', '넣다', '깨다',
  '산책하다', '조깅하다', '운동하다', '전화하다', '연습하다', '깨끗하다', '시원하다',
  '행복하다', '건강하다', '빠르다', '쉽다', '어렵다', '고맙다', '반갑다', '미안하다',
  '죄송하다', '드시다', '주무시다', '계시다',
  // Konnektoren, Fragewörter & Adverbien
  '그리고', '그렇지만', '그러나', '그래서', '정말', '아주', '너무', '많이', '잘',
  '보통', '일찍', '늦게', '빨리', '열심히', '함께', '같이', '더', '훨씬 더',
  '제일', '가장', '누구', '무엇', '뭐', '어디', '언제', '어느', '왜', '얼마',
  '무슨', '몇',
]

describe('a1StarterPacks', () => {
  it('enthält exakte Ordnernamen gemäß SPEC 4.4', () => {
    expect(A1_PART_1.folderName).toBe('A1 · Teil 1 (Woche 1–7)')
    expect(A1_PART_2.folderName).toBe('A1 · Teil 2 (Woche 8–14)')
  })

  it('deckt Teil 1 und Teil 2 vollständig und in exakter Übereinstimmung mit SPEC 4.4 ab', () => {
    const part1Korean = A1_PART_1.words.map((w) => w.korean)
    const part2Korean = A1_PART_2.words.map((w) => w.korean)

    expect(part1Korean).toEqual(SPEC_PART_1_WORDS)
    expect(part2Korean).toEqual(SPEC_PART_2_WORDS)
  })

  it('enthält keine Duplikate innerhalb oder zwischen den Paketen', () => {
    const allNormalized = A1_STARTER_PACKS.flatMap((p) =>
      p.words.map((w) => normalizeKoreanForStarter(w.korean)),
    )
    expect(new Set(allNormalized).size).toBe(allNormalized.length)
  })

  it('schreibt 도서관 korrekt (ohne Tippfehler 도사관)', () => {
    const allKorean = A1_STARTER_PACKS.flatMap((p) => p.words.map((w) => w.korean))
    expect(allKorean).toContain('도서관')
    expect(allKorean).not.toContain('도사관')
  })

  it('endet jedes Verb und Adjektiv auf 다', () => {
    for (const pack of A1_STARTER_PACKS) {
      for (const word of pack.words) {
        if (word.wordType === 'verb' || word.wordType === 'adjective') {
          expect(word.korean.endsWith('다'), `${word.korean} muss auf 다 enden`).toBe(true)
        }
      }
    }
  })

  it('liefert für alle Einträge deutsche Bedeutungen, Kategorien, gültige Wochen und abweichende Aussprachen', () => {
    for (const w of A1_PART_1.words) {
      expect(w.german.trim().length).toBeGreaterThan(0)
      expect(w.category.trim().length).toBeGreaterThan(0)
      expect(w.week).toBeGreaterThanOrEqual(1)
      expect(w.week).toBeLessThanOrEqual(7)
    }
    for (const w of A1_PART_2.words) {
      expect(w.german.trim().length).toBeGreaterThan(0)
      expect(w.category.trim().length).toBeGreaterThan(0)
      expect(w.week).toBeGreaterThanOrEqual(8)
      expect(w.week).toBeLessThanOrEqual(14)
    }

    const byKo = new Map(A1_STARTER_PACKS.flatMap((p) => p.words).map((w) => [w.korean, w]))
    expect(byKo.get('독일')?.pronunciation).toBe('도길')
    expect(byKo.get('맛있다')?.pronunciation).toBe('마싣따')
    expect(byKo.get('좋다')?.pronunciation).toBe('조타')
    expect(byKo.get('괜찮다')?.pronunciation).toBe('괜찬타')
    expect(byKo.get('같이')?.pronunciation).toBe('가치')
    expect(byKo.get('없다')?.pronunciation).toBe('업따')
  })

  it('konvertiert Starter-Einträge sauber in WordItem inkl. Tag- und Wortart-Mapping', () => {
    const connector = A1_PART_2.words.find((w) => w.korean === '그렇지만')!
    const item = starterEntryToWordItem(connector, {
      folderId: 'f1',
      id: 'w1',
      now: 123456,
      packId: 'a1-part2',
    })

    expect(item.id).toBe('w1')
    expect(item.folderId).toBe('f1')
    expect(item.wordType).toBe('other')
    expect(item.pronunciation).toBe('그러치만')
    expect(item.tags).toContain('connector')
    expect(item.tags).toContain('A1-Teil-2')
    expect(item.createdAt).toBe(123456)
    expect(item.stats.easeFactor).toBe(2.5)
  })

  it('planStarterImport überspringt bereits vorhandene Wörter (normalisiert) und legt Ordner an', () => {
    const existing: Pick<WordItem, 'korean'>[] = [
      { korean: '도서관' },
      { korean: ' 춤을 추다! ' },
      { korean: '학교'.normalize('NFD') },
    ]

    let seq = 0
    const plan = planStarterImport(existing, A1_PART_1, {
      now: 1000,
      newId: () => `id-${++seq}`,
    })

    expect(plan.folder.name).toBe('A1 · Teil 1 (Woche 1–7)')
    expect(plan.newFolders).toHaveLength(1)
    expect(plan.skipped.map((w) => w.korean)).toEqual(['학교', '도서관', '춤을 추다'])
    expect(plan.newWords).toHaveLength(A1_PART_1.words.length - 3)
    expect(plan.newWords.every((w) => w.folderId === plan.folder.id)).toBe(true)
  })

  it('planStarterImport nutzt einen bereits vorhandenen gleichnamigen Ordner wieder', () => {
    const existingFolders: Folder[] = [
      {
        id: 'existing-folder',
        name: 'A1 · Teil 2 (Woche 8–14)',
        parentId: null,
        createdAt: 50,
        updatedAt: 50,
      },
    ]

    const plan = planStarterImport([], 'a1-part2', {
      existingFolders,
      now: 2000,
      newId: () => 'generated-id',
    })

    expect(plan.folder.id).toBe('existing-folder')
    expect(plan.newFolders).toHaveLength(0)
    expect(plan.newWords).toHaveLength(A1_PART_2.words.length)
    expect(plan.newWords[0].folderId).toBe('existing-folder')
  })
})
