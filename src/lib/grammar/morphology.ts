/**
 * Deterministische koreanische Verb- und Adjektiv-Morphologie (A1 / Plan 5.1).
 * Unterstützt reguläre und unregelmäßige Konjugation (ㅂ/ㄷ/ㅅ/ㅎ/ㅡ/ㄹ/르/러/우/하다),
 * Präsens & Vergangenheit, informell & formell (inkl. Frage), Honorativ sowie Verneinung.
 */

import { composeSyllable, decomposeSyllable, isHangulSyllable } from './particles'

export type Tense = 'present' | 'past'
export type SpeechStyle = 'informal' | 'formal'
export type NegationType = 'an' | 'mot' | 'ji-anta' | 'ji-mot'

export type IrregularityGroup =
  | 'regular'
  | 'p-u'
  | 'p-o'
  | 'd-l'
  | 's-drop'
  | 'h-drop'
  | 'eu-drop'
  | 'l-drop'
  | 'reu'
  | 'reo'
  | 'u-drop'
  | 'hada'
  | 'copula'
  | 'anida'
  | 'honorific-stem'

export interface ConjugateOptions {
  tense: Tense
  style: SpeechStyle
  honorific: boolean
  negation?: NegationType
  question?: boolean
  /** Für 이다 (Kopula): true -> 이에요/이었어요, false -> 예요/였어요, undefined -> beides. */
  hasBatchim?: boolean
}

export interface ConjugationResult {
  form: string
  lemma: string
  stem: string
  group: IrregularityGroup
  explanation: string
  options: Required<Pick<ConjugateOptions, 'tense' | 'style' | 'honorific' | 'question'>> &
    Pick<ConjugateOptions, 'negation' | 'hasBatchim'>
}

const D_TAIL_INDEX = 7
const RIEUL_TAIL_INDEX = 8
const BIEUP_TAIL_INDEX = 17
const SSANGSIOT_TAIL_INDEX = 20

/**
 * Lexikon für Unregelmäßigkeits-Gruppen, Ausnahmen, Honorativ-Suppletiva
 * und trennbare vs. untrennbare 하다-Verben/-Adjektive.
 */
