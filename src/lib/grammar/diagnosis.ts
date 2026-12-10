/**
 * 3-Schritte-Diagnose für falsche Partikel- und Grammatik-Antworten (SPEC 3.2.3):
 * (a) Verb-Check am Satzende
 * (b) Kontrast-/Sinn-Check
 * (c) 받침-Check
 */
import { IRREGULAR_LEXICON } from './morphology'
import {
  PARTICLE_CONTRACTIONS,
  attachDetailed,
  getBatchim,
  hasBatchim,
  hasRieulBatchim,
  selectParticle,
  type Particle,
} from './particles'

export type DiagnosisPrimaryCause = 'verb' | 'contrast' | 'batchim'

export type DiagnosisContextKind =
  | 'action'
  | 'existence'
  | 'state'
  | 'place_dest'
  | 'place_action'
  | 'relative_time'
  | 'living_recipient'
  | 'honorific_recipient'
  | 'possession'
  | 'contrast'
  | 'addition'
  | 'exclusion'
  | 'negation_choice'
  | 'negation_ability'
  | 'copula'
  | 'question'
  | 'comparison'

export interface DiagnosisStep {
  step: DiagnosisPrimaryCause
  label: string
  text: string
  isPrimary: boolean
}

export interface DiagnosisInput {
  noun: string
  expectedParticle: Particle | string
  expectedAnswer: string
  givenAnswer: string
  verbLemma?: string
  verbForm?: string
  contextKind?: DiagnosisContextKind
  sentenceKo?: string
}

export interface DiagnosisResult {
  primary: DiagnosisPrimaryCause
  /** Kompaktes 1–2-zeiliges deutsches Feedback */
  summary: string
  steps: [DiagnosisStep, DiagnosisStep, DiagnosisStep]
}

const TRANSITIVE_ACTION_VERBS = new Set([
  '먹다', '마시다', '읽다', '쓰다', '보다', '듣다', '사다', '만들다',
  '좋아하다', '싫어하다', '사랑하다', '만나다', '기다리다', '주다', '드리다',
  '보내다', '타다', '치다', '배우다', '공부하다', '요리하다', '연습하다',
  '주문하다', '준비하다', '선물하다', '질문하다', '대답하다', '하다',
])

const PLACE_ACTION_VERBS = new Set([
  '공부하다', '일하다', '요리하다', '먹다', '마시다', '만나다', '자다', '주무시다',
  '쉬다', '놀다', '운동하다', '산책하다', '조깅하다', '노래하다', '수영하다',
  '읽다', '보다', '듣다', '사다', '기다리다', '치다', '연습하다', '만들다',
])

const MOTION_EXIST_VERBS = new Set(['가다', '오다', '있다', '없다', '계시다', '살다'])

const RELATIVE_TIME_WORDS = new Set(['어제', '오늘', '내일', '모레', '지금'])

const ALLOMORPH_PAIRS: readonly (readonly [Particle, readonly string[]])[] = [
  ['이/가', ['이', '가']],
  ['을/를', ['을', '를']],
  ['은/는', ['은', '는']],
  ['과/와', ['과', '와']],
  ['이에요/예요', ['이에요', '예요']],
  ['이었어요/였어요', ['이었어요', '였어요']],
  ['(으)로', ['으로', '로']],
  ['으로/로', ['으로', '로']],
  ['이랑/랑', ['이랑', '랑']],
]

const KNOWN_PARTICLES = new Set<string>([
  '이/가', '을/를', '은/는', '과/와', '이에요/예요', '이었어요/였어요',
  '(으)로', '으로/로', '이랑/랑', '아/야', '의', '에', '에서',
  '에게', '한테', '께', '도', '만', '하고', '보다', '부터', '까지', '∅',
])

function isParticle(v: string): v is Particle {
  return KNOWN_PARTICLES.has(v)
}

function normalizeToken(s: string): string {
  return s.trim().normalize('NFC')
}

function extractGivenParticle(noun: string, givenAnswer: string): string {
  const g = normalizeToken(givenAnswer)
  const n = normalizeToken(noun)
  if (!g) return ''
  if (g === 'Ø' || g === 'ø' || g === '-' || g.toLowerCase() === 'keine') return '∅'
  if (n && g === n) return '∅'
  if (n && g.startsWith(n) && g.length > n.length) {
    return g.slice(n.length)
  }
  return g
}

function sameParticleFamily(expectedParticle: string, givenBare: string): boolean {
  for (const [p, forms] of ALLOMORPH_PAIRS) {
    if (p === expectedParticle && forms.includes(givenBare)) return true
  }
  return false
}

