/**
 * Deterministische Partikel-Anbindung, 받침-Erkennung (inkl. ㄹ-Sonderfall)
 * und Hangul-Silben-Hilfsfunktionen für Koreanisch (A1).
 */

export const HANGUL_LEADS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

export const HANGUL_VOWELS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const

export const HANGUL_TAILS = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

const RIEUL_TAIL_INDEX = 8

export interface SyllableParts {
  lead: string
  vowel: string
  tail: string
  leadIdx: number
  vowelIdx: number
  tailIdx: number
}

/** Prüft, ob das erste Zeichen eine zusammengesetzte Hangul-Silbe (가–힣) ist. */
export function isHangulSyllable(ch: string): boolean {
  if (!ch) return false
  const code = ch.charCodeAt(0)
  return code >= 0xac00 && code <= 0xd7a3
}

/** Zerlegt eine Hangul-Silbe in Anlaut, Vokal und Auslaut (받침). */
export function decomposeSyllable(ch: string): SyllableParts | null {
  if (!isHangulSyllable(ch)) return null
  const offset = ch.charCodeAt(0) - 0xac00
  const leadIdx = Math.floor(offset / 588)
  const vowelIdx = Math.floor((offset % 588) / 28)
  const tailIdx = offset % 28
  return {
    lead: HANGUL_LEADS[leadIdx],
    vowel: HANGUL_VOWELS[vowelIdx],
    tail: HANGUL_TAILS[tailIdx],
    leadIdx,
    vowelIdx,
    tailIdx,
  }
}

/** Setzt eine Hangul-Silbe aus Anlaut, Vokal und optionalem Auslaut (Jamo oder Index) zusammen. */
export function composeSyllable(
  lead: string | number,
  vowel: string | number,
  tail: string | number = '',
): string {
  const leadIdx = typeof lead === 'number' ? lead : HANGUL_LEADS.indexOf(lead as (typeof HANGUL_LEADS)[number])
  const vowelIdx = typeof vowel === 'number' ? vowel : HANGUL_VOWELS.indexOf(vowel as (typeof HANGUL_VOWELS)[number])
  const tailIdx = typeof tail === 'number' ? tail : HANGUL_TAILS.indexOf(tail as (typeof HANGUL_TAILS)[number])

  if (leadIdx < 0 || leadIdx >= HANGUL_LEADS.length) {
    throw new Error(`Ungültiger Hangul-Anlaut: ${String(lead)}`)
  }
  if (vowelIdx < 0 || vowelIdx >= HANGUL_VOWELS.length) {
    throw new Error(`Ungültiger Hangul-Vokal: ${String(vowel)}`)
  }
  if (tailIdx < 0 || tailIdx >= HANGUL_TAILS.length) {
    throw new Error(`Ungültiger Hangul-Auslaut (받침): ${String(tail)}`)
  }

  return String.fromCharCode(0xac00 + leadIdx * 588 + vowelIdx * 28 + tailIdx)
}

/** Gibt das letzte phonetisch relevante Zeichen eines Wortes zurück (ohne Satzzeichen/Leerzeichen). */
export function lastSignificantChar(word: string): string {
  const cleaned = word.normalize('NFC').replace(/[\s)\]」』"'’”.,!?…·]+$/u, '')
  return cleaned.slice(-1)
}

/** Gibt das 받침-Jamo der letzten signifikanten Silbe zurück oder einen leeren String. */
export function getBatchim(wordOrSyllable: string): string {
  const ch = lastSignificantChar(wordOrSyllable)
  const parts = decomposeSyllable(ch)
  return parts ? parts.tail : ''
}

/**
 * Prüft, ob ein Wort oder eine Silbe auf einen Konsonanten (받침) endet.
 * Unterstützt Hangul-Silben, Ziffern (0/1/3/6/7/8 → true) und lateinische Lehnwörter.
 */
export function hasBatchim(wordOrSyllable: string): boolean {
  const ch = lastSignificantChar(wordOrSyllable)
  if (!ch) return false
  if (isHangulSyllable(ch)) {
    const parts = decomposeSyllable(ch)
    return parts !== null && parts.tailIdx !== 0
  }
  if (/[0-9]/.test(ch)) {
    return '013678'.includes(ch)
  }
  return /[mnlpbktg]/i.test(ch)
}

/**
 * Prüft auf einfachen ㄹ-Auslaut (für Sonderfall (으)로: 물 → 물로, 서울 → 서울로).
 * Doppel-받침 wie ㄺ (닭), ㄻ (삶), ㄼ (여덟) geben false zurück und nehmen -으로.
 */
export function hasRieulBatchim(wordOrSyllable: string): boolean {
  const ch = lastSignificantChar(wordOrSyllable)
  if (!ch) return false
  if (isHangulSyllable(ch)) {
    const parts = decomposeSyllable(ch)
    return parts !== null && parts.tailIdx === RIEUL_TAIL_INDEX
  }
  if (/[0-9]/.test(ch)) {
    return '178'.includes(ch)
  }
  return ch === 'l' || ch === 'L'
}