export const IRREGULAR_LEXICON = {
  /** ㅂ-Unregelmäßige (ㅂ -> 우): 춥다 -> 추워요 */
  pIrregularU: new Set<string>([
    '춥다', '덥다', '맵다', '고맙다', '쉽다', '어렵다', '귀엽다', '반갑다',
    '가깝다', '무겁다', '가볍다', '뜨겁다', '차갑다', '무섭다', '즐겁다',
    '아름답다', '부럽다', '미끄럽다', '자연스럽다', '싱겁다', '그립다',
    '외롭다', '새롭다', '굽다',
  ]),
  /** ㅂ-Unregelmäßige (ㅂ -> 오): 돕다 -> 도와요, 곱다 -> 고와요 */
  pIrregularO: new Set<string>(['돕다', '곱다']),
  /** Regelmäßige ㅂ-Stämme (Ausnahmen, behalten ㅂ) */
  pRegular: new Set<string>(['입다', '잡다', '좁다', '접다', '뽑다', '씹다', '업다', '집다']),
  /** ㄷ-Unregelmäßige (ㄷ -> ㄹ vor Vokal): 듣다 -> 들어요 */
  dIrregular: new Set<string>(['듣다', '걷다', '묻다', '싣다', '깨닫다', '붇다', '일컫다']),
  /** Regelmäßige ㄷ-Stämme (Ausnahmen, behalten ㄷ) */
  dRegular: new Set<string>(['받다', '닫다', '믿다', '얻다', '쏟다', '뻗다', '뜯다', '돋다']),
  /** ㅅ-Unregelmäßige (ㅅ fällt vor Vokal-Endungen weg, keine Kontraktion): 낫다 -> 나아요 */
  sIrregular: new Set<string>(['낫다', '짓다', '붓다', '잇다', '긋다', '젓다']),
  /** Regelmäßige ㅅ-Stämme (Ausnahmen, behalten ㅅ) */
  sRegular: new Set<string>(['씻다', '웃다', '벗다', '빼앗다', '빗다', '솟다']),
  /** ㅎ-Unregelmäßige (Farb-/Formadjektive; ㅎ fällt vor 아/어 weg + Vokal-Kontraktion): 하얗다 -> 하얘요 */
  hIrregular: new Set<string>([
    '하얗다', '빨갛다', '노랗다', '파랗다', '까맣다',
    '그렇다', '어떻다', '이렇다', '저렇다', '동그랗다',
  ]),
  /** Regelmäßige ㅎ-Stämme (Ausnahmen, behalten ㅎ; 놓다 -> 놓아요, 놔요 ist umgangssprachlich) */
  hRegular: new Set<string>(['좋다', '놓다', '넣다', '많다', '괜찮다', '싫다', '낳다', '쌓다', '닿다']),
  /** Stämme auf -르다, die regelmäßig per ㅡ-Ausfall beugen (nicht 르-unregelmäßig) */
  reuRegularEuDrop: new Set<string>(['따르다', '치르다', '들르다']),
  /** 러-Unregelmäßige: 이르다 -> 이르러요, 푸르다 -> 푸르러요 */
  reoIrregular: new Set<string>(['이르다', '푸르다']),
  /** ㅜ-Ausfall: 푸다 -> 퍼요 */
  uIrregular: new Set<string>(['푸다']),
  /** Honorativ-Suppletiva */
  honorificSuppletives: {
    먹다: '드시다',
    마시다: '드시다',
    자다: '주무시다',
    있다: '계시다',
    말하다: '말씀하시다',
  } as Readonly<Record<string, string>>,
  /** Stämme, die bereits -(으)시- bzw. Honorativ sind */
  alreadyHonorific: new Set<string>([
    '드시다', '주무시다', '계시다', '말씀하시다',
    '오시다', '가시다', '보시다', '하시다', '편찮으시다',
  ]),
  /** Trennbare Nomen+하다-Verben: Verneinung schiebt 안/못 dazwischen (공부 안 해요) */
  separableHadaVerbs: new Set<string>([
    '공부하다', '일하다', '요리하다', '노래하다', '쇼핑하다', '사랑하다',
    '말하다', '말씀하시다', '산책하다', '조깅하다', '운동하다', '전화하다',
    '연습하다', '수영하다', '청소하다', '준비하다', '주문하다', '등산하다',
    '이야기하다', '소개하다', '확인하다', '결정하다', '노력하다', '졸업하다',
    '입학하다', '데이트하다', '해결하다', '전하다', '조심하다', '수입하다',
    '숙제하다', '식사하다', '출발하다', '도착하다', '약속하다', '질문하다',
    '대답하다', '구경하다', '여행하다',
  ]),
  /** Untrennbare 하다-Verben und -Adjektive: 안/못 steht davor (안 좋아해요, 안 피곤해요) */
  inseparableHada: new Set<string>([
    '하다', '좋아하다', '싫어하다', '따뜻하다', '피곤하다', '깨끗하다',
    '시원하다', '행복하다', '건강하다', '미안하다', '죄송하다', '유명하다',
    '한가하다', '편리하다', '중요하다', '필요하다', '친절하다', '조용하다',
    '복잡하다', '심심하다', '불편하다', '편하다', '착하다', '똑똑하다',
    '잘하다', '못하다',
  ]),
  /** Bekannte A1-Adjektive (qualitative Verben) */
  adjectives: new Set<string>([
    '있다', '없다', '좋다', '싫다', '맛있다', '맛없다', '재미있다', '재미없다',
    '예쁘다', '멋있다', '귀엽다', '크다', '작다', '싸다', '비싸다', '아프다',
    '춥다', '덥다', '따뜻하다', '맵다', '바쁘다', '피곤하다', '괜찮다',
    '깨끗하다', '시원하다', '행복하다', '건강하다', '빠르다', '쉽다', '어렵다',
    '고맙다', '반갑다', '미안하다', '죄송하다', '많다', '적다', '길다', '짧다',
    '무겁다', '가볍다', '뜨겁다', '차갑다', '가깝다', '멀다', '무섭다', '즐겁다',
    '기쁘다', '슬프다', '배고프다', '고프다', '나쁘다', '좁다', '넓다', '다르다',
    '같다', '어리다', '유명하다', '한가하다', '편리하다', '중요하다', '필요하다',
    '달다', '짜다', '곱다',
    '하얗다', '빨갛다', '노랗다', '파랗다', '까맣다',
    '그렇다', '어떻다', '이렇다', '저렇다', '동그랗다',
  ]),
} as const

interface SplitLemma {
  prefix: string
  verbLemma: string
}

function splitLemma(lemma: string): SplitLemma {
  const normalized = lemma.trim().normalize('NFC')
  const lastSpace = normalized.lastIndexOf(' ')
  const prefix = lastSpace >= 0 ? normalized.slice(0, lastSpace).trim() : ''
  const verbLemma = lastSpace >= 0 ? normalized.slice(lastSpace + 1).trim() : normalized

  if (!verbLemma.endsWith('다') || verbLemma.length < 2) {
    throw new Error(`Ungültige Grundform „${lemma}“: muss auf -다 enden.`)
  }
  return { prefix, verbLemma }
}