function isWrongContraction(noun: string, expectedParticle: string, givenAnswer: string, expectedAnswer: string): boolean {
  const n = normalizeToken(noun)
  const g = normalizeToken(givenAnswer)
  const exp = normalizeToken(expectedAnswer)
  const contracted = isParticle(expectedParticle) ? PARTICLE_CONTRACTIONS[n]?.[expectedParticle] : undefined
  if (!contracted || g === exp) return false
  const bare = extractGivenParticle(n, g)
  // Typische Fehler: 저가, 나가, 너가, 누구가, 저의, 나의, 너의, 제 vs 제가
  if (g === `${n}가` || g === `${n}이` || g === `${n}의`) return true
  if (expectedParticle === '이/가' && (bare === '가' || bare === '이')) return true
  if (expectedParticle === '의' && (bare === '의' || g === `${n}가` || g === '제가' || g === '내가' || g === '네가')) return true
  return false
}

function isAdjectiveVerb(lemma?: string): boolean {
  if (!lemma) return false
  return IRREGULAR_LEXICON.adjectives.has(lemma)
}

function buildVerbStepText(input: DiagnosisInput, givenBare: string): string {
  const verb = input.verbForm || input.verbLemma || ''
  const lemma = input.verbLemma || ''
  const exp = input.expectedParticle
  const ctx = input.contextKind

  if (ctx === 'negation_ability' || (exp === '못' && givenBare === '안')) {
    return verb
      ? `${verb} erfordert hier „nicht können“ – der Satz nennt ein Hindernis (못).`
      : 'Die Handlung scheitert an einem Hindernis – deshalb steht 못 („nicht können“).'
  }
  if (ctx === 'negation_choice' || exp === '안' || (isAdjectiveVerb(lemma) && (givenBare === '못' || givenBare === '지 못하다'))) {
    return isAdjectiveVerb(lemma)
      ? `${lemma} ist ein Adjektiv (Zustand) – Adjektive verneint man mit 안/-지 않다, niemals mit 못.`
      : `${verb || 'Dieses Verb'} drückt eine bewusste Verneinung oder Eigenschaft aus (안).`
  }

  if (lemma === '있다' || lemma === '없다' || ctx === 'existence') {
    if (exp === '이/가') {
      return `${verb || lemma} (haben/existieren) verlangt das Subjekt mit 이/가, niemals 을/를.`
    }
    return `${verb || lemma} beschreibt reinen Aufenthalt an einem Ort → 에 (nicht 에서).`
  }

  if (lemma === '계시다' || lemma === '드시다' || lemma === '주무시다' || lemma === '드리다') {
    return `${verb || lemma} ist eine Honorativform für eine Respektsperson.`
  }

  if (isAdjectiveVerb(lemma) || ctx === 'state') {
    return `${verb || lemma} ist ein Zustandsverb/Adjektiv und nimmt 이/가 (kein Objekt 을/를).`
  }

  if (lemma === '가다' || lemma === '오다' || ctx === 'place_dest') {
    if (exp === '에서') {
      return `${verb || lemma} nennt hier die Herkunft („woher“) → 에서.`
    }
    return `${verb || lemma} ist ein Bewegungsverb zum Ziel → 에 (nicht 에서 oder 에게).`
  }

  if (exp === '에서' && (PLACE_ACTION_VERBS.has(lemma) || ctx === 'place_action')) {
    return `${verb || lemma} ist eine Handlung an diesem Ort → 에서.`
  }

  if (exp === '을/를' && (TRANSITIVE_ACTION_VERBS.has(lemma) || ctx === 'action')) {
    return `${verb || lemma} ist ein transitives Handlungsverb und braucht ein Objekt mit 을/를.`
  }

  if (exp === '이에요/예요' || exp === '이었어요/였어요' || lemma === '이다' || ctx === 'copula') {
    return '이다/이었어요 schließt direkt an das Nomen an (Kopula „sein“).'
  }

  return verb
    ? `Das Satzende (${verb}) bestimmt die grammatische Rolle des Nomens.`
    : 'Prüfe zuerst das Verb oder Adjektiv am Satzende für die passende Satzrolle.'
}