export type AlternatingParticle =
  | '이/가'
  | '을/를'
  | '은/는'
  | '과/와'
  | '이에요/예요'
  | '이었어요/였어요'
  | '(으)로'
  | '으로/로'
  | '이랑/랑'
  | '아/야'

export type InvariantParticle =
  | '의'
  | '에'
  | '에서'
  | '에게'
  | '한테'
  | '께'
  | '도'
  | '만'
  | '하고'
  | '보다'
  | '부터'
  | '까지'
  | '∅'

export type Particle = AlternatingParticle | InvariantParticle

export interface AttachOptions {
  /** Kontraktionen wie 나+가→내가 oder 저+의→제 automatisch anwenden (Standard: true). */
  contract?: boolean
}

export interface AttachResult {
  form: string
  noun: string
  particle: Particle
  selectedParticle: string
  contracted: boolean
  hasBatchim: boolean
  hasRieulBatchim: boolean
  explanation: string
}

/** Bekannte Pronomen-/Fragewort-Kontraktionen mit 이/가 und 의. */
export const PARTICLE_CONTRACTIONS: Readonly<Record<string, Readonly<Partial<Record<Particle, string>>>>> = {
  나: { '이/가': '내가', 의: '내' },
  저: { '이/가': '제가', 의: '제' },
  너: { '이/가': '네가', 의: '네' },
  누구: { '이/가': '누가' },
}

const ALTERNATING_PAIRS: Readonly<Record<Exclude<AlternatingParticle, '(으)로' | '으로/로'>, readonly [string, string]>> = {
  '이/가': ['이', '가'],
  '을/를': ['을', '를'],
  '은/는': ['은', '는'],
  '과/와': ['과', '와'],
  '이에요/예요': ['이에요', '예요'],
  '이었어요/였어요': ['이었어요', '였어요'],
  '이랑/랑': ['이랑', '랑'],
  '아/야': ['아', '야'],
}

/** Wählt die passende Partikelform für das gegebene Nomen (ohne das Nomen selbst). */
export function selectParticle(noun: string, particle: Particle): string {
  const normalized = noun.trim().normalize('NFC')
  if (particle === '∅') return ''
  if (particle === '(으)로' || particle === '으로/로') {
    return hasBatchim(normalized) && !hasRieulBatchim(normalized) ? '으로' : '로'
  }
  if (particle in ALTERNATING_PAIRS) {
    const [withBatchim, withoutBatchim] = ALTERNATING_PAIRS[particle as keyof typeof ALTERNATING_PAIRS]
    return hasBatchim(normalized) ? withBatchim : withoutBatchim
  }
  return particle
}

/** Verbindet Nomen und Partikel samt deutscher Erklärung für 3-Schritte-Feedback. */
export function attachDetailed(noun: string, particle: Particle, options: AttachOptions = {}): AttachResult {
  const normalized = noun.trim().normalize('NFC')
  const batchim = hasBatchim(normalized)
  const rieul = hasRieulBatchim(normalized)
  const selectedParticle = selectParticle(normalized, particle)
  const useContract = options.contract !== false

  const contractedForm = useContract ? PARTICLE_CONTRACTIONS[normalized]?.[particle] : undefined
  if (contractedForm) {
    return {
      form: contractedForm,
      noun: normalized,
      particle,
      selectedParticle,
      contracted: true,
      hasBatchim: batchim,
      hasRieulBatchim: rieul,
      explanation: `Kontraktion: ${normalized} + ${selectedParticle} -> ${contractedForm}`,
    }
  }

  if (particle === '∅') {
    return {
      form: normalized,
      noun: normalized,
      particle,
      selectedParticle: '',
      contracted: false,
      hasBatchim: batchim,
      hasRieulBatchim: rieul,
      explanation: `${normalized} -> ${normalized} (Null-Partikel ∅, ohne Partikel)`,
    }
  }

  const form = `${normalized}${selectedParticle}`
  const last = lastSignificantChar(normalized)
  const tail = getBatchim(normalized)

  let reason: string
  if (particle === '(으)로' || particle === '으로/로') {
    if (rieul) {
      reason = `„${last}“ endet auf ㄹ-받침 -> Sonderfall -로`
    } else if (batchim) {
      reason = `„${last}“ hat 받침 (${tail || 'Konsonant'}) -> -으로`
    } else {
      reason = `„${last}“ endet auf Vokal (kein 받침) -> -로`
    }
  } else if (particle in ALTERNATING_PAIRS) {
    reason = batchim
      ? `„${last}“ hat 받침 (${tail || 'Konsonant'}) -> ${selectedParticle}`
      : `„${last}“ endet auf Vokal (kein 받침) -> ${selectedParticle}`
  } else {
    reason = `unveränderliche Partikel -${selectedParticle}`
  }

  return {
    form,
    noun: normalized,
    particle,
    selectedParticle,
    contracted: false,
    hasBatchim: batchim,
    hasRieulBatchim: rieul,
    explanation: `${normalized} + -${selectedParticle} -> ${form} (${reason})`,
  }
}

/** Verbindet ein Nomen mit der passenden Partikelform (inkl. Kontraktionen). */
export function attach(noun: string, particle: Particle, options?: AttachOptions): string {
  return attachDetailed(noun, particle, options).form
}
