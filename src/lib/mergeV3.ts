/**
 * Zusammenführen und Prüfen der additiven v3-Blöcke (curriculum, hangul, stories, speaking, sentenceHistory).
 *
 * Alle Funktionen sind kommutativ (Reihenfolge der Geräte egal) und idempotent (merge(a, a) = a),
 * damit der Abgleich zwischen beliebig vielen Geräten stabil konvergiert.
 */
import {
  MAX_AI_STORIES, MODULE_STATUS_RANK, SENTENCE_HISTORY_MAX,
  type CheckpointResult, type CurriculumState, type HangulItemProgress, type HangulProgress, type ModuleProgress,
  type ModuleStatus, type PronunciationRating, type SavedAiStory, type SentenceHistory, type SpeakingState, type StoryProgress,
} from '../types'

const DAY = 86_400_000
const TOMBSTONE_TTL = 90 * DAY
const MAX_RESULTS = 10

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

/** Deterministischer Gleichstands-Entscheider (unabhängig von der Argument-Reihenfolge) */
const tieBreak = <T,>(x: T, y: T): T => (JSON.stringify(x) >= JSON.stringify(y) ? x : y)

/** Datensätze je Schlüssel vereinigen; bei gleichem Schlüssel entscheidet `pick` */
function mergeRecord<T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T): Record<string, T> {
  const out: Record<string, T> = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? pick(out[k], v) : v
  return out
}

// ---------- Kurs-Pfad ----------

export const emptyCurriculum = (): CurriculumState => ({ modules: {}, bosses: {} })

const resultKey = (r: CheckpointResult) => `${r.kind}|${r.at}|${r.score}|${r.total}`

function mergeResults(a: CheckpointResult[], b: CheckpointResult[]): CheckpointResult[] {
  const map = new Map<string, CheckpointResult>()
  for (const r of [...a, ...b]) map.set(resultKey(r), r)
  return [...map.values()].sort((x, y) => x.at - y.at || resultKey(x).localeCompare(resultKey(y))).slice(-MAX_RESULTS)
}

/**
 * Modulstand: Ein einmal erreichtes Abzeichen geht durch den Abgleich nie verloren (höchster Rang gewinnt),
 * Ergebnisse werden vereinigt.
 */
export function mergeModule(a: ModuleProgress, b: ModuleProgress): ModuleProgress {
  const ra = MODULE_STATUS_RANK[a.status], rb = MODULE_STATUS_RANK[b.status]
  return {
    status: ra >= rb ? a.status : b.status,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    results: mergeResults(a.results, b.results),
  }
}

export function mergeCurriculum(a: CurriculumState, b: CurriculumState): CurriculumState {
  return {
    modules: mergeRecord(a.modules, b.modules, mergeModule),
    bosses: mergeRecord(a.bosses, b.bosses, (x, y) => {
      const qx = x.total ? x.best / x.total : 0, qy = y.total ? y.best / y.total : 0
      if (qx !== qy) return qx > qy ? x : y
      if (x.at !== y.at) return x.at > y.at ? x : y
      return tieBreak(x, y)
    }),
  }
}

const STATUSES = Object.keys(MODULE_STATUS_RANK) as ModuleStatus[]

export function sanitizeCurriculum(raw: unknown): CurriculumState {
  const out = emptyCurriculum()
  if (!isObj(raw)) return out
  if (isObj(raw.modules)) {
    for (const [id, m] of Object.entries(raw.modules)) {
      if (!isObj(m) || !STATUSES.includes(m.status as ModuleStatus)) continue
      out.modules[id] = {
        status: m.status as ModuleStatus,
        updatedAt: num(m.updatedAt),
        results: Array.isArray(m.results)
          ? (m.results as CheckpointResult[]).filter((r) => isObj(r) && typeof r.at === 'number' && typeof r.score === 'number' && typeof r.total === 'number' && ['checkpoint', 'quicktest', 'boss'].includes(r.kind)).map((r) => ({ ...r, activeOutput: !!r.activeOutput })).slice(-MAX_RESULTS)
          : [],
      }
    }
  }
  if (isObj(raw.bosses)) {
    for (const [id, b] of Object.entries(raw.bosses)) {
      if (isObj(b)) out.bosses[id] = { best: num(b.best), total: num(b.total), at: num(b.at) }
    }
  }
  return out
}