function buildContrastStepText(input: DiagnosisInput): string {
  const n = normalizeToken(input.noun)
  const exp = input.expectedParticle
  const ctx = input.contextKind
  const ko = input.sentenceKo ?? ''

  if (isWrongContraction(n, exp, input.givenAnswer, input.expectedAnswer)) {
    return `${n} + ${exp === '의' ? '의' : '가'} verschmilzt fest zur Kurzform ${input.expectedAnswer}.`
  }

  if (ctx === 'relative_time' || exp === '∅' || RELATIVE_TIME_WORDS.has(n)) {
    return `Relative Zeitwörter wie ${n || '어제/오늘/내일/모레/지금'} stehen ohne Partikel (Ø).`
  }
  if (ctx === 'honorific_recipient' || exp === '께') {
    return `Bei Respektspersonen (${n}) steht die höfliche Empfänger-Partikel 께 statt 에/에게.`
  }
  if (ctx === 'living_recipient' || exp === '에게' || exp === '한테') {
    return `Bei Lebewesen (${n}) steht als Empfänger 에게 oder 한테 (niemals 에).`
  }
  if (exp === '에' && ctx === 'place_dest') {
    return `${n} ist ein Ort bzw. Ding, kein Lebewesen → 에 statt 에게/한테.`
  }
  if (ctx === 'contrast' || (exp === '은/는' && /그렇지만|그러나/.test(ko))) {
    return 'Signalwörter wie 그렇지만/그러나 zeigen einen Gegensatz → Kontrastpartikel 은/는.'
  }
  if (exp === '은/는') {
    return '은/는 markiert das bekannte Thema („was … angeht“) oder einen Gegensatz.'
  }
  if (ctx === 'addition' || exp === '도') {
    return 'Der Kontext ergänzt eine gleiche Aussage („auch“) → 도 ersetzt 이/가 und 을/를.'
  }
  if (ctx === 'exclusion' || exp === '만') {
    return 'Der Kontext schließt andere Alternativen aus („nur“) → 만.'
  }
  if (ctx === 'possession' || exp === '의') {
    return 'Zwischen Besitzer und Sache steht die Zugehörigkeitspartikel 의.'
  }
  if (exp === '과/와' || exp === '하고') {
    return '과/와 (bzw. 하고) verbindet zwei Nomen als Aufzählung („und“) oder Begleitung („mit“).'
  }
  if (exp === '보다' || ctx === 'comparison') {
    return 'Bei Vergleichen markiert 보다 den Vergleichspunkt („als …“).'
  }
  if (exp === '안' || exp === '못' || exp === '-지 않다' || exp === '-지 못하다') {
    return exp.includes('못')
      ? '못/-지 못하다 steht bei fehlender Fähigkeit oder äußerem Hindernis.'
      : '안/-지 않다 verneint eine Entscheidung oder Eigenschaft neutral.'
  }
  return 'Sinn und Kontext (Gegensatz, Zusatz 도, Ausschluss 만, Zeit Ø) bestätigen die Partikelwahl.'
}

function buildBatchimStepText(input: DiagnosisInput): string {
  const n = normalizeToken(input.noun)
  const exp = input.expectedParticle
  const expAns = normalizeToken(input.expectedAnswer)

  if (!n || exp === '안' || exp === '못' || exp === '-지 않다' || exp === '-지 못하다') {
    return `Die Form ${expAns} hängt hier nicht vom 받침 ab.`
  }

  if (exp === '∅') {
    return 'Bei Null-Partikel Ø wird keine Endung angehängt – der Auslaut spielt keine Rolle.'
  }

  if (isParticle(exp)) {
    const detailed = attachDetailed(n, exp)
    if (detailed.contracted) {
      return `Sonderform durch Kontraktion: ${detailed.explanation}.`
    }
    const batchim = hasBatchim(n)
    const rieul = hasRieulBatchim(n)
    const tail = getBatchim(n)
    if (exp === '(으)로' || exp === '으로/로') {
      if (rieul) return `„${n}“ endet auf ㄹ-받침 → Sonderfall -로 (${detailed.form}).`
      return batchim
        ? `„${n}“ hat 받침 (${tail || 'Konsonant'}) → -으로 (${detailed.form}).`
        : `„${n}“ hat kein 받침 → -로 (${detailed.form}).`
    }
    if (
      exp === '이/가' ||
      exp === '을/를' ||
      exp === '은/는' ||
      exp === '과/와' ||
      exp === '이에요/예요' ||
      exp === '이었어요/였어요' ||
      exp === '이랑/랑'
    ) {
      const sel = selectParticle(n, exp)
      return batchim
        ? `„${n}“ hat 받침 (${tail || 'Konsonant'}), daher folgt ${sel} → ${detailed.form}.`
        : `„${n}“ endet auf Vokal (kein 받침), daher folgt ${sel} → ${detailed.form}.`
    }
    return `„${detailed.selectedParticle || exp}“ ist unveränderlich und hängt nicht vom 받침 ab → ${detailed.form}.`
  }

  return `Prüfe zuletzt den Auslaut von „${n}“ für die genaue Endung (${expAns}).`
}

