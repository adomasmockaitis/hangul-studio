/**
 * Reine Logik für den 14-Wochen-A1-Kurs-Pfad (Module 0–9), Mastery-Ringe,
 * Schnelltests („Ich kann das schon“) und Boss-Duelle.
 * Keine React-Abhängigkeit, alle Zustands-Updates sind unveränderlich (immutable).
 */
import {
  CURRICULUM_MODULES,
  MASTERY_RULES,
  type CurriculumModule,
  type QuickTestQuestion,
} from '../data/curriculumModules'
import {
  MODULE_STATUS_RANK,
  type CheckpointResult,
  type CurriculumState,
  type ModuleProgress,
  type ModuleStatus,
} from '../types'

/** Maximale Anzahl gespeicherter Ergebnisse je Modul (entspricht types.ts / mergeV3.ts). */
export const MAX_MODULE_RESULTS = 10

/** Einzelantwort im „Ich kann das schon“-Schnelltest. */
export type QuickTestAnswer =
  | { questionId: string; type: 'choice'; selectedIndex: number | null }
  | { questionId: string; type: 'write'; text: string }

/** Auswertung einer einzelnen Schnelltest-Frage. */
export interface QuickTestQuestionOutcome {
  questionId: string
  type: 'choice' | 'write'
  correct: boolean
  /** true nur bei echtem aktivem Output (write-Antwort mit Text), niemals bei choice. */
  activeOutput: boolean
  expected: string
  given: string
}

/** Gesamtauswertung eines Schnelltests. */
export interface QuickTestEvaluation {
  score: number
  total: number
  ratio: number
  /** true ab ≥ 80 % (SPEC 6.2: direktes Gold-Abzeichen). */
  passedGold: boolean
  /** true, sobald mindestens eine Schreibfrage aktiv beantwortet wurde (choice zählt nicht). */
  activeOutput: boolean
  outcomes: QuickTestQuestionOutcome[]
}

/** Zusammenfassung des Modul-Lernstands für Übersichten und Dashboard. */
export interface ModuleMasterySummary {
  total: number
  gold: number
  silver: number
  bronze: number
  inProgress: number
  newCount: number
  /** Gewichteter Gesamtfortschritt 0..1 über alle Module. */
  progressRatio: number
}

/** Gibt den höheren von zwei Modulstati zurück – Abzeichen gehen nie verloren. */
export function higherStatus(a: ModuleStatus, b: ModuleStatus): ModuleStatus {
  return MODULE_STATUS_RANK[a] >= MODULE_STATUS_RANK[b] ? a : b
}

/** Liest den aktuellen Status eines Moduls (Standard: 'new'). */
export function getModuleStatus(state: CurriculumState, moduleId: string): ModuleStatus {
  return state.modules[moduleId]?.status ?? 'new'
}

/** Wandelt einen Modulstatus in einen Prozentwert (0–100) für den Mastery-Ring um. */
export function statusToProgress(status: ModuleStatus): number {
  switch (status) {
    case 'new':
      return 0
    case 'in_progress':
      return 20
    case 'bronze':
      return 40
    case 'silver':
      return 75
    case 'gold':
      return 100
  }
}

/** Deutsche Beschriftung für den Modulstatus. */
export function statusLabel(status: ModuleStatus): string {
  switch (status) {
    case 'new':
      return 'Neu'
    case 'in_progress':
      return 'Begonnen'
    case 'bronze':
      return 'Bronze'
    case 'silver':
      return 'Silber'
    case 'gold':
      return 'Gold'
  }
}

/** Normalisiert koreanische Texteingaben für den toleranten Vergleich (Trim, NFC, Leerzeichen). */
export function normalizeKoreanAnswer(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim()
}

/** Prüft, ob eine schriftliche Antwort einer der akzeptierten Lösungen entspricht. */
export function isWriteAnswerCorrect(input: string, acceptedAnswers: readonly string[]): boolean {
  const norm = normalizeKoreanAnswer(input)
  if (!norm) return false
  return acceptedAnswers.some((accepted) => normalizeKoreanAnswer(accepted) === norm)
}