/** Extrahiert den Verbstamm aus einer -다-Grundform (z. B. 먹다 -> 먹, 춤을 추다 -> 춤을 추). */
export function extractStem(lemma: string): string {
  const { prefix, verbLemma } = splitLemma(lemma)
  const verbStem = verbLemma.slice(0, -1)
  return prefix ? `${prefix} ${verbStem}` : verbStem
}

/** Bestimmt die Morphologie-/Unregelmäßigkeits-Gruppe eines Lemmas. */
export function classifyLemma(lemma: string): IrregularityGroup {
  const { verbLemma } = splitLemma(lemma)
  const stem = verbLemma.slice(0, -1)

  if (verbLemma === '이다') return 'copula'
  if (verbLemma === '아니다') return 'anida'
  if (IRREGULAR_LEXICON.alreadyHonorific.has(verbLemma)) return 'honorific-stem'

  if (IRREGULAR_LEXICON.pIrregularO.has(verbLemma)) return 'p-o'
  if (IRREGULAR_LEXICON.pIrregularU.has(verbLemma)) return 'p-u'
  if (IRREGULAR_LEXICON.pRegular.has(verbLemma)) return 'regular'
  if (IRREGULAR_LEXICON.dIrregular.has(verbLemma)) return 'd-l'
  if (IRREGULAR_LEXICON.dRegular.has(verbLemma)) return 'regular'
  if (IRREGULAR_LEXICON.sIrregular.has(verbLemma)) return 's-drop'
  if (IRREGULAR_LEXICON.sRegular.has(verbLemma)) return 'regular'
  if (IRREGULAR_LEXICON.hIrregular.has(verbLemma)) return 'h-drop'
  if (IRREGULAR_LEXICON.hRegular.has(verbLemma)) return 'regular'
  if (IRREGULAR_LEXICON.reoIrregular.has(verbLemma)) return 'reo'
  if (IRREGULAR_LEXICON.uIrregular.has(verbLemma)) return 'u-drop'

  if (verbLemma.endsWith('하다')) return 'hada'
  if (stem.endsWith('르') && stem.length >= 2 && !IRREGULAR_LEXICON.reuRegularEuDrop.has(verbLemma)) {
    return 'reu'
  }

  const lastChar = stem.slice(-1)
  const parts = decomposeSyllable(lastChar)
  if (parts) {
    if (parts.tailIdx === RIEUL_TAIL_INDEX) return 'l-drop'
    if (parts.tailIdx === 0 && parts.vowel === 'ㅡ') return 'eu-drop'
  }

  return 'regular'
}

const BRIGHT_VOWELS = new Set(['ㅏ', 'ㅗ', 'ㅑ'])

function isBrightVowel(vowel: string): boolean {
  return BRIGHT_VOWELS.has(vowel)
}

function replaceLastChar(text: string, replacement: string): string {
  return text.slice(0, -1) + replacement
}

function withBatchim(syllable: string, tail: string | number): string {
  const parts = decomposeSyllable(syllable)
  if (!parts) {
    throw new Error(`Kann kein 받침 an „${syllable}“ anhängen.`)
  }
  return composeSyllable(parts.leadIdx, parts.vowelIdx, tail)
}

function withoutBatchim(syllable: string): string {
  return withBatchim(syllable, 0)
}

interface AeBaseResult {
  base: string
  ruleNote: string
}

/**
 * Bildet den A/EO-Basisstamm (Konverbalform ohne -요), aus dem sowohl
 * Präsens informell (+ 요) als auch Vergangenheit (+ ㅆ + 어요/습니다) entstehen.
 */