// ---------- Hangul-Werkstatt ----------

export const emptyHangul = (): HangulProgress => ({ items: {} })

export function mergeHangulItem(a: HangulItemProgress, b: HangulItemProgress): HangulItemProgress {
  const newer = a.updatedAt > b.updatedAt ? a : b.updatedAt > a.updatedAt ? b : a.level >= b.level ? a : b // gleiches Level → gleicher Wert
  return {
    right: Math.max(a.right, b.right),
    wrong: Math.max(a.wrong, b.wrong),
    last: Math.max(a.last, b.last),
    level: newer.level,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  }
}

export const mergeHangul = (a: HangulProgress, b: HangulProgress): HangulProgress => ({ items: mergeRecord(a.items, b.items, mergeHangulItem) })

export function sanitizeHangul(raw: unknown): HangulProgress {
  const out = emptyHangul()
  if (!isObj(raw) || !isObj(raw.items)) return out
  for (const [k, v] of Object.entries(raw.items)) {
    if (!isObj(v)) continue
    const level = num(v.level)
    out.items[k] = { right: num(v.right), wrong: num(v.wrong), last: num(v.last), level: (level >= 0 && level <= 3 ? Math.floor(level) : 0) as HangulItemProgress['level'], updatedAt: num(v.updatedAt) }
  }
  return out
}

// ---------- Geschichten ----------

export const emptyStories = (): StoryProgress => ({ completed: {}, aiStories: [], deletedAiStories: {}, unlocked: {} })

export function mergeStories(a: StoryProgress, b: StoryProgress, now = Date.now()): StoryProgress {
  const deletedAiStories = mergeRecord(a.deletedAiStories, b.deletedAiStories, Math.max)
  const map = new Map<string, SavedAiStory>()
  for (const s of [...a.aiStories, ...b.aiStories]) {
    const ex = map.get(s.id)
    map.set(s.id, !ex ? s : s.updatedAt !== ex.updatedAt ? (s.updatedAt > ex.updatedAt ? s : ex) : tieBreak(s, ex))
  }
  for (const [id, t] of Object.entries(deletedAiStories)) {
    const s = map.get(id)
    if (s) {
      if (t >= s.updatedAt) map.delete(id)
      else delete deletedAiStories[id]
    }
    if (now - t > TOMBSTONE_TTL) delete deletedAiStories[id]
  }
  return {
    completed: mergeRecord(a.completed, b.completed, (x, y) => {
      // besseres Quiz-Ergebnis gewinnt, bei Gleichstand der frühere Abschluss (stabil)
      const qx = x.quizTotal ? x.quizScore / x.quizTotal : 0, qy = y.quizTotal ? y.quizScore / y.quizTotal : 0
      if (qx !== qy) return qx > qy ? x : y
      if (x.at !== y.at) return x.at < y.at ? x : y
      return tieBreak(x, y)
    }),
    aiStories: [...map.values()].sort((x, y) => x.createdAt - y.createdAt || x.id.localeCompare(y.id)).slice(-MAX_AI_STORIES),
    deletedAiStories,
    unlocked: mergeRecord(a.unlocked, b.unlocked, Math.min),
  }
}

