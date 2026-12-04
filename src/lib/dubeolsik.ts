import type { KeyboardLayout } from '../types'

// =====================================================================
// Standard-2-Set (Dubeolsik) Tastenbelegung & Layout-Beschriftung
// =====================================================================

export interface KeyJamoMapping {
  readonly normal: string
  readonly shift?: string
}

/**
 * Physische KeyboardEvent.code -> Jamo-Zuordnung (Standard-2-Set / KS X 5002).
 * Da `event.code` positionsbasiert ist, gilt diese Tabelle identisch für QWERTZ (DE) und QWERTY (EN).
 */
export const KEY_TO_JAMO: Readonly<Record<string, KeyJamoMapping>> = {
  // Reihe 1 (oben)
  KeyQ: { normal: 'ㅂ', shift: 'ㅃ' },
  KeyW: { normal: 'ㅈ', shift: 'ㅉ' },
  KeyE: { normal: 'ㄷ', shift: 'ㄸ' },
  KeyR: { normal: 'ㄱ', shift: 'ㄲ' },
  KeyT: { normal: 'ㅅ', shift: 'ㅆ' },
  KeyY: { normal: 'ㅛ' },
  KeyU: { normal: 'ㅕ' },
  KeyI: { normal: 'ㅑ' },
  KeyO: { normal: 'ㅐ', shift: 'ㅒ' },
  KeyP: { normal: 'ㅔ', shift: 'ㅖ' },

  // Reihe 2 (Mitte)
  KeyA: { normal: 'ㅁ' },
  KeyS: { normal: 'ㄴ' },
  KeyD: { normal: 'ㅇ' },
  KeyF: { normal: 'ㄹ' },
  KeyG: { normal: 'ㅎ' },
  KeyH: { normal: 'ㅗ' },
  KeyJ: { normal: 'ㅓ' },
  KeyK: { normal: 'ㅏ' },
  KeyL: { normal: 'ㅣ' },

  // Reihe 3 (unten)
  KeyZ: { normal: 'ㅋ' },
  KeyX: { normal: 'ㅌ' },
  KeyC: { normal: 'ㅊ' },
  KeyV: { normal: 'ㅍ' },
  KeyB: { normal: 'ㅠ' },
  KeyN: { normal: 'ㅜ' },
  KeyM: { normal: 'ㅡ' },
}

/** Die drei Buchstabenreihen als physische KeyboardEvent.code-Liste */
export const KEYBOARD_ROWS: readonly (readonly string[])[] = [
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'],
] as const

/** Tastenbeschriftung je physischem Layout ('de' = QWERTZ mit vertauschtem Y/Z, 'en' = QWERTY) */
export const KEY_LABELS: Readonly<Record<KeyboardLayout, Readonly<Record<string, string>>>> = {
  de: {
    KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R', KeyT: 'T', KeyY: 'Z', KeyU: 'U', KeyI: 'I', KeyO: 'O', KeyP: 'P',
    KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyF: 'F', KeyG: 'G', KeyH: 'H', KeyJ: 'J', KeyK: 'K', KeyL: 'L',
    KeyZ: 'Y', KeyX: 'X', KeyC: 'C', KeyV: 'V', KeyB: 'B', KeyN: 'N', KeyM: 'M',
  },
  en: {
    KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R', KeyT: 'T', KeyY: 'Y', KeyU: 'U', KeyI: 'I', KeyO: 'O', KeyP: 'P',
    KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyF: 'F', KeyG: 'G', KeyH: 'H', KeyJ: 'J', KeyK: 'K', KeyL: 'L',
    KeyZ: 'Z', KeyX: 'X', KeyC: 'C', KeyV: 'V', KeyB: 'B', KeyN: 'N', KeyM: 'M',
  },
}

/** Liefert das Jamo für einen physischen Tastencode (inkl. Shift-Varianten) oder null */
export function codeToJamo(code: string, shift = false): string | null {
  const mapping = KEY_TO_JAMO[code]
  if (!mapping) return null
  return shift && mapping.shift ? mapping.shift : mapping.normal
}

/** Liefert die lesbare Tastenbeschriftung (z. B. 'Z' für KeyY bei Layout 'de') */
export function getKeyLabel(code: string, layout: KeyboardLayout): string {
  return KEY_LABELS[layout][code] ?? code.replace(/^Key/, '')
}

// =====================================================================
// Hangul-Unicode-Tabellen (Choseong / Jungseong / Jongseong)
// =====================================================================

const HANGUL_BASE = 0xac00

const INITIALS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

const MEDIALS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const

/** ㄸ, ㅃ, ㅉ dürfen nicht als Batchim (Jongseong) stehen und fehlen hier bewusst */
const FINALS = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const

const INITIAL_INDEX = new Map<string, number>(INITIALS.map((j, i) => [j, i]))
const MEDIAL_INDEX = new Map<string, number>(MEDIALS.map((j, i) => [j, i]))
const FINAL_INDEX = new Map<string, number>(FINALS.map((j, i) => [j, i]))