function buildAeBase(stem: string, group: IrregularityGroup): AeBaseResult {
  const last = stem.slice(-1)
  const parts = decomposeSyllable(last)
  if (!parts) {
    throw new Error(`Stamm „${stem}“ endet nicht auf eine Hangul-Silbe.`)
  }

  if (group === 'hada') {
    const base = replaceLastChar(stem, composeSyllable(parts.leadIdx, 'ㅐ', 0))
    return { base, ruleNote: '하 + 여 -> 해 (하다-Kontraktion)' }
  }

  if (group === 'p-o') {
    const base = `${replaceLastChar(stem, withoutBatchim(last))}와`
    return { base, ruleNote: 'ㅂ-unregelmäßig (ㅂ -> 와)' }
  }

  if (group === 'p-u') {
    const base = `${replaceLastChar(stem, withoutBatchim(last))}워`
    return { base, ruleNote: 'ㅂ-unregelmäßig (ㅂ -> 우 + 어 -> 워)' }
  }

  if (group === 'd-l') {
    const changed = withBatchim(last, RIEUL_TAIL_INDEX)
    const suffix = isBrightVowel(parts.vowel) ? '아' : '어'
    const base = `${replaceLastChar(stem, changed)}${suffix}`
    return { base, ruleNote: `ㄷ-unregelmäßig (ㄷ -> ㄹ) + -${suffix}` }
  }

  if (group === 's-drop') {
    const dropped = replaceLastChar(stem, withoutBatchim(last))
    const suffix = isBrightVowel(parts.vowel) ? '아' : '어'
    const base = `${dropped}${suffix}`
    return {
      base,
      ruleNote: `ㅅ-Unregelmäßigkeit: ㅅ fällt weg (${dropped} + -${suffix}, keine Kontraktion)`,
    }
  }

  if (group === 'h-drop') {
    const contractedVowel = parts.vowel === 'ㅑ' || parts.vowel === 'ㅕ' ? 'ㅒ' : 'ㅐ'
    const contracted = composeSyllable(parts.leadIdx, contractedVowel, 0)
    const base = replaceLastChar(stem, contracted)
    return {
      base,
      ruleNote: `ㅎ-Unregelmäßigkeit: ㅎ fällt weg, Vokal-Kontraktion (${parts.vowel} + 아/어 -> ${contractedVowel})`,
    }
  }

  if (group === 'reu') {
    const prev = stem.slice(-2, -1)
    const prevParts = decomposeSyllable(prev)
    if (!prevParts) {
      throw new Error(`Ungültiger 르-Stamm „${stem}“.`)
    }
    const prevWithRieul = composeSyllable(prevParts.leadIdx, prevParts.vowelIdx, RIEUL_TAIL_INDEX)
    const raOrReo = prevParts.vowel === 'ㅏ' || prevParts.vowel === 'ㅗ' ? '라' : '러'
    const base = `${stem.slice(0, -2)}${prevWithRieul}${raOrReo}`
    return { base, ruleNote: `르-unregelmäßig (ㄹ-Einschub + ${raOrReo})` }
  }

  if (group === 'reo') {
    return { base: `${stem}러`, ruleNote: '러-unregelmäßig (+ -러)' }
  }

  if (group === 'u-drop') {
    const base = replaceLastChar(stem, composeSyllable(parts.leadIdx, 'ㅓ', 0))
    return { base, ruleNote: 'ㅜ-Ausfall (푸 + 어 -> 퍼)' }
  }

  if (group === 'eu-drop') {
    const prefix = stem.slice(0, -1)
    const prev = prefix.slice(-1)
    const prevParts = prev && isHangulSyllable(prev) ? decomposeSyllable(prev) : null
    const useBright = prevParts ? prevParts.vowel === 'ㅏ' || prevParts.vowel === 'ㅗ' : false
    const targetVowel = useBright ? 'ㅏ' : 'ㅓ'
    const contracted = composeSyllable(parts.leadIdx, targetVowel, 0)
    const base = `${prefix}${contracted}`
    return {
      base,
      ruleNote: `ㅡ-Ausfall + -${useBright ? '아' : '어'} (${useBright ? 'heller' : 'dunkler'} Stammvokal)`,
    }
  }

  // Regulär, ㄹ-Wegfall (behält ㄹ vor -아/-어!) oder Honorativ-Stamm (...시 -> ...셔)
  if (parts.tailIdx !== 0) {
    const suffix = isBrightVowel(parts.vowel) ? '아' : '어'
    return { base: `${stem}${suffix}`, ruleNote: `Stamm mit 받침 + -${suffix}` }
  }

  // Stamm ohne 받침: Vokalkontraktionen
  switch (parts.vowel) {
    case 'ㅏ':
    case 'ㅑ':
    case 'ㅓ':
    case 'ㅕ':
    case 'ㅐ':
    case 'ㅔ':
      return { base: stem, ruleNote: `Vokalkontraktion (${parts.vowel} + 아/어 -> ${parts.vowel})` }
    case 'ㅗ': {
      const contracted = composeSyllable(parts.leadIdx, 'ㅘ', 0)
      return { base: replaceLastChar(stem, contracted), ruleNote: 'Vokalkontraktion (ㅗ + 아 -> ㅘ)' }
    }
    case 'ㅜ': {
      const contracted = composeSyllable(parts.leadIdx, 'ㅝ', 0)
      return { base: replaceLastChar(stem, contracted), ruleNote: 'Vokalkontraktion (ㅜ + 어 -> ㅝ)' }
    }
    case 'ㅣ': {
      const contracted = composeSyllable(parts.leadIdx, 'ㅕ', 0)
      return { base: replaceLastChar(stem, contracted), ruleNote: 'Vokalkontraktion (ㅣ + 어 -> ㅕ)' }
    }
    case 'ㅚ': {
      const contracted = composeSyllable(parts.leadIdx, 'ㅙ', 0)
      return { base: replaceLastChar(stem, contracted), ruleNote: 'Vokalkontraktion (ㅚ + 어 -> ㅙ)' }
    }
    default:
      // ㅟ, ㅢ usw. werden nicht kontrahiert: 쉬다 -> 쉬어요
      return { base: `${stem}어`, ruleNote: `kein Ausfall/keine Kontraktion (${parts.vowel} + -어)` }
  }
}