/**
 * Wertet einen Schnelltest deterministisch aus.
 * - `choice`-Antworten zählen NICHT als aktiver Output (`activeOutput: false`).
 * - `write`-Antworten mit nicht-leerem Text zählen als aktiver Output.
 * - `passedGold` wird gemäß SPEC 6.2 ab ≥ 80 % erreicht.
 */
export function evaluateQuickTest(
  questions: readonly QuickTestQuestion[],
  answers: readonly QuickTestAnswer[],
): QuickTestEvaluation {
  const byId = new Map<string, QuickTestAnswer>()
  for (const ans of answers) byId.set(ans.questionId, ans)

  const outcomes: QuickTestQuestionOutcome[] = questions.map((q) => {
    const ans = byId.get(q.id)
    if (q.type === 'choice') {
      const selected = ans && ans.type === 'choice' ? ans.selectedIndex : null
      const correct = selected !== null && selected === q.correctIndex
      const given = selected !== null && q.options[selected] !== undefined ? q.options[selected] : ''
      return {
        questionId: q.id,
        type: 'choice',
        correct,
        activeOutput: false,
        expected: q.options[q.correctIndex] ?? '',
        given,
      }
    }

    const rawText = ans && ans.type === 'write' ? ans.text : ''
    const given = normalizeKoreanAnswer(rawText)
    const correct = isWriteAnswerCorrect(given, q.acceptedAnswers)
    return {
      questionId: q.id,
      type: 'write',
      correct,
      activeOutput: given.length > 0,
      expected: q.acceptedAnswers[0] ?? '',
      given,
    }
  })

  const total = questions.length
  const score = outcomes.filter((o) => o.correct).length
  const ratio = total > 0 ? score / total : 0
  const activeOutput = outcomes.some((o) => o.activeOutput)
  const passedGold = total > 0 && ratio >= MASTERY_RULES.goldQuickTestThreshold

  return {
    score,
    total,
    ratio,
    passedGold,
    activeOutput,
    outcomes,
  }
}

/**
 * Berechnet den neuen Modulstatus aus einem Ergebnis, ohne jemals zurückzustufen.
 * - Checkpoint: ≥ 75 % UND `activeOutput === true` → Gold; ohne aktiven Output maximal Silber (SPEC 3.4).
 * - Schnelltest: ≥ 80 % → direkt Gold (SPEC 6.2); darunter mindestens `in_progress`.
 * - Boss-Duell: stuft ein Modul nicht zurück (mindestens `in_progress`).
 */
export function computeStatusFromResult(current: ModuleStatus, result: CheckpointResult): ModuleStatus {
  const ratio = result.total > 0 ? result.score / result.total : 0

  if (result.kind === 'quicktest') {
    const candidate: ModuleStatus = ratio >= MASTERY_RULES.goldQuickTestThreshold ? 'gold' : 'in_progress'
    return higherStatus(current, candidate)
  }

  if (result.kind === 'checkpoint') {
    if (ratio >= MASTERY_RULES.goldCheckpointThreshold) {
      const canAwardGold = !MASTERY_RULES.checkpointRequiresActiveOutput || result.activeOutput
      return higherStatus(current, canAwardGold ? 'gold' : 'silver')
    }
    return higherStatus(current, 'in_progress')
  }

  return higherStatus(current, 'in_progress')
}

/**
 * Hebt den Status eines Moduls unveränderlich auf mindestens `target` an
 * (z. B. `bronze` nach Erklärung/Aufwärmen, `silver` nach Übungen).
 * Ein bereits höheres Abzeichen wird niemals herabgestuft.
 */
export function advanceModuleStatus(
  state: CurriculumState,
  moduleId: string,
  target: ModuleStatus,
  now = Date.now(),
): CurriculumState {
  const prev: ModuleProgress = state.modules[moduleId] ?? {
    status: 'new',
    updatedAt: 0,
    results: [],
  }
  const nextStatus = higherStatus(prev.status, target)
  const nextUpdatedAt = Math.max(prev.updatedAt, now)

  if (nextStatus === prev.status && state.modules[moduleId]) {
    return state
  }

  return {
    ...state,
    modules: {
      ...state.modules,
      [moduleId]: {
        status: nextStatus,
        updatedAt: nextUpdatedAt,
        results: [...prev.results],
      },
    },
  }
}

