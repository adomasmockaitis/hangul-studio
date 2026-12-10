import { isSeen } from './lib/seen'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aiRouter } from './lib/aiRouter'
import { resetLiveSession, setSyncTexts } from './lib/audio/voice'
import { createBackup, parseBackup, sanitizeWord } from './lib/backup'
import { observe, stamp } from './lib/clock'
import { CONJ_LOG_MAX, sanitizeConjLog, type ConjLogEntry } from './lib/conjWeak'
import { canAddSubfolder, descendantIds, planChapterConversion } from './lib/folders'
import { cardOf, personalRetention, retrievability, schedule, type Dir, type Grade4, type ReviewLogEntry, type SrsCard } from './lib/fsrs'
import { sanitizeParticleState, type ParticleState } from './lib/legacy/particleState'
import {
  LOCAL_ONLY_SETTINGS,
  REVIEW_LOG_MAX,
  maxStamp,
  mergePayloads,
  stripLocalSettings,
  type SyncPayload,
} from './lib/merge'
import {
  emptyCurriculum,
  emptyHangul,
  emptySpeaking,
  emptyStories,
  sanitizeCurriculum,
  sanitizeHangul,
  sanitizeSentenceHistory,
  sanitizeSpeaking,
  sanitizeStories,
} from './lib/mergeV3'
import { configureSounds } from './lib/sounds'
import { configureSpeech, forgetWordClips, prepareWords, voiceTexts } from './lib/speech'
import { applyReview, dateKey } from './lib/srs'
import { getItem, setItem } from './lib/storage'
import type {
  Activity,
  CheckMethod,
  CheckStep,
  ConjugationKey,
  CurriculumState,
  Folder,
  HangulProgress,
  SentenceHistory,
  Settings,
  SpeakingState,
  StoryProgress,
  WordItem,
  WordStats,
} from './types'

export { sanitizeWord }

// v1-Schlüssel beibehalten (Entscheidung E7)
const K_DELETED = 'hangul-studio:deleted'
const K_WORDS = 'hangul-studio:words'
const K_SETTINGS = 'hangul-studio:settings'
const K_ACTIVITY = 'hangul-studio:activity'
const K_FOLDERS = 'hangul-studio:folders'
const K_DELETED_FOLDERS = 'hangul-studio:deleted-folders'
const K_PARTICLES = 'hangul-studio:particles'
const K_REVIEW_LOG = 'hangul-studio:review-log'
const K_CONJ_LOG = 'hangul-studio:conj-log'
const MAX_LOG = REVIEW_LOG_MAX

// Neue v2/v3-Schlüssel
const K_CURRICULUM = 'hangul-studio-v2:curriculum'
const K_HANGUL = 'hangul-studio-v2:hangul'
const K_STORIES = 'hangul-studio-v2:stories'
const K_SPEAKING = 'hangul-studio-v2:speaking'
const K_SENTENCE_HISTORY = 'hangul-studio-v2:sentence-history'

const ALL_METHODS: CheckMethod[] = ['gemini', 'inputtools', 'manual']
const DEFAULT_ORDER: CheckStep[] = ALL_METHODS.map((method) => ({ method, enabled: true }))

/** Stellt sicher, dass jede Prüfmethode genau einmal vorkommt */
export function normalizeOrder(o: unknown): CheckStep[] {
  const out: CheckStep[] = []
  if (Array.isArray(o)) {
    for (const s of o as Partial<CheckStep>[]) {
      if (s && ALL_METHODS.includes(s.method as CheckMethod) && !out.some((x) => x.method === s.method)) {
        out.push({ method: s.method as CheckMethod, enabled: s.enabled !== false })
      }
    }
  }
  for (const m of ALL_METHODS) {
    if (!out.some((x) => x.method === m)) out.push({ method: m, enabled: true })
  }
  return out
}

export function newStats(): WordStats {
  return { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 }
}