function appendPastSs(aeBase: string): string {
  const last = aeBase.slice(-1)
  return replaceLastChar(aeBase, withBatchim(last, SSANGSIOT_TAIL_INDEX))
}

function buildHonorificStem(stem: string, group: IrregularityGroup): { hStem: string; ruleNote: string } {
  if (group === 'honorific-stem') {
    return { hStem: stem, ruleNote: 'Honorativ-Stamm' }
  }

  const last = stem.slice(-1)
  const parts = decomposeSyllable(last)
  if (!parts) {
    throw new Error(`Stamm „${stem}“ endet nicht auf eine Hangul-Silbe.`)
  }

  if (group === 'p-u' || group === 'p-o') {
    const hStem = `${replaceLastChar(stem, withoutBatchim(last))}우시`
    return { hStem, ruleNote: 'ㅂ-unregelmäßig vor Honorativ (ㅂ -> 우) + -시' }
  }

  if (group === 'd-l') {
    const changed = withBatchim(last, RIEUL_TAIL_INDEX)
    const hStem = `${replaceLastChar(stem, changed)}으시`
    return { hStem, ruleNote: 'ㄷ-unregelmäßig vor Honorativ (ㄷ -> ㄹ) + -으시' }
  }

  if (group === 's-drop') {
    const hStem = `${replaceLastChar(stem, withoutBatchim(last))}으시`
    return { hStem, ruleNote: 'ㅅ-Unregelmäßigkeit vor Honorativ (ㅅ fällt weg) + -으시' }
  }

  if (group === 'h-drop') {
    const hStem = `${replaceLastChar(stem, withoutBatchim(last))}시`
    return { hStem, ruleNote: 'ㅎ-Unregelmäßigkeit vor Honorativ (ㅎ fällt weg) + -시' }
  }

  if (group === 'l-drop') {
    const dropped = withoutBatchim(last)
    const hStem = `${replaceLastChar(stem, dropped)}시`
    return { hStem, ruleNote: 'ㄹ-Wegfall vor -시 (Honorativ)' }
  }

  if (parts.tailIdx !== 0) {
    return { hStem: `${stem}으시`, ruleNote: 'Stamm mit 받침 + -으시 (Honorativ)' }
  }

  return { hStem: `${stem}시`, ruleNote: 'Stamm ohne 받침 + -시 (Honorativ)' }
}

function styleLabel(style: SpeechStyle, question: boolean, honorific: boolean): string {
  const parts: string[] = []
  if (honorific) parts.push('Honorativ')
  parts.push(style === 'formal' ? 'formell' : 'informell höflich')
  if (question) parts.push('Frage')
  return parts.join(', ')
}

function tenseLabel(tense: Tense): string {
  return tense === 'past' ? 'Vergangenheit' : 'Präsens'
}

