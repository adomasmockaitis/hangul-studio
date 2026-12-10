import { isSeen } from '../seen'
import { activeOnly } from '../folders'
import { askable, cardOf, DIRS, gradeFrom, isDue, Rating, type AnswerInfo, type Dir, type Grade4 } from '../fsrs'
import { resolveSelection, SMART, SMART_MAX, SMART_NEW, smartPick, type Pick, type Selection } from '../selection'
import type { Folder, WordItem } from '../../types'

// =====================================================================
// Bewertungsregel (SPEC-v3 Abschnitt 3.4): Antippen max. 'good'
// =====================================================================

export type InputKind = 'write' | 'type' | 'tap' | 'choice'
export type VocabGradeName = 'again' | 'hard' | 'good' | 'easy'

export function gradeToName(grade: Grade4): VocabGradeName {
  if (grade === Rating.Again) return 'again'
  if (grade === Rating.Hard) return 'hard'
  if (grade === Rating.Good) return 'good'
  return 'easy'
}

export function nameToGrade(name: VocabGradeName): Grade4 {
  if (name === 'again') return Rating.Again
  if (name === 'hard') return Rating.Hard
  if (name === 'good') return Rating.Good
  return Rating.Easy
}

/**
 * Reine Antippen-/Multiple-Choice-Antworten dürfen im FSRS maximal `Rating.Good` (3)
 * bekommen – niemals `Rating.Easy` (4). Aktives Schreiben/Tippen darf `Rating.Easy`.
 */
export function capGradeForInput(grade: Grade4, inputKind: InputKind): Grade4 {
  if ((inputKind === 'tap' || inputKind === 'choice') && grade > Rating.Good) {
    return Rating.Good
  }
  return grade
}

export function gradeVocabAnswer(
  info: Omit<AnswerInfo, 'easyFormat'> & { inputKind: InputKind },
): Grade4 {
  const isTapOrChoice = info.inputKind === 'tap' || info.inputKind === 'choice'
  const raw = gradeFrom({ ...info, easyFormat: isTapOrChoice })
  return capGradeForInput(raw, info.inputKind)
}

// =====================================================================
// Sitzungsaufbau (FSRS fällige Wörter & neue Wörter aus aktiven Ordnern)
// =====================================================================

export type VocabSessionMode = 'due' | 'new' | 'mixed' | 'all'

export interface VocabSessionOptions {
  selection?: Selection
  mode?: VocabSessionMode
  dir?: Dir | 'both'
  limit?: number
  maxNew?: number
  now?: number
  weakIds?: Set<string>
}

export interface VocabSession {
  picks: Pick[]
  dueCount: number
  newCount: number
  totalPool: number
}

/** Ein Wort ist neu, solange noch keine FSRS-Karte (weder deko noch kode) existiert. */
export function isWordNew(word: WordItem): boolean {
  return !cardOf(word, 'deko') && !cardOf(word, 'kode')
}

export function isWordIntroduced(word: WordItem): boolean {
  return !isWordNew(word)
}

function defaultDir(dir: Dir | 'both'): Dir {
  return dir === 'both' ? 'deko' : dir
}

/**
 * Baut eine Vokabelsitzung auf Basis von `selection.ts` und FSRS.
 * Im Smart-Modus werden automatisch nur aktive (nicht pausierte) Ordner berücksichtigt.
 */
export function buildVocabSession(
  words: WordItem[],
  folders: Folder[],
  opts: VocabSessionOptions = {},
): VocabSession {
  const selection = opts.selection ?? SMART
  const mode = opts.mode ?? 'mixed'
  const dir = opts.dir ?? 'both'
  const limit = opts.limit ?? SMART_MAX
  const maxNew = opts.maxNew ?? SMART_NEW
  const now = opts.now ?? Date.now()
  const weakIds = opts.weakIds ?? new Set<string>()

  const fullPool =
    selection.mode === 'smart'
      ? activeOnly(words, folders).filter(askable)
      : resolveSelection(selection, words, folders, weakIds).filter(askable)
  // Gesehen-Regel: abgefragt werden nur gesehene Wörter; ungesehene nur über „Neue Wörter lernen“
  const pool = mode === 'new' ? fullPool : fullPool.filter(isSeen)

  const dueCount = fullPool.filter((w) => !isWordNew(w) && isDue(w, now)).length
  const newCount = fullPool.filter((w) => !isSeen(w)).length

  if (mode === 'new') {
    const fresh = pool
      .filter((w) => !isSeen(w))
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, limit)
      .map<Pick>((word) => ({ word, dir: defaultDir(dir), reason: 'new' }))
    return { picks: fresh, dueCount, newCount, totalPool: pool.length }
  }

  if (mode === 'due') {
    const picks = smartPick(pool, dir, limit, now, 0)
    return { picks, dueCount, newCount, totalPool: pool.length }
  }

  if (mode === 'all') {
    const smart = smartPick(pool, dir, Infinity, now, Infinity)
    const seen = new Set(smart.map((p) => p.word.id))
    const rest = pool
      .filter((w) => !seen.has(w.id))
      .map<Pick>((word) => ({ word, dir: defaultDir(dir) }))
    return {
      picks: [...smart, ...rest].slice(0, limit),
      dueCount,
      newCount,
      totalPool: pool.length,
    }
  }

  // 'mixed': fällige/wichtige Wörter + bis zu `maxNew` neue Wörter
  const picks = smartPick(pool, dir, limit, now, maxNew)
  return { picks, dueCount, newCount, totalPool: pool.length }
}

