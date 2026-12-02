import type { WordType } from '../../types'

/** Alle 17 Pflicht-Partikelformen im Kasten von Teil 3 */
export const REQUIRED_PARTICLE_FORMS = [
  '이', '가', '을', '를', '은', '는', '과', '와',
  '도', '만', '에게', '한테', '께', '하고', '의', '에', '에서',
] as const

export type ParticleForm = (typeof REQUIRED_PARTICLE_FORMS)[number]

/** Klausurdauer: 90 Minuten */
export const EXAM_DURATION_MS = 90 * 60 * 1000

/** Maximale Anzahl gespeicherter Klausur-Versuche im Verlauf */
export const MAX_EXAM_HISTORY = 20

export type ExamInputMode = 'write' | 'keyboard'

export interface ExamVocabWord {
  korean: string
  german: string
  wordType?: WordType
  folderId?: string
}

export interface ExamPart1Item {
  q: string
}

export interface ExamPart2Item {
  stem: string
  answer: '예요' | '이에요'
}

export interface ExamPart3Item {
  /** Koreanischer Satz mit {Lücke}-Markierungen (1–2 Lücken) */
  ko: string
  /** Akzeptierte Alternativen je Lücke (gleiche Länge wie Anzahl der Lücken) */
  accepted: string[][]
}

export interface ExamPart4Item {
  ko: string
  de: string
}

export interface ExamGlossaryItem {
  ko: string
  de: string
}

export interface ExamPaper {
  id: string
  createdAt: number
  part1: ExamPart1Item[]
  part2: ExamPart2Item[]
  part3: ExamPart3Item[]
  part4: ExamPart4Item[]
  glossary: ExamGlossaryItem[]
}

export interface ExamAnswers {
  part1: string[]
  part2: string[]
  part3: string[][]
  part4: string[]
}

export interface ExamValidation {
  /** Bereinigte (und bei fillUp !== false aufgefüllte) Klausur */
  exam: ExamPaper
  /** Pflicht-Partikelformen, die vor dem Auffüllen in Teil 3 gefehlt haben */
  missingForms: ParticleForm[]
  /** Anzahl verworfener Sätze aus Teil 3 (Grammatik oder fremder Wortschatz) */
  rejectedPart3: number
  /** Anzahl verworfener Sätze aus Teil 4 (Grammatik oder fremder Wortschatz) */
  rejectedPart4: number
  /** War der Entwurf bereits vor dem Auffüllen vollständig gültig? */
  valid: boolean
  /** Wurden fehlende Aufgaben/Partikelformen aus den Rückfall-Sätzen ergänzt? */
  filledUp: boolean
}

export interface NoteResult {
  /** Deutsche Notenanzeige mit Komma, z. B. "2,3" */
  note: string
  /** Numerischer Notenwert, z. B. 2.3 */
  grade: number
  /** Bestanden ab 50 % (Note <= 4,0) */
  passed: boolean
}

export interface SubjectiveItemGrade {
  points: 0 | 1 | 2
  maxPoints: 2
  given: string
  sample: string
  feedback: string
}

export interface Part2ItemGrade {
  points: 0 | 1
  maxPoints: 1
  stem: string
  given: string
  expected: '예요' | '이에요'
  ok: boolean
  feedback: string
}

export interface Part3GapGrade {
  given: string
  expected: string
  accepted: string[]
  ok: boolean
  usedAlt: boolean
  feedback: string
}

export interface Part3ItemGrade {
  ko: string
  points: number
  maxPoints: number
  gaps: Part3GapGrade[]
}

export interface ObjectiveGradeResult {
  part2: Part2ItemGrade[]
  part3: Part3ItemGrade[]
  part2Points: number
  part2Max: number
  part3Points: number
  part3Max: number
  points: number
  maxPoints: number
}

export interface AiExamGrades {
  part1: { points: 0 | 1 | 2; feedback: string; sample: string }[]
  part4: { points: 0 | 1 | 2; feedback: string; sample: string }[]
  /** Zweitprüfung von Teil-3-Lücken, die von der Musterlösung abweichen (id = „Satz.Lücke“, 0-basiert) */
  part3?: { id: string; ok: boolean; feedback: string }[]
}

/** Teil-3-Antwort, die von der Musterlösung abweicht und von Gemini nachgeprüft wird */
export interface Part3Dispute {
  id: string
  sentence: string
  given: string
  expected: string
}

export interface ExamGradeResult {
  /** Wurden Teil 1 und Teil 4 erfolgreich durch Gemini bewertet? */
  aiGraded: boolean
  aiError?: string
  part1: SubjectiveItemGrade[] | null
  part2: Part2ItemGrade[]
  part3: Part3ItemGrade[]
  part4: SubjectiveItemGrade[] | null
  part1Points: number
  part1Max: number
  part2Points: number
  part2Max: number
  part3Points: number
  part3Max: number
  part4Points: number
  part4Max: number
  totalPoints: number
  maxPoints: number
  percent: number
  note: string
  grade: number
  passed: boolean
}

export interface ActiveExamState {
  exam: ExamPaper
  answers: ExamAnswers
  /** Markierte Aufgaben-Schlüssel, z. B. "1.1", "3.14" */
  flags: string[]
  startedAt: number
  durationMs: number
  currentIndex: number
}

export interface ExamAttempt {
  id: string
  startedAt: number
  finishedAt: number
  exam: ExamPaper
  answers: ExamAnswers
  result: ExamGradeResult
}
