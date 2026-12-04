/**
 * Typen der Klausur-Simulation (SPEC-v3 6.3).
 * Eine Klausur besteht aus einer flachen Liste von Aufgaben (`ExamTask`), die nach Thema gruppiert werden.
 */

export type ExamProfileId = 'midterm' | 'final' | 'custom'

export type ExamTopic =
  | 'intro'
  | 'copula'
  | 'particles'
  | 'translation'
  | 'conjugation'
  | 'negation'
  | 'comparison'
  | 'questionWords'
  | 'pronunciation'
  | 'errorSpotting'

/** Alle Themen in Anzeigereihenfolge */
export const EXAM_TOPICS: readonly ExamTopic[] = [
  'intro',
  'copula',
  'particles',
  'translation',
  'conjugation',
  'negation',
  'comparison',
  'questionWords',
  'pronunciation',
  'errorSpotting',
]

export const TOPIC_LABELS: Record<ExamTopic, { label: string; instruction: string }> = {
  intro: { label: 'Vorstellung', instruction: 'Beantworte die persönlichen Fragen auf Koreanisch.' },
  copula: { label: '이에요 / 예요', instruction: 'Ergänze 이에요 oder 예요.' },
  particles: {
    label: 'Partikeln',
    instruction: 'Ergänze die passende Standardpartikel. Steht keine Partikel, schreibe Ø.',
  },
  translation: { label: 'Übersetzung', instruction: 'Übersetze (Koreanisch → Deutsch bzw. Deutsch → Koreanisch).' },
  conjugation: { label: 'Verbkonjugation', instruction: 'Konjugiere das Verb in der verlangten Form.' },
  negation: { label: 'Verneinung 안 / 못', instruction: 'Verneine das Verb (Präsens, höflich).' },
  comparison: { label: 'Komparativ / Superlativ', instruction: 'Ergänze das fehlende Wort.' },
  questionWords: { label: 'Fragewörter', instruction: 'Ergänze das passende Fragewort.' },
  pronunciation: { label: 'Aussprache', instruction: 'Schreibe auf, wie das Wort tatsächlich ausgesprochen wird (in Hangul).' },
  errorSpotting: { label: 'Finde den Fehler', instruction: 'Tippe das fehlerhafte Wort an und schreibe die Korrektur.' },
}

export type ConjugationFormId = 'present' | 'formal' | 'honorific' | 'past'

export const CONJUGATION_FORM_LABELS: Record<ConjugationFormId, string> = {
  present: 'Präsens (höflich, -아요/-어요)',
  formal: 'Formell (-ㅂ니다/-습니다)',
  honorific: 'Honorativ (Präsens, höflich, -(으)세요)',
  past: 'Vergangenheit (höflich, -았/었어요)',
}

interface TaskBase {
  id: string
  topic: ExamTopic
  /** Woher die Aufgabe stammt: deterministisch/Reserve-Pool oder von der KI */
  source: 'offline' | 'ai'
}

/** Freie koreanische Antwort auf eine persönliche Frage (KI oder Selbstbewertung) */
export interface FreeKoTask extends TaskBase {
  kind: 'free-ko'
  q: string
  sample: string
}

export interface CopulaTask extends TaskBase {
  kind: 'copula'
  stem: string
  answer: '예요' | '이에요'
}

export interface ParticleTask extends TaskBase {
  kind: 'particle'
  /** Text vor dem Nomen (Kontext) */
  before: string
  noun: string
  /** Text nach der Lücke */
  after: string
  /** Partikelfamilie, z. B. '이/가', '에서' oder '∅' */
  particle: string
  /** Hauptlösung ('Ø' = keine Partikel) */
  answer: string
  accepted: string[]
  hint?: string
  explain: string
}

export interface TranslateTask extends TaskBase {
  kind: 'translate'
  dir: 'ko-de' | 'de-ko'
  /** Aufgabentext (Koreanisch bei ko-de, Deutsch bei de-ko) */
  prompt: string
  /** Musterlösung */
  sample: string
  /** Weitere akzeptierte Lösungen, deterministisch prüfbar (nur de-ko) */
  alternatives: string[]
}