/** Kennzahlen für Hub-Karten und Filter-Vorschau */
export function countSelectionStats(
  words: WordItem[],
  folders: Folder[],
  selection: Selection = SMART,
  weakIds: Set<string> = new Set(),
  now = Date.now(),
): { total: number; due: number; fresh: number } {
  const pool =
    selection.mode === 'smart'
      ? activeOnly(words, folders).filter(askable)
      : resolveSelection(selection, words, folders, weakIds).filter(askable)
  let due = 0
  let fresh = 0
  for (const w of pool) {
    if (!isSeen(w)) fresh++
    else if (!isWordNew(w) && isDue(w, now)) due++
  }
  return { total: pool.length, due, fresh }
}

// =====================================================================
// 3-Stufen-Mikroschleife (SPEC-v3 Abschnitt 4.1: Progressive Retrieval)
// =====================================================================

export type MicroLoopStage = 'intro' | 'recall' | 'context'
export const MICRO_LOOP_STAGES: readonly MicroLoopStage[] = ['intro', 'recall', 'context']

export interface MicroLoopWordState {
  wordId: string
  stage: MicroLoopStage
  completedStages: MicroLoopStage[]
  /** Erst true, nachdem alle 3 Stufen (intro → recall → context) bestanden wurden */
  introduced: boolean
  mistakes: number
}

export interface MicroLoopSession {
  words: WordItem[]
  states: Record<string, MicroLoopWordState>
  queue: string[]
  currentIndex: number
}

export function createMicroLoop(words: WordItem[]): MicroLoopSession {
  const unique: WordItem[] = []
  const seen = new Set<string>()
  for (const w of words) {
    if (!seen.has(w.id)) {
      seen.add(w.id)
      unique.push(w)
    }
  }

  const states: Record<string, MicroLoopWordState> = {}
  const queue: string[] = []
  for (const w of unique) {
    queue.push(w.id)
    states[w.id] = {
      wordId: w.id,
      stage: 'intro',
      completedStages: [],
      introduced: false,
      mistakes: 0,
    }
  }
  return { words: unique, states, queue, currentIndex: 0 }
}

export function currentMicroLoopStep(session: MicroLoopSession): {
  word: WordItem
  state: MicroLoopWordState
  stage: MicroLoopStage
  stageNumber: 1 | 2 | 3
} | null {
  if (session.currentIndex >= session.queue.length) return null
  const wordId = session.queue[session.currentIndex]
  const word = session.words.find((w) => w.id === wordId)
  const state = session.states[wordId]
  if (!word || !state) return null
  const stageNumber = (MICRO_LOOP_STAGES.indexOf(state.stage) + 1) as 1 | 2 | 3
  return { word, state, stage: state.stage, stageNumber }
}

/**
 * Verarbeitet das Ergebnis des aktuellen Schritts in der 3-Stufen-Mikroschleife:
 * - Bei `correct === false`: bleibt auf derselben Stufe und zählt `mistakes`.
 * - Bei `correct === true`:
 *   - `intro` → `recall`
 *   - `recall` → `context`
 *   - `context` → Wort gilt jetzt als `introduced: true`, weiter zum nächsten Wort.
 */