export const DEFAULT_SETTINGS: Settings = {
  geminiApiKey: '',
  geminiTimeoutSec: 5,
  theme: 'system',
  canvasBackground: 'hangul',
  checkOrder: DEFAULT_ORDER,
  showTemplate: false,
  writingTips: true,
  tipThreshold: 4,
  autoLabel: true,
  showStrokeOrder: false,
  strokeOrderStyle: 'numbers',
  autoSpeak: false,
  speechMode: 'both',
  voiceSource: 'gemini',
  geminiVoice: 'Kore',
  slowMode: 'gemini',
  systemVoiceKo: '',
  systemVoiceDe: '',
  autoExamples: true,
  particleNewWords: true,
  sentenceInput: 'band',
  handedness: 'right',
  practiceWriting: false,
  contribute: false,
  soundEffects: true,
  soundVolume: 0.5,
  activeConjugations: ['presentPolite'],
  strokeWidth: 6,
  keyboardLayout: 'de',
  penOnlyMode: false,
  syncApiKeyInAccount: false,
  showRomanization: false,
  readerTint: true,
}

const load = <T,>(key: string, fallback: T): T => getItem<T>(key, fallback)
const save = (key: string, value: unknown) => setItem(key, value)

function loadInitialSettings(): Settings {
  const raw = load<Partial<Settings> & {
    checkMode?: string
    googleClientId?: unknown
    syncApiKey?: unknown
    geminiModel?: unknown
  }>(K_SETTINGS, {})
  const { googleClientId: _g, syncApiKey: _s, geminiModel: _m, checkMode, ...cleanRaw } = raw
  const s: Settings = { ...DEFAULT_SETTINGS, ...cleanRaw }
  const orderMigrated = load<boolean>('hangul-studio:order-v2', false)
  if (!orderMigrated) save('hangul-studio:order-v2', true)
  s.checkOrder = raw.checkOrder && orderMigrated
    ? normalizeOrder(raw.checkOrder)
    : checkMode === 'manual'
      ? normalizeOrder([
          { method: 'manual', enabled: true },
          { method: 'inputtools', enabled: false },
          { method: 'gemini', enabled: false },
        ])
      : DEFAULT_ORDER
  return s
}

interface Ctx {
  words: WordItem[]
  settings: Settings
  activity: Activity
  deleted: Record<string, number>
  folders: Folder[]
  deletedFolders: Record<string, number>
  addFolder: (name: string, parentId: string | null) => string | null
  renameFolder: (id: string, name: string) => void
  setFolderPaused: (id: string, paused: boolean) => void
  deleteFolder: (id: string, words: 'delete' | 'move') => void
  moveWords: (ids: string[], folderId: string | null) => void
  addTagToWords: (ids: string[], tag: string) => void
  convertChapterTags: () => number
  particles: ParticleState
  updateParticles: (fn: (s: ParticleState) => ParticleState) => void
  // v3-Blöcke
  curriculum: CurriculumState
  updateCurriculum: (fn: (c: CurriculumState) => CurriculumState) => void
  hangul: HangulProgress
  updateHangul: (fn: (h: HangulProgress) => HangulProgress) => void
  stories: StoryProgress
  updateStories: (fn: (s: StoryProgress) => StoryProgress) => void
  speaking: SpeakingState
  updateSpeaking: (fn: (s: SpeakingState) => SpeakingState) => void
  sentenceHistory: SentenceHistory
  updateSentenceHistory: (fn: (h: SentenceHistory) => SentenceHistory) => void
  applySyncPayload: (p: SyncPayload) => void
  updateSettings: (patch: Partial<Settings>) => void
  addWord: (w: Omit<WordItem, 'id' | 'createdAt' | 'stats'>) => void
  addWords: (ws: WordItem[]) => number
  updateWord: (id: string, patch: Partial<WordItem>) => void
  /** Gesehen-Regel: Wörter von Hand als „schon gesehen“ markieren (gibt die Anzahl geänderter Wörter zurück) */
  markWordsSeen: (ids: readonly string[]) => number
  deleteWord: (id: string) => void
  recordReview: (id: string, correct: boolean, fsrs?: { dir: Dir; grade: Grade4 }) => void
  reviseReview: (id: string, nowCorrect: boolean) => void
  reviewLog: ReviewLogEntry[]
  conjLog: ConjLogEntry[]
  recordConj: (w: string, f: ConjugationKey, ok: boolean) => void
  reviseConj: (w: string, f: ConjugationKey, ok: boolean) => void
  retention: { retention: number; personal: boolean; n: number }
  resetStats: () => void
  clearAll: () => void
  exportBackup: () => void
  importBackup: (json: string, mode: 'merge' | 'replace') => { words: number }
}

