import {
  MAX_EXAMPLES,
  type Activity,
  type BackupFile,
  type CurriculumState,
  type Folder,
  type HangulProgress,
  type SentenceHistory,
  type Settings,
  type SpeakingState,
  type StoryProgress,
  type WordItem,
  type WordType,
} from '../types'
import { sanitizeConjLog, type ConjLogEntry } from './conjWeak'
import type { ReviewLogEntry } from './fsrs'
import { sanitizeParticleState, type ParticleState } from './legacy/particleState'
import { emptyPayload, stripLocalSettings, type SyncPayload } from './merge'
import {
  sanitizeCurriculum,
  sanitizeHangul,
  sanitizeSentenceHistory,
  sanitizeSpeaking,
  sanitizeStories,
} from './mergeV3'

const WORD_TYPES: WordType[] = ['verb', 'adjective', 'noun', 'other']

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Macht aus beliebigem Import-Objekt ein gültiges WordItem (oder null); verändert keine Schreibweise */
export function sanitizeWord(raw: unknown): WordItem | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.korean !== 'string' || !r.korean.trim()) return null
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
  const c = isObj(r.conjugations) ? r.conjugations : {}
  const conj = {
    presentPolite: str(c.presentPolite),
    presentFormal: str(c.presentFormal),
    pastPolite: str(c.pastPolite),
    futurePolite: str(c.futurePolite),
  }
  const s = isObj(r.stats) ? r.stats : {}
  return {
    id: str(r.id) ?? crypto.randomUUID(),
    korean: r.korean.trim(),
    german: str(r.german) ?? '',
    pronunciation: str(r.pronunciation),
    wordType: WORD_TYPES.includes(r.wordType as WordType) ? (r.wordType as WordType) : 'other',
    tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string' && !!t.trim()) : [],
    createdAt: num(r.createdAt, Date.now()),
    conjugations: Object.values(conj).some(Boolean) ? conj : undefined,
    updatedAt: typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : undefined,
    folderId: str(r.folderId),
    srs: isObj(r.srs) ? (r.srs as WordItem['srs']) : undefined,
    note: str(r.note),
    needsReview: r.needsReview === true ? true : undefined,
    seenAt: typeof r.seenAt === 'number' && Number.isFinite(r.seenAt) ? r.seenAt : undefined,
    examples: Array.isArray(r.examples)
      ? (r.examples as Record<string, unknown>[])
          .filter((e) => e && typeof e.ko === 'string' && e.ko.trim())
          .slice(0, MAX_EXAMPLES)
          .map((e) => ({
            ko: String(e.ko).trim(),
            de: typeof e.de === 'string' ? e.de.trim() : '',
            source: e.source === 'user' || e.source === 'pool' ? e.source : 'ai',
          }))
      : undefined,
    stats: {
      correctCount: num(s.correctCount, 0),
      wrongCount: num(s.wrongCount, 0),
      lastReviewed: typeof s.lastReviewed === 'number' && Number.isFinite(s.lastReviewed) ? s.lastReviewed : null,
      streak: num(s.streak, 0),
      easeFactor: num(s.easeFactor, 2.5),
    },
  }
}

export interface BackupState {
  words: WordItem[]
  settings: Partial<Settings>
  activity: Activity
  folders?: Folder[]
  particles?: ParticleState
  reviewLog?: ReviewLogEntry[]
  conjLog?: ConjLogEntry[]
  deleted?: Record<string, number>
  deletedFolders?: Record<string, number>
  curriculum?: CurriculumState
  hangul?: HangulProgress
  stories?: StoryProgress
  speaking?: SpeakingState
  sentenceHistory?: SentenceHistory
}

/** Erzeugt ein v3-Backup-Objekt ohne gerätespezifische Werte oder API-Key */
export function createBackup(state: BackupState, exportedAt = new Date().toISOString()): BackupFile {
  const backup: BackupFile = {
    app: 'hangul-studio',
    version: 3,
    exportedAt,
    words: state.words,
    settings: stripLocalSettings(state.settings),
    activity: state.activity,
  }
  if (state.folders !== undefined) backup.folders = state.folders
  if (state.particles !== undefined) backup.particles = state.particles
  if (state.reviewLog !== undefined) backup.reviewLog = state.reviewLog
  if (state.conjLog !== undefined) backup.conjLog = state.conjLog
  if (state.deleted !== undefined) backup.deleted = state.deleted
  if (state.deletedFolders !== undefined) backup.deletedFolders = state.deletedFolders
  if (state.curriculum !== undefined) backup.curriculum = state.curriculum
  if (state.hangul !== undefined) backup.hangul = state.hangul
  if (state.stories !== undefined) backup.stories = state.stories
  if (state.speaking !== undefined) backup.speaking = state.speaking
  if (state.sentenceHistory !== undefined) backup.sentenceHistory = state.sentenceHistory
  return backup
}

