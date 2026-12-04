export const INITIALS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

export const MEDIALS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const

export const FINALS = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

const INITIAL_INDEX = new Map<string, number>(INITIALS.map((j, i) => [j, i]))
const MEDIAL_INDEX = new Map<string, number>(MEDIALS.map((j, i) => [j, i]))
const FINAL_INDEX = new Map<string, number>(FINALS.map((j, i) => [j, i]))

/** Zusammengesetzte Jamo -> Grundbausteine, die einzeln geschrieben werden */
const DECOMP: Record<string, string[]> = {
  'ㄲ': ['ㄱ', 'ㄱ'], 'ㄸ': ['ㄷ', 'ㄷ'], 'ㅃ': ['ㅂ', 'ㅂ'], 'ㅆ': ['ㅅ', 'ㅅ'], 'ㅉ': ['ㅈ', 'ㅈ'],
  'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'],
  'ㅐ': ['ㅏ', 'ㅣ'], 'ㅒ': ['ㅑ', 'ㅣ'], 'ㅔ': ['ㅓ', 'ㅣ'], 'ㅖ': ['ㅕ', 'ㅣ'],
  'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅏ', 'ㅣ'], 'ㅚ': ['ㅗ', 'ㅣ'],
  'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅓ', 'ㅣ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ'],
}

/** Zerlegt zusammengesetzte Jamo in Grundbausteine (ㅘ -> ㅗ, ㅏ), einfache bleiben unverändert */
export function expandJamo(j: string): string[] {
  return DECOMP[j] ? [...DECOMP[j]] : [j]
}

/** Prüft, ob das Zeichen ein zusammengesetzter Hangul-Silbenblock (가..힣) ist */
export function isSyllable(ch: string): boolean {
  if (!ch) return false
  const c = ch.charCodeAt(0)
  return c >= 0xac00 && c <= 0xd7a3
}

/** Prüft, ob das Zeichen ein Hangul-Kompatibilitäts-Jamo (ㄱ..ㅣ) ist */
export function isJamo(ch: string): boolean {
  if (!ch) return false
  const c = ch.charCodeAt(0)
  return c >= 0x3131 && c <= 0x3163
}

/** Prüft, ob eine Hangul-Silbe einen Auslautkonsonanten (받침) besitzt */
export function hasBatchim(ch: string): boolean {
  if (!isSyllable(ch)) return false
  return (ch.charCodeAt(0) - 0xac00) % 28 !== 0
}

/** Silbe -> [Anlaut, Vokal, Endlaut?] als Kompatibilitäts-Jamo */
export function splitSyllable(ch: string): string[] {
  if (!ch) return []
  if (!isSyllable(ch)) return [ch]
  const s = ch.charCodeAt(0) - 0xac00
  const out: string[] = [INITIALS[Math.floor(s / 588)], MEDIALS[Math.floor((s % 588) / 28)]]
  const t = FINALS[s % 28]
  if (t) out.push(t)
  return out
}

export interface DecomposedSyllable {
  initial: string
  medial: string
  final: string
}

/** Strukturierte Zerlegung einer Silbe in Anlaut, Vokal und Endlaut (oder null, falls keine Silbe) */
export function decomposeSyllable(ch: string): DecomposedSyllable | null {
  if (!isSyllable(ch)) return null
  const s = ch.charCodeAt(0) - 0xac00
  return {
    initial: INITIALS[Math.floor(s / 588)],
    medial: MEDIALS[Math.floor((s % 588) / 28)],
    final: FINALS[s % 28],
  }
}

/** Setzt Anlaut, Vokal und optionalen Endlaut zu einer Hangul-Silbe zusammen (oder null bei ungültigen Jamo) */
export function composeSyllable(initial: string, medial: string, final = ''): string | null {
  const l = INITIAL_INDEX.get(initial)
  const v = MEDIAL_INDEX.get(medial)
  const t = FINAL_INDEX.get(final)
  if (l === undefined || v === undefined || t === undefined) return null
  return String.fromCharCode(0xac00 + l * 588 + v * 28 + t)
}

/** Alle Grund-Jamo eines Textes in Schreibreihenfolge, ohne Duplikate */
export function basicJamo(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const ch of text) {
    for (const j of splitSyllable(ch)) {
      for (const b of DECOMP[j] ?? [j]) {
        if (!seen.has(b)) {
          seen.add(b)
          out.push(b)
        }
      }
    }
  }
  return out
}

/** Alle Grund-Jamo in Schreibreihenfolge, Silbe für Silbe, ohne Duplikat-Entfernung */
export function jamoSequence(text: string): string[] {
  const out: string[] = []
  for (const ch of text) {
    for (const j of splitSyllable(ch)) out.push(...(DECOMP[j] ?? [j]))
  }
  return out
}

/** Normalisiert Text für Vergleiche (NFC, ohne Leerzeichen/Satzzeichen) */
export function normalizeKorean(s: string): string {
  return s.normalize('NFC').replace(/[\s.,!?~\-_'"`´‘’“”()[\]{}·…]/g, '')
}

export function stripPronunciation(s: string): string {
  return s.replace(/[[\]]/g, '')
}