function conjugateCopula(opts: {
  tense: Tense
  style: SpeechStyle
  honorific: boolean
  negation?: NegationType
  question: boolean
  hasBatchim?: boolean
}): ConjugationResult {
  const { tense, style, honorific, negation, question, hasBatchim } = opts

  if (negation === 'an' || negation === 'ji-anta') {
    const res = conjugate('아니다', { tense, style, honorific, question })
    return {
      ...res,
      lemma: '이다',
      stem: '이',
      group: 'copula',
      explanation: `이다 (Verneinung -> 아니다): ${res.explanation}`,
      options: { tense, style, honorific, question, negation, hasBatchim },
    }
  }

  const pick = (withB: string, withoutB: string): string => {
    if (hasBatchim === true) return withB
    if (hasBatchim === false) return withoutB
    return `${withB}/${withoutB}`
  }

  let form: string
  let suffixNote: string

  if (honorific) {
    if (tense === 'present') {
      if (style === 'informal') {
        form = pick('이세요', '세요')
        suffixNote = 'Honorativ Präsens informell (이세요/세요)'
      } else {
        const end = question ? '십니까' : '십니다'
        form = pick(`이${end}`, end)
        suffixNote = `Honorativ Präsens formell (이${end}/${end})`
      }
    } else {
      if (style === 'informal') {
        form = pick('이셨어요', '셨어요')
        suffixNote = 'Honorativ Vergangenheit informell (이셨어요/셨어요)'
      } else {
        const end = question ? '셨습니까' : '셨습니다'
        form = pick(`이${end}`, end)
        suffixNote = `Honorativ Vergangenheit formell (이${end}/${end})`
      }
    }
  } else if (tense === 'present') {
    if (style === 'informal') {
      form = pick('이에요', '예요')
      suffixNote = 'Kopula Präsens informell (mit 받침 이에요, ohne 받침 예요)'
    } else {
      form = question ? '입니까' : '입니다'
      suffixNote = `Kopula Präsens formell (${form})`
    }
  } else {
    if (style === 'informal') {
      form = pick('이었어요', '였어요')
      suffixNote = 'Kopula Vergangenheit informell (mit 받침 이었어요, ohne 받침 였어요)'
    } else {
      const withB = question ? '이었습니까' : '이었습니다'
      const withoutB = question ? '였습니까' : '였습니다'
      form = pick(withB, withoutB)
      suffixNote = `Kopula Vergangenheit formell (${withB}/${withoutB})`
    }
  }

  const motWarning =
    negation === 'mot' || negation === 'ji-mot'
      ? ' [Hinweis: Kopula 이다 verwendet kein 못, stattdessen 아니다]'
      : ''

  return {
    form,
    lemma: '이다',
    stem: '이',
    group: 'copula',
    explanation: `이다 -> ${form} (${suffixNote})${motWarning}`,
    options: { tense, style, honorific, question, negation, hasBatchim },
  }
}

function conjugateAnida(opts: {
  tense: Tense
  style: SpeechStyle
  honorific: boolean
  question: boolean
}): ConjugationResult {
  const { tense, style, honorific, question } = opts
  let form: string

  if (honorific) {
    if (tense === 'present') {
      form = style === 'informal' ? '아니세요' : question ? '아니십니까' : '아니십니다'
    } else {
      form = style === 'informal' ? '아니셨어요' : question ? '아니셨습니까' : '아니셨습니다'
    }
  } else if (tense === 'present') {
    form = style === 'informal' ? '아니에요' : question ? '아닙니까' : '아닙니다'
  } else {
    form = style === 'informal' ? '아니었어요' : question ? '아니었습니까' : '아니었습니다'
  }

  return {
    form,
    lemma: '아니다',
    stem: '아니',
    group: 'anida',
    explanation: `아니다 -> 아니 + ${form.slice(2)} (${tenseLabel(tense)}, ${styleLabel(style, question, honorific)})`,
    options: { tense, style, honorific, question },
  }
}