function sanitizeStampMap(raw: unknown): Record<string, number> {
  if (!isObj(raw)) return {}
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
  }
  return out
}

function sanitizeActivity(raw: unknown): Activity {
  if (!isObj(raw)) return {}
  const out: Activity = {}
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(v)
    if (Number.isFinite(n) && n >= 0) out[k] = n
  }
  return out
}

function sanitizeFolders(raw: unknown): Folder[] {
  if (!Array.isArray(raw)) return []
  const out: Folder[] = []
  for (const f of raw) {
    if (!isObj(f) || typeof f.id !== 'string' || typeof f.name !== 'string') continue
    const folder: Folder = {
      id: f.id,
      name: f.name,
      parentId: typeof f.parentId === 'string' ? f.parentId : null,
      createdAt: num(f.createdAt, 0),
      updatedAt: num(f.updatedAt, 0),
    }
    if (f.paused === true) folder.paused = true
    out.push(folder)
  }
  return out
}

/**
 * Prüft und normalisiert eine Sicherungs- oder Sync-Datei (v1-Backup, v1-Sync-JSON oder v3-Backup).
 * Wirft bei ungültigen Daten eine verständliche deutsche Fehlermeldung.
 */
export function parseBackup(raw: unknown): SyncPayload {
  let data: unknown = raw
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw)
    } catch {
      throw new Error('Die Sicherungsdatei enthält kein gültiges JSON.')
    }
  }
  if (!isObj(data) || data.app !== 'hangul-studio' || !Array.isArray(data.words)) {
    throw new Error('Das ist keine gültige Hangul-Studio-Sicherung.')
  }
  if (data.version !== undefined && data.version !== 1 && data.version !== 2 && data.version !== 3) {
    throw new Error('Diese Sicherung stammt aus einer nicht unterstützten App-Version.')
  }

  const words = data.words.map(sanitizeWord).filter((w): w is WordItem => w !== null)
  const settings = isObj(data.settings) ? stripLocalSettings(data.settings as Partial<Settings>) : {}
  const exportedMs = typeof data.exportedAt === 'string' ? Date.parse(data.exportedAt) : NaN
  const updatedAt = typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt)
    ? data.updatedAt
    : Number.isFinite(exportedMs)
      ? exportedMs
      : 0
  const settingsUpdatedAt = typeof data.settingsUpdatedAt === 'number' && Number.isFinite(data.settingsUpdatedAt)
    ? data.settingsUpdatedAt
    : typeof settings.settingsUpdatedAt === 'number' && Number.isFinite(settings.settingsUpdatedAt)
      ? settings.settingsUpdatedAt
      : 0

  const payload: SyncPayload = {
    ...emptyPayload(),
    version: 3,
    updatedAt,
    words,
    deleted: sanitizeStampMap(data.deleted),
    activity: sanitizeActivity(data.activity),
    settings,
    settingsUpdatedAt,
    folders: sanitizeFolders(data.folders),
    deletedFolders: sanitizeStampMap(data.deletedFolders),
  }

  if (data.particles != null) payload.particles = sanitizeParticleState(data.particles)
  if (Array.isArray(data.reviewLog)) {
    payload.reviewLog = (data.reviewLog as ReviewLogEntry[]).filter(
      (e) =>
        isObj(e) &&
        typeof e.w === 'string' &&
        (e.d === 'deko' || e.d === 'kode') &&
        typeof e.t === 'number' &&
        Number.isFinite(e.t) &&
        typeof e.g === 'number' &&
        Number.isFinite(e.g),
    )
  }
  if (data.conjLog != null) payload.conjLog = sanitizeConjLog(data.conjLog)
  if (data.curriculum != null) payload.curriculum = sanitizeCurriculum(data.curriculum)
  if (data.hangul != null) payload.hangul = sanitizeHangul(data.hangul)
  if (data.stories != null) payload.stories = sanitizeStories(data.stories)
  if (data.speaking != null) payload.speaking = sanitizeSpeaking(data.speaking)
  if (data.sentenceHistory != null) payload.sentenceHistory = sanitizeSentenceHistory(data.sentenceHistory)

  return payload
}
