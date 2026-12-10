export type WordType = 'verb' | 'adjective' | 'noun' | 'other'
export type SentenceInput = 'band' | 'word' | 'syllable'

export type ConjugationKey = 'presentPolite' | 'presentFormal' | 'pastPolite' | 'futurePolite'

export interface Conjugations {
  presentPolite?: string
  presentFormal?: string
  pastPolite?: string
  futurePolite?: string
}

export interface WordStats {
  correctCount: number
  wrongCount: number
  lastReviewed: number | null
  streak: number
  easeFactor: number
}

export interface WordItem {
  id: string
  korean: string
  german: string
  pronunciation?: string
  wordType: WordType
  tags: string[]
  createdAt: number
  conjugations?: Conjugations
  stats: WordStats
  /** Zeitpunkt der letzten Änderung (für den Geräte-Abgleich) */
  updatedAt?: number
  /** Ordner, in dem das Wort liegt (fehlt = „Ohne Ordner“) */
  folderId?: string
  /** Eigene Notiz (Eselsbrücke o. ä.) */
  note?: string
  /** Übersetzung automatisch ergänzt – bitte prüfen (verschwindet beim Bearbeiten) */
  needsReview?: boolean
  /** Bis zu zwei Beispielsätze */
  examples?: Example[]
  /** FSRS-Wiederholungsplanung je Richtung (deko = Deutsch→Koreanisch, kode = Koreanisch→Deutsch) */
  srs?: { deko?: import('./lib/fsrs').SrsCard; kode?: import('./lib/fsrs').SrsCard }
  /** Von Hand als „schon gesehen“ markiert (zählt wie einmal gelernt, siehe lib/seen.ts) */
  seenAt?: number
}

/** Beispielsatz zu einem Wort */
export interface Example {
  ko: string
  de: string
  /** Woher der Satz kommt: KI, selbst eingetragen oder aus der Satz-Datenbank */
  source: 'ai' | 'user' | 'pool'
}

export const MAX_EXAMPLES = 2

/** Ordner für Wörter, bis zu 3 Ebenen tief (parentId = null: oberste Ebene) */
export interface Folder {
  id: string
  name: string
  parentId: string | null
  /** Gerade nicht aktiv lernen: Smart-Modus lässt die Wörter (auch in Unterordnern) aus */
  paused?: boolean
  createdAt: number
  updatedAt: number
}

export const MAX_FOLDER_DEPTH = 3

export type ThemeMode = 'light' | 'dark' | 'system'
export type CanvasBackground = 'blank' | 'grid' | 'lined' | 'hangul'
export type CheckMethod = 'inputtools' | 'gemini' | 'manual'
export interface CheckStep {
  method: CheckMethod
  enabled: boolean
}
export type StrokeStyleMode = 'numbers' | 'animation'
/** Was beim Vorlesen eines Worts gesprochen wird */
export type SpeechMode = 'both' | 'ko' | 'de'