const AppCtx = createContext<Ctx | null>(null)

export function useApp(): Ctx {
  const c = useContext(AppCtx)
  if (!c) throw new Error('useApp außerhalb des Providers')
  return c
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [words, setWords] = useState<WordItem[]>(() => {
    const raw = load<unknown[]>(K_WORDS, [])
    return Array.isArray(raw) ? raw.map(sanitizeWord).filter((w): w is WordItem => w !== null) : []
  })
  const [settings, setSettings] = useState<Settings>(() => {
    const init = loadInitialSettings()
    aiRouter.setApiKey(init.geminiApiKey)
    return init
  })
  const [activity, setActivity] = useState<Activity>(() => load<Activity>(K_ACTIVITY, {}))
  const [deleted, setDeleted] = useState<Record<string, number>>(() => load<Record<string, number>>(K_DELETED, {}))
  const [folders, setFolders] = useState<Folder[]>(() => load<Folder[]>(K_FOLDERS, []))
  const [deletedFolders, setDeletedFolders] = useState<Record<string, number>>(() => load<Record<string, number>>(K_DELETED_FOLDERS, {}))
  const [reviewLog, setReviewLog] = useState<ReviewLogEntry[]>(() => load<ReviewLogEntry[]>(K_REVIEW_LOG, []))
  const retention = useMemo(() => personalRetention(reviewLog), [reviewLog])
  const [conjLog, setConjLog] = useState<ConjLogEntry[]>(() => sanitizeConjLog(load<unknown>(K_CONJ_LOG, [])))
  const [particles, setParticles] = useState<ParticleState>(() => sanitizeParticleState(load<unknown>(K_PARTICLES, null)))

  // v3-Blöcke
  const [curriculum, setCurriculum] = useState<CurriculumState>(() => sanitizeCurriculum(load<unknown>(K_CURRICULUM, null)))
  const [hangul, setHangul] = useState<HangulProgress>(() => sanitizeHangul(load<unknown>(K_HANGUL, null)))
  const [stories, setStories] = useState<StoryProgress>(() => sanitizeStories(load<unknown>(K_STORIES, null)))
  const [speaking, setSpeaking] = useState<SpeakingState>(() => sanitizeSpeaking(load<unknown>(K_SPEAKING, null)))
  const [sentenceHistory, setSentenceHistory] = useState<SentenceHistory>(() => sanitizeSentenceHistory(load<unknown>(K_SENTENCE_HISTORY, null)))

  const wordsRef = useRef<WordItem[]>(words)
  wordsRef.current = words
  const retentionRef = useRef(retention.retention)
  retentionRef.current = retention.retention
  const lastReview = useRef(new Map<string, { dir: Dir; prev: SrsCard | undefined; t: number }>())
  const prevApiKeyRef = useRef(settings.geminiApiKey)

  const stateRef = useRef({
    words,
    settings,
    activity,
    deleted,
    folders,
    deletedFolders,
    particles,
    reviewLog,
    conjLog,
    curriculum,
    hangul,
    stories,
    speaking,
    sentenceHistory,
  })
  stateRef.current = {
    words,
    settings,
    activity,
    deleted,
    folders,
    deletedFolders,
    particles,
    reviewLog,
    conjLog,
    curriculum,
    hangul,
    stories,
    speaking,
    sentenceHistory,
  }

  useEffect(() => {
    observe(maxStamp(words, deleted, settings.settingsUpdatedAt ?? 0, folders, deletedFolders))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => save(K_DELETED, deleted), [deleted])
  useEffect(() => save(K_WORDS, words), [words])
  useEffect(() => save(K_SETTINGS, settings), [settings])
  useEffect(() => save(K_ACTIVITY, activity), [activity])
  useEffect(() => save(K_FOLDERS, folders), [folders])
  useEffect(() => save(K_DELETED_FOLDERS, deletedFolders), [deletedFolders])
  useEffect(() => save(K_REVIEW_LOG, reviewLog), [reviewLog])
  useEffect(() => save(K_CONJ_LOG, conjLog), [conjLog])
  useEffect(() => save(K_PARTICLES, particles), [particles])
  useEffect(() => save(K_CURRICULUM, curriculum), [curriculum])
  useEffect(() => save(K_HANGUL, hangul), [hangul])
  useEffect(() => save(K_STORIES, stories), [stories])
  useEffect(() => save(K_SPEAKING, speaking), [speaking])
  useEffect(() => save(K_SENTENCE_HISTORY, sentenceHistory), [sentenceHistory])

  // Key-Änderung an Router und Live-Audio-Sitzung weitergeben
  useEffect(() => {
    aiRouter.setApiKey(settings.geminiApiKey)
    if (prevApiKeyRef.current !== settings.geminiApiKey) {
      prevApiKeyRef.current = settings.geminiApiKey
      resetLiveSession()
    }
  }, [settings.geminiApiKey])

  // Theme auf <html> anwenden
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111214' : '#f7f6f2')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings.theme])

  useEffect(() => {
    configureSounds({ enabled: settings.soundEffects, volume: settings.soundVolume })
  }, [settings.soundEffects, settings.soundVolume])

  useEffect(() => {
    configureSpeech({
      source: settings.voiceSource,
      geminiVoice: settings.geminiVoice,
      systemVoiceKo: settings.systemVoiceKo,
      systemVoiceDe: settings.systemVoiceDe,
      speechMode: settings.speechMode,
      slowMode: settings.slowMode,
    })
  }, [
    settings.voiceSource,
    settings.geminiVoice,
    settings.systemVoiceKo,
    settings.systemVoiceDe,
    settings.speechMode,
    settings.slowMode,
  ])

  useEffect(() => {
    const s = new Set<string>()
    for (const w of words) {
      const t = voiceTexts(w)
      if (t.ko) s.add(t.ko)
      if (t.de) s.add(t.de)
    }
    setSyncTexts(s)
  }, [words])

  useEffect(() => {
    const id = setTimeout(() => prepareWords(wordsRef.current), 3000)
    return () => clearTimeout(id)
  }, [settings.voiceSource, settings.geminiApiKey, settings.geminiVoice, words.length])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    const syncRelevant = Object.keys(patch).some((k) => !(LOCAL_ONLY_SETTINGS as readonly string[]).includes(k))
    setSettings((s) => ({ ...s, ...patch, ...(syncRelevant ? { settingsUpdatedAt: stamp() } : {}) }))
  }, [])

  const updateParticles = useCallback((fn: (s: ParticleState) => ParticleState) => setParticles((s) => fn(s)), [])
  const updateCurriculum = useCallback((fn: (c: CurriculumState) => CurriculumState) => setCurriculum((c) => fn(c)), [])
  const updateHangul = useCallback((fn: (h: HangulProgress) => HangulProgress) => setHangul((h) => fn(h)), [])
  const updateStories = useCallback((fn: (s: StoryProgress) => StoryProgress) => setStories((s) => fn(s)), [])
  const updateSpeaking = useCallback((fn: (s: SpeakingState) => SpeakingState) => setSpeaking((s) => fn(s)), [])
  const updateSentenceHistory = useCallback((fn: (h: SentenceHistory) => SentenceHistory) => setSentenceHistory((h) => fn(h)), [])

  const recordConj = useCallback(
    (w: string, f: ConjugationKey, ok: boolean) => setConjLog((l) => [...l, { w, f, t: Date.now(), ok }].slice(-CONJ_LOG_MAX)),
    [],
  )
  const reviseConj = useCallback((w: string, f: ConjugationKey, ok: boolean) => {
    setConjLog((l) => {
      for (let i = l.length - 1; i >= 0; i--) {
        if (l[i].w === w && l[i].f === f) return [...l.slice(0, i), { ...l[i], ok }, ...l.slice(i + 1)]
      }
      return l
    })
  }, [])

  const clearTombstones = (koreans: string[]) =>
    setDeleted((d) => {
      if (!koreans.some((k) => k in d)) return d
      const next = { ...d }
      for (const k of koreans) delete next[k]
      return next
    })

  const addWord: Ctx['addWord'] = useCallback((w) => {
    const now = stamp()
    setWords((ws) => [...ws, { ...w, id: crypto.randomUUID(), createdAt: now, updatedAt: now, stats: newStats() }])
    clearTombstones([w.korean])
  }, [])

  const addWords: Ctx['addWords'] = useCallback(
    (list) => {
      const known = new Set(wordsRef.current.map((w) => w.korean))
      const now = stamp()
      const fresh = list.filter((w) => !known.has(w.korean)).map((w) => ({ ...w, updatedAt: now }))
      if (fresh.length) {
        setWords((ws) => [...ws, ...fresh])
        clearTombstones(fresh.map((w) => w.korean))
        prepareWords(fresh)
      }
      return fresh.length
    },
    [],
  )

  const updateWord: Ctx['updateWord'] = useCallback((id, patch) => {
    setWords((ws) => ws.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: stamp() } : w)))
  }, [])

  const markWordsSeen: Ctx['markWordsSeen'] = useCallback((ids) => {
    const want = new Set(ids)
    const todo = wordsRef.current.filter((w) => want.has(w.id) && !isSeen(w)).length
    if (!todo) return 0
    const now = stamp()
    setWords((ws) => ws.map((w) => (want.has(w.id) && !isSeen(w) ? { ...w, seenAt: now, updatedAt: now } : w)))
    return todo
  }, [])

  const deleteWord = useCallback((id: string) => {
    const gone = wordsRef.current.filter((w) => w.id === id)
    if (gone.length) forgetWordClips(gone, wordsRef.current.filter((w) => w.id !== id))
    setWords((ws) => {
      const target = ws.find((w) => w.id === id)
      if (target) setDeleted((d) => ({ ...d, [target.korean]: stamp() }))
      return ws.filter((w) => w.id !== id)
    })
  }, [])

  const recordReview: Ctx['recordReview'] = useCallback((id, correct, f) => {
    const now = Date.now()
    let card: { dir: Dir; card: SrsCard } | null = null
    if (f) {
      const w = wordsRef.current.find((x) => x.id === id)
      if (w) {
        const prev = cardOf(w, f.dir)
        lastReview.current.set(id, { dir: f.dir, prev, t: now })
        card = { dir: f.dir, card: schedule(prev, f.grade, now, retentionRef.current) }
        const r = retrievability(prev, now)
        setReviewLog((l) => [...l, { w: id, d: f.dir, t: now, g: f.grade, r }].slice(-MAX_LOG))
      }
    }
    const stampNow = stamp()
    setWords((ws) =>
      ws.map((w) =>
        w.id !== id
          ? w
          : { ...w, stats: applyReview(w.stats, correct), updatedAt: stampNow, ...(card ? { srs: { ...w.srs, [card.dir]: card.card } } : {}) },
      ),
    )
    const k = dateKey()
    setActivity((a) => ({ ...a, [k]: (a[k] ?? 0) + 1 }))
  }, [])

  const reviseReview = useCallback((id: string, nowCorrect: boolean) => {
    const last = lastReview.current.get(id)
    const grade: Grade4 = nowCorrect ? 2 : 1
    if (last) {
      setReviewLog((l) => {
        const i = l.findLastIndex((e) => e.w === id && e.t === last.t)
        if (i < 0) return l
        const n = [...l]
        n[i] = { ...n[i], g: grade }
        return n
      })
    }
    setWords((ws) =>
      ws.map((w) => {
        if (w.id !== id) return w
        const s = w.stats
        return {
          ...w,
          ...(last ? { srs: { ...w.srs, [last.dir]: schedule(last.prev, grade, last.t, retentionRef.current) } } : {}),
          updatedAt: stamp(),
          stats: nowCorrect
            ? {
                ...s,
                wrongCount: Math.max(0, s.wrongCount - 1),
                correctCount: s.correctCount + 1,
                streak: Math.max(1, s.streak),
                easeFactor: Math.min(3, +(s.easeFactor + 0.3).toFixed(2)),
              }
            : {
                ...s,
                correctCount: Math.max(0, s.correctCount - 1),
                wrongCount: s.wrongCount + 1,
                streak: 0,
                easeFactor: Math.max(1.3, +(s.easeFactor - 0.3).toFixed(2)),
              },
        }
      }),
    )
  }, [])

  const addFolder: Ctx['addFolder'] = useCallback(
    (name, parentId) => {
      if (!name.trim() || !canAddSubfolder(folders, parentId)) return null
      const now = stamp()
      const id = crypto.randomUUID()
      setFolders((fs) => [...fs, { id, name: name.trim(), parentId, createdAt: now, updatedAt: now }])
      return id
    },
    [folders],
  )

  const renameFolder: Ctx['renameFolder'] = useCallback((id, name) => {
    if (!name.trim()) return
    const now = stamp()
    setFolders((fs) => fs.map((f) => (f.id === id ? { ...f, name: name.trim(), updatedAt: now } : f)))
  }, [])

  const setFolderPaused: Ctx['setFolderPaused'] = useCallback((id, paused) => {
    const now = stamp()
    setFolders((fs) => fs.map((f) => (f.id === id ? { ...f, paused: paused || undefined, updatedAt: now } : f)))
  }, [])

  const deleteFolder: Ctx['deleteFolder'] = useCallback(
    (id, mode) => {
      const gone = descendantIds(folders, id)
      const now = stamp()
      setFolders((fs) => fs.filter((f) => !gone.has(f.id)))
      setDeletedFolders((d) => {
        const next = { ...d }
        for (const g of gone) next[g] = now
        return next
      })
      setWords((ws) => {
        if (mode === 'delete') {
          const removed = ws.filter((w) => w.folderId && gone.has(w.folderId))
          if (removed.length) {
            setDeleted((d) => {
              const next = { ...d }
              for (const w of removed) next[w.korean] = now
              return next
            })
          }
          return ws.filter((w) => !(w.folderId && gone.has(w.folderId)))
        }
        return ws.map((w) => (w.folderId && gone.has(w.folderId) ? { ...w, folderId: undefined, updatedAt: now } : w))
      })
    },
    [folders],
  )

  const moveWords: Ctx['moveWords'] = useCallback((ids, folderId) => {
    const set = new Set(ids)
    const now = stamp()
    setWords((ws) => ws.map((w) => (set.has(w.id) ? { ...w, folderId: folderId ?? undefined, updatedAt: now } : w)))
  }, [])

  const addTagToWords: Ctx['addTagToWords'] = useCallback((ids, tag) => {
    const t = tag.trim()
    if (!t) return
    const norm = t.startsWith('#') ? t : `#${t}`
    const set = new Set(ids)
    const now = stamp()
    setWords((ws) => ws.map((w) => (set.has(w.id) && !w.tags.includes(norm) ? { ...w, tags: [...w.tags, norm], updatedAt: now } : w)))
  }, [])

  const convertChapterTags: Ctx['convertChapterTags'] = useCallback(() => {
    const now = stamp()
    const plan = planChapterConversion(words, folders, () => crypto.randomUUID(), now)
    if (!plan.moves.length) return 0
    setFolders((fs) => [...fs, ...plan.newFolders])
    const byId = new Map(plan.moves.map((m) => [m.id, m]))
    setWords((ws) =>
      ws.map((w) => {
        const m = byId.get(w.id)
        return m ? { ...w, folderId: m.folderId, tags: m.tags, updatedAt: now } : w
      }),
    )
    return plan.moves.length
  }, [words, folders])

  const resetStats = useCallback(() => {
    const now = stamp()
    setWords((ws) => ws.map((w) => ({ ...w, stats: { ...newStats(), lastReviewed: null }, srs: undefined, updatedAt: now })))
    setActivity({})
    setReviewLog([])
    setConjLog([])
    setCurriculum(emptyCurriculum())
    setHangul(emptyHangul())
    setSpeaking(emptySpeaking())
    setSentenceHistory({})
  }, [])

  const clearAll = useCallback(() => {
    const now = stamp()
    forgetWordClips(wordsRef.current, [])
    setWords((cur) => {
      setDeleted((d) => {
        const next = { ...d }
        for (const w of cur) next[w.korean] = now
        return next
      })
      return []
    })
    setActivity({})
    setReviewLog([])
    setConjLog([])
    setCurriculum(emptyCurriculum())
    setHangul(emptyHangul())
    setStories(emptyStories())
    setSpeaking(emptySpeaking())
    setSentenceHistory({})
    setFolders((cur) => {
      if (cur.length) {
        setDeletedFolders((d) => {
          const next = { ...d }
          for (const f of cur) next[f.id] = now
          return next
        })
      }
      return []
    })
  }, [])

  const applySyncPayload: Ctx['applySyncPayload'] = useCallback((p) => {
    observe(maxStamp(p.words, p.deleted, p.settingsUpdatedAt, p.folders, p.deletedFolders))
    setWords(p.words)
    setDeleted(p.deleted)
    setFolders(p.folders ?? [])
    setDeletedFolders(p.deletedFolders ?? {})
    if (p.particles) setParticles(p.particles)
    if (p.reviewLog) setReviewLog(p.reviewLog)
    if (p.conjLog) setConjLog(p.conjLog)
    if (p.curriculum) setCurriculum(p.curriculum)
    if (p.hangul) setHangul(p.hangul)
    if (p.stories) setStories(p.stories)
    if (p.speaking) setSpeaking(p.speaking)
    if (p.sentenceHistory) setSentenceHistory(p.sentenceHistory)
    setActivity(p.activity)
    setSettings((s) => {
      const incoming = stripLocalSettings(p.settings)
      return {
        ...s,
        ...incoming,
        checkOrder: incoming.checkOrder ? normalizeOrder(incoming.checkOrder) : s.checkOrder,
        settingsUpdatedAt: p.settingsUpdatedAt,
      }
    })
  }, [])

  const exportBackup: Ctx['exportBackup'] = useCallback(() => {
    const st = stateRef.current
    const backup = createBackup({
      words: st.words,
      settings: st.settings,
      activity: st.activity,
      folders: st.folders,
      particles: st.particles,
      reviewLog: st.reviewLog,
      conjLog: st.conjLog,
      deleted: st.deleted,
      deletedFolders: st.deletedFolders,
      curriculum: st.curriculum,
      hangul: st.hangul,
      stories: st.stories,
      speaking: st.speaking,
      sentenceHistory: st.sentenceHistory,
    })
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `hangul-studio-backup-${dateKey()}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [])

  const importBackup: Ctx['importBackup'] = useCallback(
    (json, mode) => {
      const incoming = parseBackup(json)
      const now = stamp()
      const cur = stateRef.current

      if (mode === 'replace') {
        const keepWords = new Set(incoming.words.map((w) => w.korean))
        const nextDeleted: Record<string, number> = { ...incoming.deleted }
        for (const w of cur.words) {
          if (!keepWords.has(w.korean)) nextDeleted[w.korean] = now
        }
        for (const k of keepWords) delete nextDeleted[k]

        const keepFolders = new Set((incoming.folders ?? []).map((f) => f.id))
        const nextDelFolders: Record<string, number> = { ...(incoming.deletedFolders ?? {}) }
        for (const f of cur.folders) {
          if (!keepFolders.has(f.id)) nextDelFolders[f.id] = now
        }
        for (const id of keepFolders) delete nextDelFolders[id]

        const replaced: SyncPayload = {
          ...incoming,
          words: incoming.words.map((w) => ({ ...w, updatedAt: w.updatedAt ?? now })),
          folders: (incoming.folders ?? []).map((f) => ({ ...f, updatedAt: f.updatedAt || now })),
          deleted: nextDeleted,
          deletedFolders: nextDelFolders,
          settingsUpdatedAt: incoming.settingsUpdatedAt || now,
        }
        applySyncPayload(replaced)
        if (!incoming.reviewLog) setReviewLog([])
        if (!incoming.conjLog) setConjLog([])
        if (!incoming.curriculum) setCurriculum(emptyCurriculum())
        if (!incoming.hangul) setHangul(emptyHangul())
        if (!incoming.stories) setStories(emptyStories())
        if (!incoming.speaking) setSpeaking(emptySpeaking())
        if (!incoming.sentenceHistory) setSentenceHistory({})
        return { words: incoming.words.length }
      }

      // Merge-Modus: beim manuellen Import sollen Wörter aus der Sicherung auch nach lokalem Löschen wiederhergestellt werden können
      const localDeleted = { ...cur.deleted }
      for (const w of incoming.words) delete localDeleted[w.korean]
      const localDelFolders = { ...cur.deletedFolders }
      for (const f of incoming.folders ?? []) delete localDelFolders[f.id]

      const localPayload: SyncPayload = {
        app: 'hangul-studio',
        kind: 'sync',
        version: 3,
        updatedAt: now,
        words: cur.words,
        deleted: localDeleted,
        activity: cur.activity,
        settings: stripLocalSettings(cur.settings),
        settingsUpdatedAt: cur.settings.settingsUpdatedAt ?? 0,
        folders: cur.folders,
        deletedFolders: localDelFolders,
        particles: cur.particles,
        reviewLog: cur.reviewLog,
        conjLog: cur.conjLog,
        curriculum: cur.curriculum,
        hangul: cur.hangul,
        stories: cur.stories,
        speaking: cur.speaking,
        sentenceHistory: cur.sentenceHistory,
      }
      const merged = mergePayloads(localPayload, incoming)
      applySyncPayload(merged)
      return { words: incoming.words.length }
    },
    [applySyncPayload],
  )

  const value = useMemo<Ctx>(
    () => ({
      words,
      settings,
      activity,
      deleted,
      folders,
      deletedFolders,
      addFolder,
      renameFolder,
      setFolderPaused,
      deleteFolder,
      moveWords,
      addTagToWords,
      convertChapterTags,
      particles,
      updateParticles,
      curriculum,
      updateCurriculum,
      hangul,
      updateHangul,
      stories,
      updateStories,
      speaking,
      updateSpeaking,
      sentenceHistory,
      updateSentenceHistory,
      applySyncPayload,
      updateSettings,
      addWord,
      addWords,
      updateWord,
      markWordsSeen,
      deleteWord,
      recordReview,
      reviseReview,
      reviewLog,
      conjLog,
      recordConj,
      reviseConj,
      retention,
      resetStats,
      clearAll,
      exportBackup,
      importBackup,
    }),
    [
      words,
      settings,
      activity,
      deleted,
      folders,
      deletedFolders,
      addFolder,
      renameFolder,
      setFolderPaused,
      deleteFolder,
      moveWords,
      addTagToWords,
      convertChapterTags,
      particles,
      updateParticles,
      curriculum,
      updateCurriculum,
      hangul,
      updateHangul,
      stories,
      updateStories,
      speaking,
      updateSpeaking,
      sentenceHistory,
      updateSentenceHistory,
      applySyncPayload,
      updateSettings,
      addWord,
      addWords,
      updateWord,
      markWordsSeen,
      deleteWord,
      recordReview,
      reviseReview,
      reviewLog,
      conjLog,
      recordConj,
      reviseConj,
      retention,
      resetStats,
      clearAll,
      exportBackup,
      importBackup,
    ],
  )

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