/** Zusammengesetzte Vokale (7 Kombinationen) */
const COMPOUND_VOWELS: Readonly<Record<string, string>> = {
  'ㅗㅏ': 'ㅘ',
  'ㅗㅐ': 'ㅙ',
  'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ',
  'ㅜㅔ': 'ㅞ',
  'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
}

/** Rückzerlegung zusammengesetzter Vokale für Jamo-genaues Backspace */
const SPLIT_COMPOUND_VOWEL: Readonly<Record<string, string>> = {
  ㅘ: 'ㅗ',
  ㅙ: 'ㅗ',
  ㅚ: 'ㅗ',
  ㅝ: 'ㅜ',
  ㅞ: 'ㅜ',
  ㅟ: 'ㅜ',
  ㅢ: 'ㅡ',
}

/** Zusammengesetzte Batchim (11 Kombinationen) */
const COMPOUND_FINALS: Readonly<Record<string, string>> = {
  'ㄱㅅ': 'ㄳ',
  'ㄴㅈ': 'ㄵ',
  'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ',
  'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ',
  'ㄹㅅ': 'ㄽ',
  'ㄹㅌ': 'ㄾ',
  'ㄹㅍ': 'ㄿ',
  'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
}

/** Rückzerlegung zusammengesetzter Batchim für Übertragung & Backspace */
const SPLIT_COMPOUND_FINAL: Readonly<Record<string, readonly [string, string]>> = {
  ㄳ: ['ㄱ', 'ㅅ'],
  ㄵ: ['ㄴ', 'ㅈ'],
  ㄶ: ['ㄴ', 'ㅎ'],
  ㄺ: ['ㄹ', 'ㄱ'],
  ㄻ: ['ㄹ', 'ㅁ'],
  ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅅ'],
  ㄾ: ['ㄹ', 'ㅌ'],
  ㄿ: ['ㄹ', 'ㅍ'],
  ㅀ: ['ㄹ', 'ㅎ'],
  ㅄ: ['ㅂ', 'ㅅ'],
}

export function isConsonant(jamo: string): boolean {
  return INITIAL_INDEX.has(jamo)
}

export function isVowel(jamo: string): boolean {
  return MEDIAL_INDEX.has(jamo)
}

export function canBeFinal(jamo: string): boolean {
  const idx = FINAL_INDEX.get(jamo)
  return idx !== undefined && idx > 0
}

function assembleSyllable(cho: string | null, jung: string | null, jong: string | null): string {
  if (cho && jung) {
    const i = INITIAL_INDEX.get(cho)
    const m = MEDIAL_INDEX.get(jung)
    const f = jong ? (FINAL_INDEX.get(jong) ?? 0) : 0
    if (i !== undefined && m !== undefined) {
      return String.fromCharCode(HANGUL_BASE + (i * 21 + m) * 28 + f)
    }
  }
  if (cho) return cho
  if (jung) return jung
  return ''
}

// =====================================================================
// Silben-Assembler (Automat)
// =====================================================================

export interface DubeolsikComposer {
  /** Verarbeitet ein Jamo (oder beliebiges Zeichen) und liefert den aktuellen Gesamttext */
  input(char: string): string
  /** Verarbeitet einen physischen KeyboardEvent.code (mit optionalem Shift); liefert true wenn als Jamo erkannt */
  inputCode(code: string, shift?: boolean): boolean
  /** Jamo-genaues Backspace während der Komposition, sonst löscht es das letzte fertige Zeichen */
  backspace(): string
  /** Schließt die laufende Komposition ab und übernimmt sie in den festen Text */
  commit(): string
  /** Setzt den Zustand zurück (optional mit neuem festen Text) */
  reset(initialText?: string): void
  /** Gesamter Text (fester Text + laufende Komposition) */
  readonly text: string
  /** Aktuell zusammengesetzte Silbe oder alleinstehendes Jamo (leer, wenn nichts offen ist) */
  readonly composing: string
  /** Bereits abgeschlossener Text vor der laufenden Komposition */
  readonly committed: string
}