export interface Settings {
  geminiApiKey: string
  /** Zeitlimit für die Gemini-Handschriftprüfung, danach Wechsel zur nächsten Methode */
  geminiTimeoutSec: number
  theme: ThemeMode
  canvasBackground: CanvasBackground
  /** Reihenfolge der Handschrift-Prüfung; erster aktiver Schritt wird zuerst versucht */
  checkOrder: CheckStep[]
  showTemplate: boolean
  /** Gemini gibt Tipps, wenn die Schrift richtig, aber unsauber ist */
  writingTips: boolean
  /** Tipp ab dieser Schriftnote abwärts (2 = nur sehr unsauber, 4 = streng) */
  tipThreshold: number
  /** Nach einem Input-Tools-Ausweichfall im Hintergrund per Gemini nachprüfen und als Trainingsdaten speichern */
  autoLabel: boolean
  showStrokeOrder: boolean
  strokeOrderStyle: StrokeStyleMode
  autoSpeak: boolean
  /** Vorlesen: Koreanisch + Deutsch, nur Koreanisch oder nur Deutsch */
  speechMode: SpeechMode
  /** Stimme für Wörter: natürliche Gemini-Stimme (mit Key) oder Systemstimme */
  voiceSource: 'gemini' | 'system'
  geminiVoice: string
  /** Langsam anhören: eigene langsame Gemini-Aufnahme oder die normale mit 75 % Tempo */
  slowMode: 'gemini' | 'stretch'
  /** Gewählte Systemstimmen (Name; leer = automatisch die beste). Nur auf diesem Gerät. */
  systemVoiceKo: string
  systemVoiceDe: string
  /** Fehlende Beispielsätze beim Lernen automatisch von Gemini erzeugen lassen (nur mit API-Key) */
  autoExamples: boolean
  /** Partikel-Trainer: KI darf neue Wörter in Übungssätze einbauen */
  particleNewWords: boolean
  /** Ganze Sätze von Hand schreiben: mitwanderndes Schreibband, Wort für Wort oder Silbe für Silbe */
  sentenceInput: SentenceInput
  /** Schreibhand: Werkzeuge und Prüfen-Knopf liegen auf der anderen Seite, damit die Hand nichts antippt */
  handedness: 'right' | 'left'
  /** Nach dem Prüfen ein freies Schreibfeld, um das Wort ein paar Mal nachzuschreiben (ohne Prüfung) */
  practiceWriting: boolean
  /** „App mitverbessern“: Fehlerfälle der Erkennung ohne Nutzerbezug senden (nur mit Konto) */
  contribute: boolean
  /** Dezente Klänge bei richtig/falsch usw. */
  soundEffects: boolean
  soundVolume: number
  activeConjugations: ConjugationKey[]
  strokeWidth: number
  // ---------- neu in v2 (SPEC-v3) ----------
  /** Layout der physischen Tastatur für die virtuelle 2-Set-Tastatur */
  keyboardLayout: KeyboardLayout
  /** „Nur Stift“: Zeichenfeld reagiert nur auf pointerType === 'pen' (Maus bleibt erlaubt) */
  penOnlyMode: boolean
  /** Opt-in: Gemini-API-Key im geschützten Konto-Dokument speichern – bleibt auf dem Gerät */
  syncApiKeyInAccount: boolean
  /** Romanisierung im Reader-Popover zeigen */
  showRomanization: boolean
  /** Papier-Tint im Geschichten-Reader */
  readerTint: boolean
  /** Zeitpunkt der letzten Änderung der (synchronisierten) Einstellungen */
  settingsUpdatedAt?: number
}

/** date (YYYY-MM-DD) -> Anzahl geprüfter Karten */
export type Activity = Record<string, number>

export interface BackupFile {
  app: 'hangul-studio'
  /** 1 = v1-Sicherung, 3 = v2-App (SPEC-v3) mit zusätzlichen Lernständen */
  version: 1 | 3
  exportedAt: string
  words: WordItem[]
  settings: Partial<Settings>
  activity: Activity
  /** Ab Version 2 der App: Ordner (ältere Sicherungen haben keine) */
  folders?: Folder[]
  /** Partikel-Trainer: Fortschritt und KI-Sätze */
  particles?: unknown
  /** Ab v2-App: weitere Protokolle und Lernstände (alle optional) */
  reviewLog?: unknown
  conjLog?: unknown
  deleted?: Record<string, number>
  deletedFolders?: Record<string, number>
  curriculum?: CurriculumState
  hangul?: HangulProgress
  stories?: StoryProgress
  speaking?: SpeakingState
  sentenceHistory?: SentenceHistory
}

// =====================================================================
// v3-Erweiterungen (additiv, alle optional im SyncPayload)
// =====================================================================

export type KeyboardLayout = 'de' | 'en'