function conjugatePositiveCore(
  verbLemma: string,
  opts: { tense: Tense; style: SpeechStyle; honorific: boolean; question: boolean },
): { form: string; stem: string; group: IrregularityGroup; explanation: string; usedSuppletive?: string } {
  const { tense, style, honorific, question } = opts

  if (honorific && verbLemma in IRREGULAR_LEXICON.honorificSuppletives) {
    const suppletive = IRREGULAR_LEXICON.honorificSuppletives[verbLemma]
    const inner = conjugatePositiveCore(suppletive, { tense, style, honorific: true, question })
    return {
      ...inner,
      usedSuppletive: suppletive,
      explanation: `${verbLemma} -> Honorativ-Sonderverb ${suppletive} -> ${inner.form} (${tenseLabel(tense)}, ${styleLabel(style, question, true)})`,
    }
  }

  const group = classifyLemma(verbLemma)
  const stem = verbLemma.slice(0, -1)

  if (honorific || group === 'honorific-stem') {
    const { hStem, ruleNote } = buildHonorificStem(stem, group)
    const prefixSi = hStem.slice(0, -1) // alles vor '시'
    let form: string
    let suffix: string

    if (tense === 'present') {
      if (style === 'informal') {
        form = `${prefixSi}세요`
        suffix = '-세요'
      } else {
        suffix = question ? '-십니까' : '-십니다'
        form = `${prefixSi}${question ? '십니까' : '십니다'}`
      }
    } else {
      if (style === 'informal') {
        form = `${prefixSi}셨어요`
        suffix = '-셨어요'
      } else {
        suffix = question ? '-셨습니까' : '-셨습니다'
        form = `${prefixSi}${question ? '셨습니까' : '셨습니다'}`
      }
    }

    return {
      form,
      stem,
      group,
      explanation: `${verbLemma} -> ${hStem} + ${suffix} (${ruleNote}; ${tenseLabel(tense)}, ${styleLabel(style, question, true)})`,
    }
  }

  if (tense === 'present' && style === 'formal') {
    const last = stem.slice(-1)
    const parts = decomposeSyllable(last)
    if (!parts) {
      throw new Error(`Stamm „${stem}“ endet nicht auf eine Hangul-Silbe.`)
    }
    const end = question ? '니까' : '니다'
    if (group === 'l-drop') {
      const merged = composeSyllable(parts.leadIdx, parts.vowelIdx, BIEUP_TAIL_INDEX)
      const form = `${replaceLastChar(stem, merged)}${end}`
      return {
        form,
        stem,
        group,
        explanation: `${verbLemma} -> ㄹ-Wegfall + -ㅂ${end} -> ${form} (Präsens, ${styleLabel(style, question, false)})`,
      }
    }
    if (parts.tailIdx === 0) {
      const merged = composeSyllable(parts.leadIdx, parts.vowelIdx, BIEUP_TAIL_INDEX)
      const form = `${replaceLastChar(stem, merged)}${end}`
      return {
        form,
        stem,
        group,
        explanation: `${verbLemma} -> ${stem} (ohne 받침) + -ㅂ${end} -> ${form} (Präsens, ${styleLabel(style, question, false)})`,
      }
    }
    const form = `${stem}습${end}`
    return {
      form,
      stem,
      group,
      explanation: `${verbLemma} -> ${stem} (mit 받침) + -습${end} -> ${form} (Präsens, ${styleLabel(style, question, false)})`,
    }
  }

  const { base, ruleNote } = buildAeBase(stem, group)

  if (tense === 'present') {
    const form = `${base}요`
    return {
      form,
      stem,
      group,
      explanation: `${verbLemma} -> ${base} + -요 (${ruleNote}; Präsens, ${styleLabel(style, question, false)})`,
    }
  }

  // Vergangenheit (informell & formell)
  const pastStem = appendPastSs(base)
  if (style === 'informal') {
    const form = `${pastStem}어요`
    return {
      form,
      stem,
      group,
      explanation: `${verbLemma} -> ${pastStem} + -어요 (${ruleNote}; Vergangenheit, ${styleLabel(style, question, false)})`,
    }
  }

  const end = question ? '습니까' : '습니다'
  const form = `${pastStem}${end}`
  return {
    form,
    stem,
    group,
    explanation: `${verbLemma} -> ${pastStem} + -${end} (${ruleNote}; Vergangenheit, ${styleLabel(style, question, false)})`,
  }
}

/**
 * Konjugiert ein koreanisches Verb oder Adjektiv anhand seiner -다-Grundform.
 */
