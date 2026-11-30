/**
 * Beugungs-Protokoll und der Beugungs-Ordner „Noch unsicher“.
 * Unabhängig vom Quiz-Protokoll: gilt je Wort und Form (z. B. 먹다 · Vergangenheit) und erscheint
 * nur im Beugungs-Trainer, nicht im Wörterbuch.
 */
import { LEARNED_DAYS } from './srs'
import { CONJUGATION_KEYS, type ConjugationKey, type WordItem } from '../types'

export interface ConjLogEntry {
  /** Wort-ID */
  w: string
  /** Beugungsform */
  f: ConjugationKey
  /** Zeitpunkt */
  t: number
  /** richtig ohne Hilfe */
  ok: boolean
}

/** So viele Beugungs-Antworten werden höchstens aufbewahrt */
export const CONJ_LOG_MAX = 3000

/** Kennung einer Aufgabe (Wort + Form) */
export const conjKey = (w: string, f: ConjugationKey) => `${w}|${f}`

const dayKey = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/** Wörter, die gebeugt werden (Verben und Adjektive) */
export const isConjugable = (w: WordItem) => w.wordType === 'verb' || w.wordType === 'adjective'

/**
 * „Noch unsicher“ (Beugung): Formen, die du im Beugungs-Test falsch hattest und seitdem noch nicht an
 * LEARNED_DAYS verschiedenen Tagen ohne Hilfe richtig hattest. Ein neuer Fehler setzt das Zählen zurück.
 * Ergebnis: Menge von `conjKey(wort, form)`.
 */
export function weakConjKeys(log: ConjLogEntry[], words: WordItem[]): Set<string> {
  const ids = new Set(words.map((w) => w.id))
  const sinceWrong = new Map<string, Set<string>>()
  for (const e of [...log].sort((a, b) => a.t - b.t)) {
    if (!ids.has(e.w)) continue
    const k = conjKey(e.w, e.f)
    if (!e.ok) sinceWrong.set(k, new Set())
    else sinceWrong.get(k)?.add(dayKey(e.t))
  }
  const out = new Set<string>()
  for (const [k, days] of sinceWrong) if (days.size < LEARNED_DAYS) out.add(k)
  return out
}

/** Protokolle zweier Geräte vereinigen: gleiche Antwort (Wort, Form, Zeitpunkt) nur einmal, nach Zeit sortiert */
export function mergeConjLogs(a: ConjLogEntry[], b: ConjLogEntry[], max = CONJ_LOG_MAX): ConjLogEntry[] {
  const map = new Map<string, ConjLogEntry>()
  // erst das andere Gerät, dann dieses: eine hier nachträglich korrigierte Bewertung gewinnt
  for (const e of [...b, ...a]) map.set(`${e.w}|${e.f}|${e.t}`, e)
  return [...map.values()].sort((x, y) => x.t - y.t).slice(-max)
}

/** Prüft ein geladenes Protokoll */
export function sanitizeConjLog(raw: unknown): ConjLogEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (e): e is ConjLogEntry =>
      !!e && typeof e.w === 'string' && CONJUGATION_KEYS.includes(e.f) && typeof e.t === 'number' && typeof e.ok === 'boolean',
  )
}