export function createComposer(initialText = ''): DubeolsikComposer {
  let committed = initialText
  let cho: string | null = null
  let jung: string | null = null
  let jong: string | null = null

  const currentComposing = (): string => assembleSyllable(cho, jung, jong)

  const flush = (): void => {
    const comp = currentComposing()
    if (comp) {
      committed += comp
    }
    cho = null
    jung = null
    jong = null
  }

  const inputConsonant = (c: string): void => {
    // 1. Leer -> neuer Anlaut
    if (!cho && !jung && !jong) {
      cho = c
      return
    }
    // 2. Nur Anlaut -> abschließen, neuer Anlaut (Doppelkonsonanten kommen per Shift)
    if (cho && !jung && !jong) {
      flush()
      cho = c
      return
    }
    // 3. Nur Vokal (alleinstehend) -> abschließen, neuer Anlaut
    if (!cho && jung && !jong) {
      flush()
      cho = c
      return
    }
    // 4. Anlaut + Vokal -> Batchim anhängen, falls erlaubt (nicht ㄸ/ㅃ/ㅉ)
    if (cho && jung && !jong) {
      if (canBeFinal(c)) {
        jong = c
      } else {
        flush()
        cho = c
      }
      return
    }
    // 5. Anlaut + Vokal + Batchim -> zusammengesetztes Batchim prüfen, sonst neue Silbe
    if (cho && jung && jong) {
      const combined = COMPOUND_FINALS[jong + c]
      if (combined) {
        jong = combined
      } else {
        flush()
        cho = c
      }
    }
  }

  const inputVowel = (v: string): void => {
    // 1. Leer -> alleinstehender Vokal
    if (!cho && !jung && !jong) {
      jung = v
      return
    }
    // 2. Nur Anlaut -> Silbe mit Vokal bilden
    if (cho && !jung && !jong) {
      jung = v
      return
    }
    // 3. Nur Vokal -> zusammengesetzten Vokal prüfen, sonst abschließen
    if (!cho && jung && !jong) {
      const combined = COMPOUND_VOWELS[jung + v]
      if (combined) {
        jung = combined
      } else {
        flush()
        jung = v
      }
      return
    }
    // 4. Anlaut + Vokal -> zusammengesetzten Vokal prüfen, sonst abschließen + alleinstehender Vokal
    if (cho && jung && !jong) {
      const combined = COMPOUND_VOWELS[jung + v]
      if (combined) {
        jung = combined
      } else {
        flush()
        jung = v
      }
      return
    }
    // 5. Anlaut + Vokal + Batchim -> Endkonsonant in die nächste Silbe übertragen
    if (cho && jung && jong) {
      const split = SPLIT_COMPOUND_FINAL[jong]
      if (split) {
        const [first, second] = split
        committed += assembleSyllable(cho, jung, first)
        cho = second
        jung = v
        jong = null
      } else {
        const carried = jong
        committed += assembleSyllable(cho, jung, null)
        cho = carried
        jung = v
        jong = null
      }
    }
  }

  return {
    input(char: string): string {
      if (!char) return committed + currentComposing()
      if (isConsonant(char)) {
        inputConsonant(char)
      } else if (isVowel(char)) {
        inputVowel(char)
      } else {
        flush()
        committed += char
      }
      return committed + currentComposing()
    },

    inputCode(code: string, shift = false): boolean {
      const jamo = codeToJamo(code, shift)
      if (!jamo) return false
      this.input(jamo)
      return true
    },

    backspace(): string {
      if (jong) {
        const split = SPLIT_COMPOUND_FINAL[jong]
        jong = split ? split[0] : null
        return committed + currentComposing()
      }
      if (jung) {
        const split = SPLIT_COMPOUND_VOWEL[jung]
        jung = split ?? null
        return committed + currentComposing()
      }
      if (cho) {
        cho = null
        return committed
      }
      if (committed.length > 0) {
        const chars = Array.from(committed)
        chars.pop()
        committed = chars.join('')
      }
      return committed
    },

    commit(): string {
      flush()
      return committed
    },

    reset(nextInitial = ''): void {
      committed = nextInitial
      cho = null
      jung = null
      jong = null
    },

    get text(): string {
      return committed + currentComposing()
    },

    get composing(): string {
      return currentComposing()
    },

    get committed(): string {
      return committed
    },
  }
}

/** Reine Hilfsfunktion: setzt eine Folge von Jamo (und ggf. Trennzeichen) zu Hangul zusammen */
export function composeJamo(jamos: readonly string[]): string {
  const composer = createComposer()
  for (const jamo of jamos) {
    composer.input(jamo)
  }
  return composer.text
}

// =====================================================================
// Layout-Erkennung (DE QWERTZ vs. EN QWERTY)
// =====================================================================

interface NavigatorKeyboardLike {
  getLayoutMap?: () => Promise<{ get?: (key: string) => string | undefined }>
}

/**
 * Erkennt das physische Tastatur-Layout ('de' vs. 'en').
 * Prüft zuerst `navigator.keyboard?.getLayoutMap()` (KeyY === 'z' -> 'de'),
 * mit defensivem Fallback auf `navigator.language`. Läuft sicher in Node/Vitest.
 */
export async function detectKeyboardLayout(): Promise<KeyboardLayout> {
  if (typeof navigator === 'undefined') {
    return 'en'
  }

  try {
    const navWithKeyboard = navigator as Navigator & { keyboard?: NavigatorKeyboardLike }
    if (navWithKeyboard.keyboard && typeof navWithKeyboard.keyboard.getLayoutMap === 'function') {
      const layoutMap = await navWithKeyboard.keyboard.getLayoutMap()
      const keyY = layoutMap && typeof layoutMap.get === 'function' ? layoutMap.get('KeyY') : undefined
      if (typeof keyY === 'string') {
        const lower = keyY.toLowerCase()
        if (lower === 'z') return 'de'
        if (lower === 'y') return 'en'
      }
    }
  } catch {
    // Fallback auf Browsersprache, falls getLayoutMap() blockiert ist
  }

  if (typeof navigator.language === 'string' && navigator.language.toLowerCase().startsWith('de')) {
    return 'de'
  }

  return 'en'
}
