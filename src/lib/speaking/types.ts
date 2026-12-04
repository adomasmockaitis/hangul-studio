/** Gemeinsame Typen des Sprechen-Studios (Live-Call und Push-to-Talk). */

export type CallMode = 'live' | 'ptt'

export type CallState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended'

/** Ein Gesprächszug; `text` ist immer der bisher gesammelte Gesamttext des Zuges. */
export interface TranscriptEvent {
  /** Laufende Nummer des Zuges (Upsert-Schlüssel in der Oberfläche) */
  id: number
  role: 'user' | 'model'
  text: string
  /** false = Zwischenstand, true = Zug abgeschlossen */
  final: boolean
  /** Deutsche Übersetzung (nur Push-to-Talk liefert sie direkt mit) */
  de?: string
}

export interface Turn {
  id: number
  role: 'user' | 'model'
  text: string
  de?: string
  final: boolean
}

export interface LevelEvent {
  /** Mikrofon-Pegel 0…1 */
  user: number
  /** Pegel der Antwort-Wiedergabe 0…1 */
  model: number
}

export interface CallEvents {
  transcript: TranscriptEvent
  state: CallState
  level: LevelEvent
  error: string
}

/** Gemeinsame Schnittstelle von LiveClient und PttClient */
export interface CallClient {
  readonly mode: CallMode
  on<K extends keyof CallEvents>(event: K, handler: (value: CallEvents[K]) => void): () => void
  start(): Promise<void>
  stop(): void
  setMuted(muted: boolean): void
  setSlow(slow: boolean): void
}

/** Fügt einen Transcript-Event in eine Zugliste ein (Upsert nach id, Reihenfolge bleibt stabil). */
export function upsertTurn(turns: readonly Turn[], ev: TranscriptEvent): Turn[] {
  const turn: Turn = { id: ev.id, role: ev.role, text: ev.text, final: ev.final, ...(ev.de ? { de: ev.de } : {}) }
  const i = turns.findIndex((t) => t.id === ev.id && t.role === ev.role)
  if (i < 0) return [...turns, turn]
  const next = turns.slice()
  next[i] = { ...next[i], ...turn }
  return next
}
