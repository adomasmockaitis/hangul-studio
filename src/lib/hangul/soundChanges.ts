export type SoundChangeRule =
  | 'liaison'
  | 'aspiration'
  | 'h_deletion'
  | 'palatalization'
  | 'tensification'
  | 'nasalization'
  | 'liquidization'
  | 'cluster_simplification'
  | 'final_neutralization'

export interface SoundChangeRuleInfo {
  id: SoundChangeRule
  title: string
  descriptionDe: string
}

export const SOUND_CHANGE_LABELS: Record<SoundChangeRule, SoundChangeRuleInfo> = {
  liaison: {
    id: 'liaison',
    title: 'Liaison (연음)',
    descriptionDe: 'Der Auslaut (받침) wandert in die leere ㅇ-Position der nächsten Silbe.',
  },
  aspiration: {
    id: 'aspiration',
    title: 'Aspiration (거센소리되기)',
    descriptionDe: 'ㅎ verschmilzt mit ㄱ, ㄷ, ㅂ, ㅈ zu den behauchten Lauten ㅋ, ㅌ, ㅍ, ㅊ.',
  },
  h_deletion: {
    id: 'h_deletion',
    title: 'ㅎ-Ausfall (ㅎ 탈락)',
    descriptionDe: 'Auslaut-ㅎ (auch in ㄶ/ㅀ) fällt vor einem Vokal mit ㅇ-Anlaut aus.',
  },
  palatalization: {
    id: 'palatalization',
    title: 'Palatalisierung (구개음화)',
    descriptionDe: 'Auslaut ㄷ/ㅌ wird vor 이 zu ㅈ/ㅊ (지/치).',
  },
  tensification: {
    id: 'tensification',
    title: 'Tensierung (경음화)',
    descriptionDe: 'Nach Verschlusslauten (ㄱ/ㄷ/ㅂ) werden folgende ㄱ/ㄷ/ㅂ/ㅅ/ㅈ gespannt (ㄲ/ㄸ/ㅃ/ㅆ/ㅉ).',
  },
  nasalization: {
    id: 'nasalization',
    title: 'Nasalierung (비음화)',
    descriptionDe: 'Vor Nasalen (ㄴ/ㅁ) werden Verschlusslaute ㄱ/ㄷ/ㅂ zu ㅇ/ㄴ/ㅁ.',
  },
  liquidization: {
    id: 'liquidization',
    title: 'Liquidierung (유음화)',
    descriptionDe: 'ㄴ und ㄹ gleichen sich nebeneinander zu ㄹ + ㄹ an.',
  },
  cluster_simplification: {
    id: 'cluster_simplification',
    title: 'Doppel-받침-Vereinfachung (자음군 단순화)',
    descriptionDe: 'Vor Konsonant oder am Wortende bleibt nur ein Laut des Doppel-받침 erhalten.',
  },
  final_neutralization: {
    id: 'final_neutralization',
    title: 'Auslaut-Neutralisierung (음절의 끝소리 규칙)',
    descriptionDe: 'Im Silbenauslaut werden alle Konsonanten auf die 7 Grundlaute ㄱ, ㄴ, ㄷ, ㄹ, ㅁ, ㅂ, ㅇ abgebildet.',
  },
}

export interface PronunciationResult {
  result: string
  rules: SoundChangeRule[]
}

const L = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'] as const
const V = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'] as const
const T = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'] as const

const L_INDEX = new Map<string, number>(L.map((c, i) => [c, i]))
const V_INDEX = new Map<string, number>(V.map((c, i) => [c, i]))
const T_INDEX = new Map<string, number>(T.map((c, i) => [c, i]))

interface Syllable {
  l: string
  v: string
  t: string
}

function isHangulSyllableChar(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return c >= 0xac00 && c <= 0xd7a3
}

function decodeSyllable(ch: string): Syllable {
  const s = ch.charCodeAt(0) - 0xac00
  return {
    l: L[Math.floor(s / 588)],
    v: V[Math.floor((s % 588) / 28)],
    t: T[s % 28],
  }
}