export function conjugate(lemma: string, options: ConjugateOptions): ConjugationResult {
  const normalizedLemma = lemma.trim().normalize('NFC')
  const { prefix, verbLemma } = splitLemma(normalizedLemma)
  const tense = options.tense
  const style = options.style
  const honorific = options.honorific
  const negation = options.negation
  const question = options.question ?? false
  const hasBatchim = options.hasBatchim

  const normalizedOpts = {
    tense,
    style,
    honorific,
    question,
    ...(negation !== undefined ? { negation } : {}),
    ...(hasBatchim !== undefined ? { hasBatchim } : {}),
  }

  if (verbLemma === '이다' && !prefix) {
    return conjugateCopula({ tense, style, honorific, negation, question, hasBatchim })
  }
  if (verbLemma === '아니다' && !prefix) {
    return conjugateAnida({ tense, style, honorific, question })
  }

  const stem = extractStem(normalizedLemma)
  const group = classifyLemma(normalizedLemma)

  // Sonderfall: 있다 <-> 없다 bei einfacher Verneinung (nicht honorific; nicht bei 맛있다/재미있다)
  if (!prefix && !honorific && negation === 'an' && (verbLemma === '있다' || verbLemma === '없다')) {
    const opposite = verbLemma === '있다' ? '없다' : '있다'
    const res = conjugatePositiveCore(opposite, { tense, style, honorific: false, question })
    return {
      form: res.form,
      lemma: normalizedLemma,
      stem,
      group,
      explanation: `Sonderfall ${verbLemma} -> ${opposite} (Verneinung mit 안): ${res.explanation}`,
      options: normalizedOpts,
    }
  }

  // Keine Verneinung
  if (!negation) {
    const core = conjugatePositiveCore(verbLemma, { tense, style, honorific, question })
    const form = prefix ? `${prefix} ${core.form}` : core.form
    return {
      form,
      lemma: normalizedLemma,
      stem,
      group,
      explanation: prefix ? `${normalizedLemma} -> ${prefix} ${core.form} (${core.explanation})` : core.explanation,
      options: normalizedOpts,
    }
  }

  const adjHint =
    (negation === 'mot' || negation === 'ji-mot') && IRREGULAR_LEXICON.adjectives.has(verbLemma)
      ? ' [Hinweis: Bei Adjektiven steht im Standard meist 안/-지 않다 statt 못]'
      : ''

  // Kurze Verneinung: 안 / 못
  if (negation === 'an' || negation === 'mot') {
    const negWord = negation === 'an' ? '안' : '못'

    if (!prefix && honorific && verbLemma in IRREGULAR_LEXICON.honorificSuppletives) {
      const suppletive = IRREGULAR_LEXICON.honorificSuppletives[verbLemma]
      if (IRREGULAR_LEXICON.separableHadaVerbs.has(suppletive)) {
        const nounPart = suppletive.slice(0, -3) // z. B. 말씀 from 말씀하시다
        const hasida = conjugatePositiveCore('하시다', { tense, style, honorific: true, question })
        const form = `${nounPart} ${negWord} ${hasida.form}`
        return {
          form,
          lemma: normalizedLemma,
          stem,
          group,
          explanation: `${normalizedLemma} -> ${suppletive} (trennbares 하다-Verb) -> ${form} (Verneinung mit ${negWord})${adjHint}`,
          options: normalizedOpts,
        }
      }
    }

    if (!prefix && IRREGULAR_LEXICON.separableHadaVerbs.has(verbLemma) && !verbLemma.endsWith('하시다')) {
      const nounPart = verbLemma.slice(0, -2)
      const hadaCore = conjugatePositiveCore('하다', { tense, style, honorific, question })
      const form = `${nounPart} ${negWord} ${hadaCore.form}`
      return {
        form,
        lemma: normalizedLemma,
        stem,
        group,
        explanation: `${normalizedLemma} -> ${nounPart} + ${negWord} + ${hadaCore.form} (trennbares 하다-Verb)${adjHint}`,
        options: normalizedOpts,
      }
    }

    const core = conjugatePositiveCore(verbLemma, { tense, style, honorific, question })
    const form = prefix ? `${prefix} ${negWord} ${core.form}` : `${negWord} ${core.form}`
    return {
      form,
      lemma: normalizedLemma,
      stem,
      group,
      explanation: `${normalizedLemma} -> ${form} (Verneinung mit ${negWord}: ${core.explanation})${adjHint}`,
      options: normalizedOpts,
    }
  }

  // Lange Verneinung: -지 않다 / -지 못하다
  const aux = negation === 'ji-anta' ? '않다' : '못하다'

  if (honorific && (verbLemma in IRREGULAR_LEXICON.honorificSuppletives || IRREGULAR_LEXICON.alreadyHonorific.has(verbLemma))) {
    const suppletive = IRREGULAR_LEXICON.honorificSuppletives[verbLemma] ?? verbLemma
    const supStem = suppletive.slice(0, -1)
    const auxRes = conjugatePositiveCore(aux, { tense, style, honorific: false, question })
    const verbForm = `${supStem}지 ${auxRes.form}`
    const form = prefix ? `${prefix} ${verbForm}` : verbForm
    return {
      form,
      lemma: normalizedLemma,
      stem,
      group,
      explanation: `${normalizedLemma} -> ${supStem} + -지 + ${auxRes.form} (Honorativ-Verneinung mit -지 ${aux})${adjHint}`,
      options: normalizedOpts,
    }
  }

  const verbStem = verbLemma.slice(0, -1)
  const auxRes = conjugatePositiveCore(aux, { tense, style, honorific, question })
  const verbForm = `${verbStem}지 ${auxRes.form}`
  const form = prefix ? `${prefix} ${verbForm}` : verbForm

  return {
    form,
    lemma: normalizedLemma,
    stem,
    group,
    explanation: `${normalizedLemma} -> ${verbStem} + -지 + ${auxRes.form} (Verneinung mit -지 ${aux}; ${tenseLabel(tense)}, ${styleLabel(style, question, honorific)})${adjHint}`,
    options: normalizedOpts,
  }
}

// Re-export für Konsumenten, die direkt mit der Silben-Prüfung arbeiten
export { D_TAIL_INDEX }