/**
 * Speichert ein Checkpoint-, Schnelltest- oder Boss-Ergebnis im Modul
 * und aktualisiert den Modulstatus (ohne Mutation, ohne Rückstufung).
 */
export function recordModuleResult(
  state: CurriculumState,
  moduleId: string,
  result: CheckpointResult,
): CurriculumState {
  const prev: ModuleProgress = state.modules[moduleId] ?? {
    status: 'new',
    updatedAt: 0,
    results: [],
  }
  const nextStatus = computeStatusFromResult(prev.status, result)
  const nextResults = [...prev.results, result].slice(-MAX_MODULE_RESULTS)

  return {
    ...state,
    modules: {
      ...state.modules,
      [moduleId]: {
        status: nextStatus,
        updatedAt: Math.max(prev.updatedAt, result.at),
        results: nextResults,
      },
    },
  }
}

/**
 * Übernimmt das Ergebnis eines Schnelltests („Ich kann das schon“) in den CurriculumState.
 */
export function recordQuickTestResult(
  state: CurriculumState,
  moduleId: string,
  evaluation: QuickTestEvaluation,
  now = Date.now(),
): CurriculumState {
  const result: CheckpointResult = {
    at: now,
    score: evaluation.score,
    total: evaluation.total,
    activeOutput: evaluation.activeOutput,
    kind: 'quicktest',
  }
  return recordModuleResult(state, moduleId, result)
}

/**
 * Speichert das Ergebnis eines Boss-Duells unveränderlich in `state.bosses`.
 * Ein bereits besseres Ergebnis (höhere Quote) bleibt erhalten.
 */
export function recordBossDuelResult(
  state: CurriculumState,
  bossId: string,
  score: number,
  total: number,
  now = Date.now(),
): CurriculumState {
  const safeTotal = Math.max(0, Math.floor(total))
  const safeScore = Math.max(0, Math.min(safeTotal, Math.floor(score)))
  const prev = state.bosses[bossId]

  const prevRatio = prev && prev.total > 0 ? prev.best / prev.total : -1
  const nextRatio = safeTotal > 0 ? safeScore / safeTotal : 0

  const nextEntry =
    prev && prevRatio > nextRatio
      ? { ...prev }
      : { best: safeScore, total: safeTotal, at: Math.max(prev?.at ?? 0, now) }

  return {
    ...state,
    bosses: {
      ...state.bosses,
      [bossId]: nextEntry,
    },
  }
}

/** Erstellt eine kompakte Mastery-Zusammenfassung über alle Kurs-Module. */
export function summarizeMastery(
  state: CurriculumState,
  modules: readonly CurriculumModule[] = CURRICULUM_MODULES,
): ModuleMasterySummary {
  let gold = 0
  let silver = 0
  let bronze = 0
  let inProgress = 0
  let newCount = 0
  let weighted = 0

  for (const mod of modules) {
    const status = getModuleStatus(state, mod.id)
    if (status === 'gold') gold++
    else if (status === 'silver') silver++
    else if (status === 'bronze') bronze++
    else if (status === 'in_progress') inProgress++
    else newCount++
    weighted += statusToProgress(status) / 100
  }

  return {
    total: modules.length,
    gold,
    silver,
    bronze,
    inProgress,
    newCount,
    progressRatio: modules.length > 0 ? weighted / modules.length : 0,
  }
}

/** Liefert das nächste noch nicht auf Gold abgeschlossene Modul (Fallback: letztes Modul). */
export function getNextRecommendedModule(
  state: CurriculumState,
  modules: readonly CurriculumModule[] = CURRICULUM_MODULES,
): CurriculumModule | undefined {
  if (modules.length === 0) return undefined
  return modules.find((m) => getModuleStatus(state, m.id) !== 'gold') ?? modules[modules.length - 1]
}