function encodeSyllable(syl: Syllable): string {
  const li = L_INDEX.get(syl.l)
  const vi = V_INDEX.get(syl.v)
  const ti = T_INDEX.get(syl.t)
  if (li === undefined || vi === undefined || ti === undefined) {
    throw new Error(`Ungültige Silben-Jamo: ${syl.l}/${syl.v}/${syl.t}`)
  }
  return String.fromCharCode(0xac00 + li * 588 + vi * 28 + ti)
}

const COMPOUND_SPLIT: Record<string, readonly [string, string]> = {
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

/** Reduktion von 겹받침 vor Konsonanten (oder am Wortende) */
const CLUSTER_REDUCE_DEFAULT: Record<string, string> = {
  ㄳ: 'ㄱ',
  ㄵ: 'ㄴ',
  ㄶ: 'ㄴ',
  ㄺ: 'ㄱ',
  ㄻ: 'ㅁ',
  ㄼ: 'ㄹ',
  ㄽ: 'ㄹ',
  ㄾ: 'ㄹ',
  ㄿ: 'ㅂ',
  ㅀ: 'ㄹ',
  ㅄ: 'ㅂ',
}

/** 7-Laute-Neutralisierung im Silbenauslaut */
const CODA_NEUTRALIZE: Record<string, string> = {
  ㄲ: 'ㄱ',
  ㅋ: 'ㄱ',
  ㅌ: 'ㄷ',
  ㅅ: 'ㄷ',
  ㅆ: 'ㄷ',
  ㅈ: 'ㄷ',
  ㅊ: 'ㄷ',
  ㅎ: 'ㄷ',
  ㅍ: 'ㅂ',
}

const TENSE_MAP: Record<string, string> = {
  ㄱ: 'ㄲ',
  ㄷ: 'ㄸ',
  ㅂ: 'ㅃ',
  ㅅ: 'ㅆ',
  ㅈ: 'ㅉ',
}

const ASPIRATE_MAP: Record<string, string> = {
  ㄱ: 'ㅋ',
  ㄷ: 'ㅌ',
  ㅂ: 'ㅍ',
  ㅈ: 'ㅊ',
}

/** Stämme/Kombinationen, bei denen das zweite Element von ㄵ/ㄻ/ㄼ/ㄽ/ㄾ eine Tensierung auslöst */
const TENSIFYING_COMPOUND_CODAS = new Set(['ㄵ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ'])

const OBSTRUENT_NEUTRAL_SET = new Set(['ㄱ', 'ㄷ', 'ㅂ'])

/**
 * Lexikalische Standardaussprache-Ausnahmen (표준 발음법 제15항):
 * Bei Komposita mit folgendem Vokal-Anlaut eines Inhaltsmorphems (z. B. 맛 + 없다)
 * wird der Auslaut zunächst neutralisiert (ㅅ → ㄷ) und danach hinübergezogen.
 */
const PRONUNCIATION_EXCEPTIONS: Record<string, PronunciationResult> = {
  맛없다: {
    result: '마덥따',
    rules: ['final_neutralization', 'liaison', 'cluster_simplification', 'tensification'],
  },
  맛없어요: {
    result: '마덥써요',
    rules: ['final_neutralization', 'liaison', 'tensification'],
  },
}

function neutralizeCoda(
  coda: string,
  addRule: (r: SoundChangeRule) => void,
  nextOnset?: string,
): string {
  if (!coda) return ''
  let c = coda
  if (c in CLUSTER_REDUCE_DEFAULT) {
    // Ausnahme: ㄺ vor ㄱ wird zu ㄹ + ㄲ (읽고 → 일꼬)
    if (c === 'ㄺ' && nextOnset === 'ㄱ') {
      c = 'ㄹ'
    } else {
      c = CLUSTER_REDUCE_DEFAULT[c]
    }
    addRule('cluster_simplification')
  }
  if (c in CODA_NEUTRALIZE) {
    c = CODA_NEUTRALIZE[c]
    addRule('final_neutralization')
  }
  return c
}

function pronounceHangulRun(token: string, addRule: (r: SoundChangeRule) => void): string {
  const exception = PRONUNCIATION_EXCEPTIONS[token]
  if (exception) {
    for (const rule of exception.rules) addRule(rule)
    return exception.result
  }

  const syls = [...token].map(decodeSyllable)
  if (syls.length === 0) return token

  for (let i = 0; i < syls.length - 1; i++) {
    const a = syls[i]
    const b = syls[i + 1]
    if (!a.t) continue

    const originalCoda = a.t

    // 1. Palatalisierung (ㄷ/ㅌ/ㄾ + 이 -> 지/치; ㄷ + 히 -> 치)
    if (b.l === 'ㅇ' && b.v === 'ㅣ') {
      if (a.t === 'ㄷ') {
        a.t = ''
        b.l = 'ㅈ'
        addRule('palatalization')
        continue
      }
      if (a.t === 'ㅌ') {
        a.t = ''
        b.l = 'ㅊ'
        addRule('palatalization')
        continue
      }
      if (a.t === 'ㄾ') {
        a.t = 'ㄹ'
        b.l = 'ㅊ'
        addRule('palatalization')
        continue
      }
    }
    if (a.t === 'ㄷ' && b.l === 'ㅎ' && b.v === 'ㅣ') {
      a.t = ''
      b.l = 'ㅊ'
      addRule('palatalization')
      continue
    }

    // 2. ㅎ-Aspiration (ㅎ/ㄶ/ㅀ + ㄱ/ㄷ/ㅈ/ㅅ)
    if (a.t === 'ㅎ' || a.t === 'ㄶ' || a.t === 'ㅀ') {
      if (b.l === 'ㄱ' || b.l === 'ㄷ' || b.l === 'ㅈ') {
        a.t = a.t === 'ㅎ' ? '' : a.t === 'ㄶ' ? 'ㄴ' : 'ㄹ'
        b.l = ASPIRATE_MAP[b.l]
        addRule('aspiration')
        continue
      }
      if (b.l === 'ㅅ') {
        a.t = a.t === 'ㅎ' ? '' : a.t === 'ㄶ' ? 'ㄴ' : 'ㄹ'
        b.l = 'ㅆ'
        addRule('tensification')
        continue
      }
    }

    // 2b. Obstruent + ㅎ -> Aspiration (축하→추카, 따뜻하다→따뜨타다, 연습하다→연스파다, 앉히다→안치다)
    if (b.l === 'ㅎ') {
      if (a.t === 'ㄱ' || a.t === 'ㅋ' || a.t === 'ㄲ') {
        a.t = ''
        b.l = 'ㅋ'
        addRule('aspiration')
        continue
      }
      if (a.t === 'ㄷ' || a.t === 'ㅌ' || a.t === 'ㅅ' || a.t === 'ㅆ') {
        a.t = ''
        b.l = 'ㅌ'
        addRule('aspiration')
        continue
      }
      if (a.t === 'ㅈ' || a.t === 'ㅊ') {
        a.t = ''
        b.l = 'ㅊ'
        addRule('aspiration')
        continue
      }
      if (a.t === 'ㅂ' || a.t === 'ㅍ') {
        a.t = ''
        b.l = 'ㅍ'
        addRule('aspiration')
        continue
      }
      if (a.t === 'ㄺ') {
        a.t = 'ㄹ'
        b.l = 'ㅋ'
        addRule('aspiration')
        continue
      }
      if (a.t === 'ㄵ') {
        a.t = 'ㄴ'
        b.l = 'ㅊ'
        addRule('aspiration')
        continue
      }
      if (a.t === 'ㄼ') {
        a.t = 'ㄹ'
        b.l = 'ㅍ'
        addRule('aspiration')
        continue
      }
    }

    // 3. ㅎ-Ausfall vor Vokal (좋아요→조아요, 많아요→마나요, 싫어하다→시러하다)
    if ((a.t === 'ㅎ' || a.t === 'ㄶ' || a.t === 'ㅀ') && b.l === 'ㅇ') {
      addRule('h_deletion')
      if (a.t === 'ㅎ') {
        a.t = ''
        continue
      }
      // Bei ㄶ / ㅀ fällt ㅎ aus und ㄴ / ㄹ wandert per Liaison hinüber
      b.l = a.t === 'ㄶ' ? 'ㄴ' : 'ㄹ'
      a.t = ''
      addRule('liaison')
      continue
    }

    // 4. Liaison (받침 + ㅇ-Anlaut, außer ㅇ-받침 selbst)
    if (b.l === 'ㅇ' && a.t !== 'ㅇ') {
      const split = COMPOUND_SPLIT[a.t]
      if (split) {
        a.t = split[0]
        if (split[1] === 'ㅅ') {
          b.l = 'ㅆ'
          addRule('liaison')
          addRule('tensification')
        } else {
          b.l = split[1]
          addRule('liaison')
        }
      } else {
        b.l = a.t
        a.t = ''
        addRule('liaison')
      }
      continue
    }

    // Ab hier folgt ein echter Konsonant im nächsten Anlaut (b.l !== 'ㅇ')
    const hadTensifyingCompound = TENSIFYING_COMPOUND_CODAS.has(originalCoda)
    const wasRieulGiyeokBeforeG = originalCoda === 'ㄺ' && b.l === 'ㄱ'
    a.t = neutralizeCoda(a.t, addRule, b.l)

    // 5. Liquidierung (ㄴ + ㄹ oder ㄹ + ㄴ -> ㄹ + ㄹ)
    if ((a.t === 'ㄴ' && b.l === 'ㄹ') || (a.t === 'ㄹ' && b.l === 'ㄴ')) {
      a.t = 'ㄹ'
      b.l = 'ㄹ'
      addRule('liquidization')
      continue
    }

    // 6. Nasalierung vor ㄴ/ㅁ/ㄹ
    if (b.l === 'ㄴ' || b.l === 'ㅁ') {
      if (a.t === 'ㄱ') {
        a.t = 'ㅇ'
        addRule('nasalization')
        continue
      }
      if (a.t === 'ㄷ') {
        a.t = 'ㄴ'
        addRule('nasalization')
        continue
      }
      if (a.t === 'ㅂ') {
        a.t = 'ㅁ'
        addRule('nasalization')
        continue
      }
    }
    if (b.l === 'ㄹ') {
      if (a.t === 'ㅁ' || a.t === 'ㅇ') {
        b.l = 'ㄴ'
        addRule('nasalization')
        continue
      }
      if (a.t === 'ㄱ' || a.t === 'ㅂ') {
        a.t = a.t === 'ㄱ' ? 'ㅇ' : 'ㅁ'
        b.l = 'ㄴ'
        addRule('nasalization')
        continue
      }
    }

    // 7. Tensierung nach Obstruenten (oder ㄵ/ㄻ/ㄼ/ㄽ/ㄾ bzw. ㄺ+ㄱ)
    if (
      b.l in TENSE_MAP &&
      (OBSTRUENT_NEUTRAL_SET.has(a.t) || hadTensifyingCompound || wasRieulGiyeokBeforeG)
    ) {
      b.l = TENSE_MAP[b.l]
      addRule('tensification')
    }
  }

  // Letzte Silbe (Wortende) ebenfalls vereinfachen/neutralisieren
  const last = syls[syls.length - 1]
  if (last.t) {
    last.t = neutralizeCoda(last.t, addRule)
  }

  return syls.map(encodeSyllable).join('')
}

/**
 * Wendet deterministische koreanische Ausspracheregeln (표준 발음법) auf ein Wort
 * oder eine Wortgruppe an und liefert die Aussprache in Hangul sowie die angewandten Regeln.
 */
export function pronounce(word: string): PronunciationResult {
  const normalized = word.normalize('NFC')
  const rules: SoundChangeRule[] = []
  const seen = new Set<SoundChangeRule>()
  const addRule = (rule: SoundChangeRule) => {
    if (!seen.has(rule)) {
      seen.add(rule)
      rules.push(rule)
    }
  }

  let result = ''
  let run = ''

  const flushRun = () => {
    if (!run) return
    result += pronounceHangulRun(run, addRule)
    run = ''
  }

  for (const ch of normalized) {
    if (isHangulSyllableChar(ch)) {
      run += ch
    } else {
      flushRun()
      result += ch
    }
  }
  flushRun()

  return { result, rules }
}