export function sanitizeStories(raw: unknown): StoryProgress {
  const out = emptyStories()
  if (!isObj(raw)) return out
  if (isObj(raw.completed)) {
    for (const [id, c] of Object.entries(raw.completed)) if (isObj(c)) out.completed[id] = { at: num(c.at), quizScore: num(c.quizScore), quizTotal: num(c.quizTotal) }
  }
  if (Array.isArray(raw.aiStories)) {
    out.aiStories = (raw.aiStories as SavedAiStory[])
      .filter((s) => isObj(s) && typeof s.id === 'string' && typeof s.title === 'string')
      .map((s) => ({ ...s, createdAt: num(s.createdAt), updatedAt: num(s.updatedAt), level: ([1, 2, 3].includes(s.level) ? s.level : 1) as 1 | 2 | 3 }))
      .slice(-MAX_AI_STORIES)
  }
  for (const key of ['deletedAiStories', 'unlocked'] as const) {
    const r = raw[key]
    if (isObj(r)) for (const [k, v] of Object.entries(r)) if (typeof v === 'number') out[key][k] = v
  }
  return out
}

// ---------- Sprechen ----------

export const emptySpeaking = (): SpeakingState => ({ scenarios: {}, pronunciation: {} })

export function mergeSpeaking(a: SpeakingState, b: SpeakingState): SpeakingState {
  return {
    scenarios: mergeRecord(a.scenarios, b.scenarios, (x, y) => ({ count: Math.max(x.count, y.count), lastAt: Math.max(x.lastAt, y.lastAt) })),
    pronunciation: mergeRecord(a.pronunciation, b.pronunciation, (x, y) => {
      const newer = y.lastAt !== x.lastAt ? (y.lastAt > x.lastAt ? y : x) : tieBreak(x, y)
      return { attempts: Math.max(x.attempts, y.attempts), last: newer.last, lastAt: newer.lastAt }
    }),
  }
}

const RATINGS: PronunciationRating[] = ['clear', 'almost', 'unclear']

export function sanitizeSpeaking(raw: unknown): SpeakingState {
  const out = emptySpeaking()
  if (!isObj(raw)) return out
  if (isObj(raw.scenarios)) for (const [k, v] of Object.entries(raw.scenarios)) if (isObj(v)) out.scenarios[k] = { count: num(v.count), lastAt: num(v.lastAt) }
  if (isObj(raw.pronunciation)) {
    for (const [k, v] of Object.entries(raw.pronunciation)) {
      if (isObj(v) && RATINGS.includes(v.last as PronunciationRating)) out.pronunciation[k] = { attempts: num(v.attempts), last: v.last as PronunciationRating, lastAt: num(v.lastAt) }
    }
  }
  return out
}

// ---------- Satz-Verlauf (harter Cooldown) ----------

export function mergeSentenceHistory(a: SentenceHistory, b: SentenceHistory, max = SENTENCE_HISTORY_MAX): SentenceHistory {
  const merged = mergeRecord(a, b, (x, y) => {
    const correct = Math.max(x.correct ?? 0, y.correct ?? 0)
    return correct ? { seen: Math.max(x.seen, y.seen), correct } : { seen: Math.max(x.seen, y.seen) }
  })
  const entries = Object.entries(merged)
  if (entries.length <= max) return merged
  // die ältesten fallen weg (deterministisch: nach Zeit, dann Schlüssel)
  entries.sort(([ka, x], [kb, y]) => Math.max(y.seen, y.correct ?? 0) - Math.max(x.seen, x.correct ?? 0) || ka.localeCompare(kb))
  return Object.fromEntries(entries.slice(0, max))
}

export function sanitizeSentenceHistory(raw: unknown): SentenceHistory {
  const out: SentenceHistory = {}
  if (!isObj(raw)) return out
  for (const [k, v] of Object.entries(raw)) {
    if (!isObj(v) || typeof v.seen !== 'number') continue
    out[k] = typeof v.correct === 'number' ? { seen: v.seen, correct: v.correct } : { seen: v.seen }
  }
  return out
}

/** Harter Cooldown: richtig gelöste Sätze sind 48 h gesperrt */
export function isOnCooldown(h: SentenceHistory, key: string, now = Date.now(), cooldownMs = 48 * 3_600_000): boolean {
  const c = h[key]?.correct
  return !!c && now - c < cooldownMs
}