function classifyPrimaryCause(input: DiagnosisInput, givenBare: string): DiagnosisPrimaryCause {
  const n = normalizeToken(input.noun)
  const exp = input.expectedParticle
  const expAns = normalizeToken(input.expectedAnswer)
  const g = normalizeToken(input.givenAnswer)
  const lemma = input.verbLemma ?? ''
  const ctx = input.contextKind

  // 1. Kontraktion (저+가->제가, 저+의->제) gehört zum Sinn-/Sonderform-Check
  if (isWrongContraction(n, exp, g, expAns)) {
    return 'contrast'
  }

  // 2. Selbe Partikel-Familie, aber falscher Auslaut -> 받침-Check
  if (sameParticleFamily(exp, givenBare) && g !== expAns) {
    return 'batchim'
  }

  // 3. Eindeutige Kontext-/Sinn-Checks
  if (
    ctx === 'relative_time' ||
    exp === '∅' ||
    RELATIVE_TIME_WORDS.has(n) ||
    ctx === 'contrast' ||
    ctx === 'addition' ||
    ctx === 'exclusion' ||
    ctx === 'possession' ||
    ctx === 'living_recipient' ||
    ctx === 'honorific_recipient' ||
    ctx === 'comparison' ||
    exp === '도' ||
    exp === '만' ||
    exp === '께' ||
    exp === '에게' ||
    exp === '한테' ||
    exp === '의' ||
    exp === '보다' ||
    ((exp === '에' || exp === '에서') && (givenBare === '에게' || givenBare === '한테' || givenBare === '께'))
  ) {
    // Ausnahme: Verneinung auf Adjektiv mit 못 ist ein Verb-Check
    if (isAdjectiveVerb(lemma) && (givenBare === '못' || givenBare === '지 못하다')) {
      return 'verb'
    }
    // Ausnahme: Gegensatz bei 그렇지만 -> 은/는 vs 을/를/이/가 ist klar Kontrast
    return 'contrast'
  }

  // Verneinung: 못 bei Adjektiv = Verb-Check; 안 vs 못 bei Handlungsverb = Sinn-Check
  if (exp === '안' || exp === '못' || exp === '-지 않다' || exp === '-지 못하다') {
    if (isAdjectiveVerb(lemma) && (givenBare === '못' || givenBare === '-지 못하다' || givenBare === '지 못하다')) {
      return 'verb'
    }
    return 'contrast'
  }

  // 4. Verb-Check: Handlungs- vs. Zustands-/Existenz-/Bewegungsverb
  if (
    TRANSITIVE_ACTION_VERBS.has(lemma) ||
    MOTION_EXIST_VERBS.has(lemma) ||
    isAdjectiveVerb(lemma) ||
    ctx === 'action' ||
    ctx === 'existence' ||
    ctx === 'state' ||
    ctx === 'place_dest' ||
    ctx === 'place_action'
  ) {
    return 'verb'
  }

  return 'contrast'
}

/**
 * Analysiert eine falsche Partikel- oder Verneinungsantwort entlang der 3-Schritte-Logik
 * und liefert sowohl die 3 Einzelchecks als auch ein 1–2-zeiliges deutsches Feedback.
 */
export function diagnoseParticleError(input: DiagnosisInput): DiagnosisResult {
  const n = normalizeToken(input.noun)
  const givenBare = extractGivenParticle(n, input.givenAnswer)
  const primary = classifyPrimaryCause(input, givenBare)

  const verbText = buildVerbStepText(input, givenBare)
  const contrastText = buildContrastStepText(input)
  const batchimText = buildBatchimStepText(input)

  const steps: [DiagnosisStep, DiagnosisStep, DiagnosisStep] = [
    {
      step: 'verb',
      label: '1. Verb-Check',
      text: verbText,
      isPrimary: primary === 'verb',
    },
    {
      step: 'contrast',
      label: '2. Kontrast-/Sinn-Check',
      text: contrastText,
      isPrimary: primary === 'contrast',
    },
    {
      step: 'batchim',
      label: '3. 받침-Check',
      text: batchimText,
      isPrimary: primary === 'batchim',
    },
  ]

  const primaryText = steps.find((s) => s.isPrimary)!.text
  const rightForm =
    n && isParticle(input.expectedParticle) && input.expectedParticle !== '∅'
      ? attachDetailed(n, input.expectedParticle).form
      : input.expectedAnswer

  const summary = primaryText.includes(rightForm)
    ? primaryText
    : `${primaryText} Richtig: ${rightForm}.`

  return {
    primary,
    summary,
    steps,
  }
}

export function formatDiagnosisSteps(result: DiagnosisResult): string {
  return result.steps.map((s) => `${s.label}: ${s.text}`).join('\n')
}
