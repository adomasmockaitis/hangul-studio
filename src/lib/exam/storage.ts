/**
 * Lokale Persistenz für die Klausur-Simulation über src/lib/storage.ts.
 * Schlüssel-Präfix: 'hangul-studio-v2:exam'
 */
import { getItem, removeItem, setItem } from '../storage'
import { MAX_EXAM_HISTORY, type ActiveExamState, type ExamAttempt } from './types'

export type ExamInputMode = 'keyboard' | 'write'

export const K_EXAM_CURRENT = 'hangul-studio-v2:exam:current'
export const K_EXAM_HISTORY = 'hangul-studio-v2:exam:history'
export const K_EXAM_INPUT_MODE = 'hangul-studio-v2:exam:input-mode'
export const EXAM_CHANGE_EVENT = 'hangul-studio-v2:exam-change'

function notifyExamChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EXAM_CHANGE_EVENT))
  }
}

export function loadActiveExam(): ActiveExamState | null {
  const raw = getItem<Partial<ActiveExamState> | null>(K_EXAM_CURRENT, null)
  if (!raw || typeof raw !== 'object' || !raw.paper || !raw.answers || typeof raw.startedAt !== 'number') {
    return null
  }
  if (!Array.isArray(raw.paper.tasks)) return null
  return {
    paper: raw.paper,
    answers: raw.answers,
    flags: Array.isArray(raw.flags) ? raw.flags.filter((x): x is string => typeof x === 'string') : [],
    startedAt: raw.startedAt,
    durationMs: typeof raw.durationMs === 'number' && raw.durationMs > 0 ? raw.durationMs : raw.paper.durationMs,
    currentIndex: typeof raw.currentIndex === 'number' && raw.currentIndex >= 0 ? raw.currentIndex : 0,
  }
}

export function saveActiveExam(state: ActiveExamState | null): void {
  if (state === null) removeItem(K_EXAM_CURRENT)
  else setItem(K_EXAM_CURRENT, state)
  notifyExamChange()
}

export function loadExamHistory(): ExamAttempt[] {
  const raw = getItem<unknown>(K_EXAM_HISTORY, [])
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (x): x is ExamAttempt =>
        !!x && typeof x === 'object' && typeof (x as ExamAttempt).id === 'string' && !!(x as ExamAttempt).paper && !!(x as ExamAttempt).result,
    )
    .slice(0, MAX_EXAM_HISTORY)
}

export function saveExamAttempt(attempt: ExamAttempt): ExamAttempt[] {
  const existing = loadExamHistory().filter((a) => a.id !== attempt.id)
  const next = [attempt, ...existing].slice(0, MAX_EXAM_HISTORY)
  setItem(K_EXAM_HISTORY, next)
  notifyExamChange()
  return next
}

export function updateExamAttempt(attempt: ExamAttempt): ExamAttempt[] {
  const list = loadExamHistory()
  const idx = list.findIndex((a) => a.id === attempt.id)
  const next = idx >= 0 ? list.map((a, i) => (i === idx ? attempt : a)) : [attempt, ...list].slice(0, MAX_EXAM_HISTORY)
  setItem(K_EXAM_HISTORY, next)
  notifyExamChange()
  return next
}

export function deleteExamAttempt(id: string): ExamAttempt[] {
  const next = loadExamHistory().filter((a) => a.id !== id)
  setItem(K_EXAM_HISTORY, next)
  notifyExamChange()
  return next
}

export function loadExamInputMode(): ExamInputMode {
  const v = getItem<string>(K_EXAM_INPUT_MODE, 'keyboard')
  return v === 'write' || v === 'keyboard' ? v : 'keyboard'
}

export function saveExamInputMode(mode: ExamInputMode): void {
  setItem(K_EXAM_INPUT_MODE, mode)
}

export function subscribeExamStorage(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined
  window.addEventListener(EXAM_CHANGE_EVENT, cb)
  return () => {
    window.removeEventListener(EXAM_CHANGE_EVENT, cb)
  }
}

/** Formatiert Millisekunden als mm:ss (z. B. 89:42) */
export function formatExamTimer(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000))
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