export function advanceMicroLoop(
  session: MicroLoopSession,
  correct: boolean,
): {
  session: MicroLoopSession
  wordIntroduced: boolean
  completedWordId?: string
  nextStage: MicroLoopStage | 'done'
} {
  const cur = currentMicroLoopStep(session)
  if (!cur) {
    return { session, wordIntroduced: false, nextStage: 'done' }
  }

  const { state } = cur
  if (!correct) {
    const nextState: MicroLoopWordState = {
      ...state,
      mistakes: state.mistakes + 1,
    }
    return {
      session: {
        ...session,
        states: { ...session.states, [state.wordId]: nextState },
      },
      wordIntroduced: false,
      nextStage: state.stage,
    }
  }

  const completedStages = state.completedStages.includes(state.stage)
    ? state.completedStages
    : [...state.completedStages, state.stage]

  if (state.stage === 'intro' || state.stage === 'recall') {
    const nextStage: MicroLoopStage = state.stage === 'intro' ? 'recall' : 'context'
    const nextState: MicroLoopWordState = {
      ...state,
      stage: nextStage,
      completedStages,
    }
    return {
      session: {
        ...session,
        states: { ...session.states, [state.wordId]: nextState },
      },
      wordIntroduced: false,
      nextStage,
    }
  }

  // Stufe 'context' abgeschlossen → erst jetzt gilt das Wort als eingeführt!
  const finishedState: MicroLoopWordState = {
    ...state,
    completedStages,
    introduced: true,
  }
  const nextIndex = session.currentIndex + 1
  const nextSession: MicroLoopSession = {
    ...session,
    currentIndex: nextIndex,
    states: { ...session.states, [state.wordId]: finishedState },
  }
  const nextCur = currentMicroLoopStep(nextSession)
  return {
    session: nextSession,
    wordIntroduced: true,
    completedWordId: state.wordId,
    nextStage: nextCur ? nextCur.stage : 'done',
  }
}

export function microLoopProgress(session: MicroLoopSession): {
  completedSteps: number
  totalSteps: number
  introducedCount: number
  totalWords: number
  ratio: number
} {
  const totalWords = session.words.length
  const totalSteps = totalWords * MICRO_LOOP_STAGES.length
  let completedSteps = 0
  let introducedCount = 0
  for (const id of session.queue) {
    const st = session.states[id]
    if (!st) continue
    completedSteps += st.completedStages.length
    if (st.introduced) introducedCount++
  }
  return {
    completedSteps,
    totalSteps,
    introducedCount,
    totalWords,
    ratio: totalSteps > 0 ? completedSteps / totalSteps : 0,
  }
}

/** Erstbewertung beim Übergang in reguläres FSRS nach der 3-Stufen-Einführung */
export function gradeForIntroducedWord(mistakes: number): Grade4 {
  return mistakes === 0 ? Rating.Good : Rating.Hard
}

// =====================================================================
// Deutscher Antwortvergleich & Multiple-Choice-Optionen
// =====================================================================

function normGerman(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/\(.*?\)/g, '')
    .replace(/[.,!?;:"'()]/g, '')
    .replace(/^(der|die|das|ein|eine|zu|to)\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function levenshtein(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
  }
  return d[a.length][b.length]
}

/** Toleranter Vergleich deutscher Antworten (Artikel, Klammern, 1 Tippfehler ab 6 Zeichen). */
export function matchesGerman(input: string, german: string): boolean {
  const x = normGerman(input)
  if (!x) return false
  const variants = [german, ...german.split(/[,;/]/)]
    .map(normGerman)
    .filter((v) => v.length >= 3 || v === normGerman(german))
  return variants.some((v) => v === x || (v.length >= 6 && x.length >= 6 && levenshtein(v, x) <= 1))
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * Erzeugt eindeutige Multiple-Choice-Antworten auf Deutsch inklusive des Zielworts.
 */
export function buildGermanChoices(word: WordItem, pool: WordItem[], count = 4): string[] {
  const target = word.german.trim()
  const sameType = pool.filter(
    (w) => w.id !== word.id && w.wordType === word.wordType && w.german.trim() && w.german.trim() !== target,
  )
  const otherType = pool.filter(
    (w) => w.id !== word.id && w.wordType !== word.wordType && w.german.trim() && w.german.trim() !== target,
  )
  const distractors: string[] = []
  for (const w of [...shuffle(sameType), ...shuffle(otherType)]) {
    const g = w.german.trim()
    if (!distractors.includes(g)) distractors.push(g)
    if (distractors.length >= Math.max(0, count - 1)) break
  }
  return shuffle([target, ...distractors])
}

export { DIRS }
