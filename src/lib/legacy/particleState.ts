/**
 * Zustand des v1-Partikel-Trainers – nur noch für die Rückwärtskompatibilität.
 *
 * v2 ersetzt den Partikel-Trainer durch das Grammatik-Labor (Phase 5). Damit beim Abgleich mit
 * v1-Konten/-Sicherungen nichts verloren geht, wird der Stand unverändert gelesen, zusammengeführt
 * und wieder gespeichert (Logik 1:1 aus v1 `lib/particles/engine.ts`, Typen bewusst locker).
 */

export type ChapterStatus = 'new' | 'known' | 'learning' | 'passed'

export interface ChapterProgress {
  status: ChapterStatus
  updatedAt: number
  lessons: Record<string, { right: number; wrong: number }>
}

export interface SentenceStat {
  seen: number
  wrong: number
  last: number
}

export interface RecentResult {
  p: string
  ok: boolean
  t: number
  level: number
}

/** KI-Satz aus v1 (Felder über id/ko/createdAt hinaus bleiben unverändert erhalten) */
export interface LegacyPoolSentence {
  id: string
  ko: string
  createdAt?: number
  [key: string]: unknown
}

export interface ParticleState {
  progress: Record<string, ChapterProgress>
  recent: RecentResult[]
  ai: LegacyPoolSentence[]
  stats: Record<string, SentenceStat>
  level: 'auto' | number
  autoLevel: number
  levelChangedAt: number
  metaUpdatedAt: number
}

export const MAX_RECENT = 60
export const MAX_AI = 600

export function emptyParticleState(): ParticleState {
  return { progress: {}, recent: [], ai: [], stats: {}, level: 'auto', autoLevel: 1, levelChangedAt: 0, metaUpdatedAt: 0 }
}

const lvl = (v: unknown): number | null => (v === 1 || v === 2 || v === 3 || v === 4 || v === 5 ? v : null)

export function sanitizeParticleState(raw: unknown): ParticleState {
  const e = emptyParticleState()
  if (!raw || typeof raw !== 'object') return e
  const r = raw as Partial<ParticleState>
  return {
    progress: r.progress && typeof r.progress === 'object' ? r.progress : {},
    recent: Array.isArray(r.recent) ? r.recent.filter((x) => x && typeof x.p === 'string' && typeof x.t === 'number').slice(-MAX_RECENT) : [],
    ai: Array.isArray(r.ai) ? r.ai.filter((s) => s && typeof s.id === 'string' && typeof s.ko === 'string') : [],
    stats: r.stats && typeof r.stats === 'object' ? r.stats : {},
    level: r.level === 'auto' ? 'auto' : lvl(r.level) ?? 'auto',
    autoLevel: lvl(r.autoLevel) ?? 1,
    levelChangedAt: typeof r.levelChangedAt === 'number' ? r.levelChangedAt : 0,
    metaUpdatedAt: typeof r.metaUpdatedAt === 'number' ? r.metaUpdatedAt : 0,
  }
}

export function mergeParticleStates(a: ParticleState, b: ParticleState): ParticleState {
  const progress: ParticleState['progress'] = { ...a.progress }
  for (const [p, cp] of Object.entries(b.progress)) {
    const ex = progress[p]
    progress[p] = !ex || cp.updatedAt > ex.updatedAt ? cp : ex
  }
  const stats: Record<string, SentenceStat> = { ...a.stats }
  for (const [id, st] of Object.entries(b.stats)) {
    const ex = stats[id]
    stats[id] = !ex || st.last > ex.last ? st : ex
  }
  const seen = new Set<string>()
  const recent = [...a.recent, ...b.recent]
    .filter((r) => {
      const k = `${r.t}-${r.p}-${r.ok}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .sort((x, y) => x.t - y.t)
    .slice(-MAX_RECENT)
  const ai = new Map<string, LegacyPoolSentence>()
  for (const s of [...a.ai, ...b.ai]) if (!ai.has(s.id)) ai.set(s.id, s)
  const meta = b.metaUpdatedAt > a.metaUpdatedAt ? b : a
  return {
    progress, stats, recent,
    ai: [...ai.values()].sort((x, y) => (x.createdAt ?? 0) - (y.createdAt ?? 0)).slice(-MAX_AI),
    level: meta.level, autoLevel: meta.autoLevel, levelChangedAt: meta.levelChangedAt, metaUpdatedAt: meta.metaUpdatedAt,
  }
}

export function particleFingerprint(s: ParticleState) {
  const sort = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([x], [y]) => x.localeCompare(y)))
  return { ...s, progress: sort(s.progress), stats: sort(s.stats), ai: s.ai.map((x) => x.id).sort() }
}