/** Modulstatus im Kurs-Pfad (Mastery-Ringe) */
export type ModuleStatus = 'new' | 'in_progress' | 'bronze' | 'silver' | 'gold'
export const MODULE_STATUS_RANK: Record<ModuleStatus, number> = { new: 0, in_progress: 1, bronze: 2, silver: 3, gold: 4 }

export interface CheckpointResult {
  /** Zeitpunkt (logische Uhr) */
  at: number
  score: number
  total: number
  /** true, wenn aktiver Output (Schreiben/Tippen) enthalten war – nötig für Gold */
  activeOutput: boolean
  kind: 'checkpoint' | 'quicktest' | 'boss'
}

export interface ModuleProgress {
  status: ModuleStatus
  updatedAt: number
  /** Die letzten Ergebnisse (max. 10) */
  results: CheckpointResult[]
}

export interface CurriculumState {
  /** Schlüssel: Modul-ID ('m0' … 'm9') */
  modules: Record<string, ModuleProgress>
  /** Boss-Duelle: ID → bestes Ergebnis */
  bosses: Record<string, { best: number; total: number; at: number }>
}

/** Ein Lernelement der Hangul-Werkstatt, Schlüssel z. B. 'jamo:ㄱ', 'block:KVK', 'batchim:ㄺ', 'rule:liaison' */
export interface HangulItemProgress {
  right: number
  wrong: number
  last: number
  /** 0 = neu, 1 = gesehen, 2 = geübt, 3 = sicher */
  level: 0 | 1 | 2 | 3
  updatedAt: number
}

export interface HangulProgress {
  items: Record<string, HangulItemProgress>
}

export interface StoryCompletion {
  at: number
  quizScore: number
  quizTotal: number
}

/** Von der KI erzeugte Geschichte (Inhalt bleibt opak, Schema folgt in Phase 6) */
export interface SavedAiStory {
  id: string
  createdAt: number
  updatedAt: number
  title: string
  level: 1 | 2 | 3
  /** Geschichte im Token-Schema (JSON) */
  data: unknown
}

export const MAX_AI_STORIES = 50

export interface StoryProgress {
  completed: Record<string, StoryCompletion>
  aiStories: SavedAiStory[]
  /** Gelöschte KI-Geschichten (ID → Zeitpunkt) */
  deletedAiStories: Record<string, number>
  /** Freigeschaltete Muster/Regeln der Lernbibliothek (ID → Zeitpunkt) */
  unlocked: Record<string, number>
}

export type PronunciationRating = 'clear' | 'almost' | 'unclear'

export interface SpeakingState {
  /** Szenario-ID → Anzahl Calls, letzter Call */
  scenarios: Record<string, { count: number; lastAt: number }>
  /** Übungs-Schlüssel → letzte Aussprache-Auswertung (keine Roh-Audiodaten!) */
  pronunciation: Record<string, { attempts: number; last: PronunciationRating; lastAt: number }>
}

/** Satz-Hash → zuletzt gesehen / zuletzt richtig gelöst (für den harten 48-h-Cooldown) */
export type SentenceHistory = Record<string, { seen: number; correct?: number }>
export const SENTENCE_HISTORY_MAX = 4000
export const SENTENCE_COOLDOWN_MS = 48 * 3_600_000


export const CONJUGATION_LABELS: Record<ConjugationKey, { label: string; hint: string }> = {
  presentPolite: { label: 'Präsens – Höflich', hint: '-아요/-어요/-해요' },
  presentFormal: { label: 'Präsens – Formell', hint: '-습니다/-ㅂ니다' },
  pastPolite: { label: 'Vergangenheit', hint: '-았어요/-었어요/-했어요' },
  futurePolite: { label: 'Zukunft', hint: '-(으)ㄹ 거예요' },
}

export const CONJUGATION_KEYS = Object.keys(CONJUGATION_LABELS) as ConjugationKey[]

export const WORD_TYPE_LABELS: Record<WordType, string> = {
  verb: 'Verb',
  adjective: 'Adjektiv',
  noun: 'Nomen',
  other: 'Sonstiges',
}
