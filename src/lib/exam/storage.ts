import {
  EXAM_DURATION_MS,
  MAX_EXAM_HISTORY,
  type ActiveExamState,
  type ExamAttempt,
  type ExamInputMode,
} from './types'

export const LS_EXAM_CURRENT = 'hs.exam.current'
export const LS_EXAM_HISTORY = 'hs.exam.history'
export const LS_EXAM_INPUT_MODE = 'hs.exam.inputMode'
export const EXAM_CHANGE_EVENT = 'hs:exam-change'

function notifyExamChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EXAM_CHANGE_EVENT))
  }
}

export function loadActiveExam(): ActiveExamState | null {
  try {
    const raw = localStorage.getItem(LS_EXAM_CURRENT)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ActiveExamState>
    if (!parsed || typeof parsed !== 'object' || !parsed.exam || !parsed.answers || typeof parsed.startedAt !== 'number') {
      return null
    }
    return {
      exam: parsed.exam,
      answers: {
        part1: Array.isArray(parsed.answers.part1) ? parsed.answers.part1 : [],
        part2: Array.isArray(parsed.answers.part2) ? parsed.answers.part2 : [],
        part3: Array.isArray(parsed.answers.part3) ? parsed.answers.part3 : [],
        part4: Array.isArray(parsed.answers.part4) ? parsed.answers.part4 : [],
      },
      flags: Array.isArray(parsed.flags) ? parsed.flags.filter((x): x is string => typeof x === 'string') : [],
      startedAt: parsed.startedAt,
      durationMs: typeof parsed.durationMs === 'number' && parsed.durationMs > 0 ? parsed.durationMs : EXAM_DURATION_MS,
      currentIndex: typeof parsed.currentIndex === 'number' && parsed.currentIndex >= 0 ? parsed.currentIndex : 0,
    }
  } catch {
    return null
  }
}

export function saveActiveExam(state: ActiveExamState | null): void {
  try {
    if (state === null) localStorage.removeItem(LS_EXAM_CURRENT)
    else localStorage.setItem(LS_EXAM_CURRENT, JSON.stringify(state))
  } catch {
    /* localStorage nicht verfügbar */
  }
  notifyExamChange()
}

export function loadExamHistory(): ExamAttempt[] {
  try {
    const raw = localStorage.getItem(LS_EXAM_HISTORY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x): x is ExamAttempt => !!x && typeof x === 'object' && typeof x.id === 'string' && !!x.exam && !!x.result)
      .slice(0, MAX_EXAM_HISTORY)
  } catch {
    return []
  }
}

export function saveExamAttempt(attempt: ExamAttempt): ExamAttempt[] {
  const existing = loadExamHistory().filter((a) => a.id !== attempt.id)
  const next = [attempt, ...existing].slice(0, MAX_EXAM_HISTORY)
  try {
    localStorage.setItem(LS_EXAM_HISTORY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  notifyExamChange()
  return next
}

export function updateExamAttempt(attempt: ExamAttempt): ExamAttempt[] {
  const list = loadExamHistory()
  const idx = list.findIndex((a) => a.id === attempt.id)
  const next = idx >= 0 ? list.map((a, i) => (i === idx ? attempt : a)) : [attempt, ...list].slice(0, MAX_EXAM_HISTORY)
  try {
    localStorage.setItem(LS_EXAM_HISTORY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  notifyExamChange()
  return next
}

export function loadExamInputMode(): ExamInputMode {
  try {
    const v = localStorage.getItem(LS_EXAM_INPUT_MODE)
    if (v === 'keyboard' || v === 'write') return v
  } catch {
    /* ignore */
  }
  return 'write'
}

export function saveExamInputMode(mode: ExamInputMode): void {
  try {
    localStorage.setItem(LS_EXAM_INPUT_MODE, mode)
  } catch {
    /* ignore */
  }
}

export function subscribeExamStorage(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  window.addEventListener(EXAM_CHANGE_EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EXAM_CHANGE_EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** Formatiert Millisekunden als mm:ss (z. B. 89:42) */
export function formatExamTimer(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