export interface ConjugationTask extends TaskBase {
  kind: 'conjugation'
  lemma: string
  de: string
  form: ConjugationFormId
  answer: string
  explain: string
}

export interface NegationTask extends TaskBase {
  kind: 'negation'
  lemma: string
  de: string
  neg: 'an' | 'mot'
  answer: string
  accepted: string[]
  explain: string
}

/** Lückensatz mit einem Wort (Komparativ/Superlativ, Fragewörter) */
export interface GapTask extends TaskBase {
  kind: 'gap'
  before: string
  after: string
  answer: string
  accepted: string[]
  de: string
}

export interface PronunciationTask extends TaskBase {
  kind: 'pronunciation'
  word: string
  answer: string
  rules: string[]
}

export interface ErrorTask extends TaskBase {
  kind: 'error'
  tokens: string[]
  errorIndex: number
  correction: string
  corrected: string
  de: string
  explanation: string[]
}

export type ExamTask =
  | FreeKoTask
  | CopulaTask
  | ParticleTask
  | TranslateTask
  | ConjugationTask
  | NegationTask
  | GapTask
  | PronunciationTask
  | ErrorTask

export type ExamTaskKind = ExamTask['kind']

/** Maximalpunktzahl je Aufgabe */
export function maxPointsOf(task: ExamTask): number {
  switch (task.kind) {
    case 'free-ko':
    case 'translate':
    case 'error':
      return 2
    default:
      return 1
  }
}

export interface ExamPaper {
  id: string
  createdAt: number
  profile: ExamProfileId
  title: string
  topics: ExamTopic[]
  durationMs: number
  tasks: ExamTask[]
  /** Wurden freie Aufgaben von der KI erstellt? */
  aiUsed: boolean
  /** Hinweis, falls die KI nicht verfügbar war (Offline-Reserve) */
  aiNote?: string
}

/** Antworten je Aufgaben-ID (Fehlersuche: `${index}|${korrektur}`) */
export type ExamAnswers = Record<string, string>

export interface NoteResult {
  /** Deutsche Notenanzeige mit Komma, z. B. "2,3" */
  note: string
  /** Numerischer Notenwert, z. B. 2.3 */
  grade: number
  /** Bestanden ab 50 % (Note <= 4,0) */
  passed: boolean
}

export type GradeMethod = 'deterministic' | 'ai' | 'self' | 'pending'

export interface TaskGrade {
  taskId: string
  topic: ExamTopic
  /** null = wartet auf Selbstbewertung */
  points: number | null
  max: number
  given: string
  expected: string
  feedback: string
  method: GradeMethod
}

export interface TopicScore {
  topic: ExamTopic
  points: number
  max: number
}

export interface ExamGradeResult extends NoteResult {
  items: TaskGrade[]
  totalPoints: number
  maxPoints: number
  percent: number
  /** Anzahl Aufgaben, die noch selbst bewertet werden müssen */
  pending: number
  /** Alle Aufgaben bewertet? Sonst ist die Note vorläufig (offene zählen 0 Punkte) */
  complete: boolean
  /** Hat die KI freie Antworten bewertet? */
  aiGraded: boolean
  aiError?: string
  byTopic: TopicScore[]
}

export interface ActiveExamState {
  paper: ExamPaper
  answers: ExamAnswers
  /** Markierte Aufgaben-IDs */
  flags: string[]
  startedAt: number
  durationMs: number
  currentIndex: number
}

export interface ExamAttempt {
  id: string
  profile: ExamProfileId
  title: string
  startedAt: number
  finishedAt: number
  paper: ExamPaper
  answers: ExamAnswers
  result: ExamGradeResult
}

/** Maximale Anzahl gespeicherter Klausur-Versuche im Verlauf */
export const MAX_EXAM_HISTORY = 20

export interface ExamVocabWord {
  korean: string
  german: string
}
