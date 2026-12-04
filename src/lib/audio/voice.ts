/**
 * Gemini-Stimme zur Laufzeit: Live-Verbindung (über Ephemeral Tokens), Gegenprüfung,
 * Warteschlange, Zwischenspeicher, TTS-Ersatzkette (über aiRouter) und Status je Text.
 * Die reine Logik steht in clips.ts; hier werden die echten Bausteine verbunden.
 */
import { MODEL_CHAINS } from '../aiModels'
import { aiRouter } from '../aiRouter'
import { getItem, setItem } from '../storage'
import { AudioSync, forgetSynced, removeRemote, type AudioRemote, type SyncMemory } from './audioSync'
import {
  ClipQueue, DEFAULT_GEMINI_VOICE, TTS_DAILY_LIMIT, baseVoice, canUseTts, clipKey, countTts, idbClipStore, isSlowVoice,
  langOfKey, produceClip, shouldSyncKey, slowVoice, textOfKey, ttsUsed,
  type Clip, type ClipLang, type Generator, type Priority, type QuotaState,
} from './clips'
import { b64ToBytes, bytesToB64, decodeOpus, encodeOpus, opusSupported } from './codec'
import { decodeGeminiAudio } from './geminiAudio'
import { LiveSession, verifyAudioLive, verifyAudioRest } from './liveTts'
import { SLOW_INSTRUCTION } from './ttsText'

export interface GeminiVoiceConfig {
  enabled: boolean
  voice: string
}

let cfg: GeminiVoiceConfig = { enabled: false, voice: DEFAULT_GEMINI_VOICE }

export function configureGeminiVoice(next: GeminiVoiceConfig) {
  cfg = next
  if (!next.enabled) {
    closeSession()
    queue.clear()
  }
  notify()
}

export const geminiVoiceActive = () => cfg.enabled && aiRouter.hasKey()
export const currentGeminiVoice = () => cfg.voice

/** Schließt eine offene Live-Sitzung (z. B. bei Key-Wechsel in den Einstellungen) */
export function resetLiveSession() {
  closeSession()
}

// ---------- Status (für die Anzeige je Wort) ----------

const listeners = new Set<() => void>()
let version = 0

function notify() {
  version++
  listeners.forEach((f) => f())
}

export function subscribeClips(f: () => void): () => void {
  listeners.add(f)
  return () => listeners.delete(f)
}

export const clipsVersion = () => version

/** Schlüssel aller gespeicherten Aufnahmen (beim Start einmal aus IndexedDB gelesen) */
const ready = new Set<string>()
let readyLoaded: Promise<void> | null = null

function loadReady(): Promise<void> {
  return (readyLoaded ??= store.keys().then((ks) => {
    ks.forEach((k) => ready.add(k))
    notify()
  }))
}

export type ClipStatus = 'ready' | 'pending' | 'failed' | 'missing' | 'off'

export function clipStatus(text: string, lang: ClipLang, voice = cfg.voice): ClipStatus {
  if (!geminiVoiceActive()) return 'off'
  const k = clipKey(voice, lang, text)
  if (ready.has(k)) return 'ready'
  if (queue.pending(k)) return 'pending'
  if (Date.now() - (failed.get(k) ?? 0) < RETRY_AFTER) return 'failed'
  return 'missing'
}

// ---------- Tageszähler TTS-Modelle (über storage.ts) ----------

const K_QUOTA = 'hangul-studio-v2:tts-quota'
const readQuota = (): QuotaState | null => getItem<QuotaState | null>(K_QUOTA, null)
const writeQuota = (q: QuotaState) => setItem(K_QUOTA, q)

/** Für die Anzeige: bekannte TTS-Modelle aus aiModels.ts und ihr heutiger Verbrauch */
export function ttsOverview(): { model: string; used: number; limit: number }[] {
  const q = readQuota()
  return MODEL_CHAINS.tts.map((spec) => ({ model: spec.id, used: ttsUsed(q, spec.id), limit: TTS_DAILY_LIMIT }))
}

// ---------- Live-Verbindung (eine, wird wiederverwendet; neu bei anderer Stimme oder anderem Modell) ----------

let session: { s: LiveSession; model: string; voice: string; ready: Promise<number> } | null = null
let idle: ReturnType<typeof setTimeout> | undefined

function closeSession() {
  clearTimeout(idle)
  session?.s.close()
  session = null
}

async function openLiveSession(model: string, voice: string): Promise<LiveSession | null> {
  if (!session || session.voice !== voice || session.model !== model) {
    closeSession()
    // Langsame Variante: gleiche Stimme, Anweisung „langsam und deutlich“
    const s = new LiveSession(model, baseVoice(voice), isSlowVoice(voice) ? SLOW_INSTRUCTION : undefined)
    session = { s, model, voice, ready: s.open() }
  }
  try {
    await session.ready
    return session.s
  } catch {
    closeSession()
    return null
  }
}

// ---------- Erzeugen ----------

/** Alle Bausteine nutzen dieselbe, beim Auftrag festgelegte Stimme */
function generator(voice: string, background: boolean): Generator {
  return {
    voice,
    async live(text) {
      let skipModel: string | null = null
      // Laufende Sitzung wiederverwenden, sofern Modell noch aktiv ist
      if (session && session.voice === voice && !aiRouter.isOpen(session.model)) {
        const activeModel = session.model
        try {
          await session.ready
          const r = await session.s.speak(text)
          if (!r.error && r.pcm.some((c) => c.length)) {
            aiRouter.reportLive(activeModel, true)
            return { pcm: r.pcm, rate: r.sampleRate, model: activeModel }
          }
          aiRouter.reportLive(activeModel, false, r.error === 'Zeitüberschreitung' ? 'timeout' : 'overloaded')
        } catch {
          aiRouter.reportLive(activeModel, false, 'overloaded')
        }
        closeSession()
        skipModel = activeModel
      }
      // Fallback-Kette über aiRouter.liveOrder() abarbeiten
      for (const model of aiRouter.liveOrder()) {
        if (model === skipModel) continue
        const s = await openLiveSession(model, voice)
        if (!s) {
          aiRouter.reportLive(model, false, 'overloaded')
          continue
        }
        const r = await s.speak(text)
        if (!r.error && r.pcm.some((c) => c.length)) {
          aiRouter.reportLive(model, true)
          return { pcm: r.pcm, rate: r.sampleRate, model }
        }
        closeSession()
        aiRouter.reportLive(model, false, r.error === 'Zeitüberschreitung' ? 'timeout' : 'overloaded')
      }
      return null
    },
    async heard(raw) {
      try {
        return await verifyAudioLive(raw.pcm, raw.rate)
      } catch {
        // Fallback auf REST-Transkription über aiRouter
        return verifyAudioRest(raw.pcm, raw.rate).catch(() => null)
      }
    },
    // Ersatzmodelle nur für normales Tempo (für langsam spielt die App die normale Aufnahme gedehnt ab)
    tts: !isSlowVoice(voice)
      ? async (text) => {
          const q = readQuota()
          const hasQuota = aiRouter.order('tts').some((spec) => canUseTts(q, spec.id, background))
          if (!hasQuota) return null
          try {
            const res = await aiRouter.speak(text, baseVoice(voice))
            writeQuota(countTts(readQuota(), res.model))
            const decoded = decodeGeminiAudio(res.data.mimeType, res.data.base64)
            if (!decoded.samples.length) return null
            return { pcm: [decoded.samples], rate: decoded.sampleRate, model: res.model }
          } catch {
            return null
          }
        }
      : undefined,
  }
}

const store = idbClipStore()
/** Schnellzugriff im Arbeitsspeicher (zuletzt gespielte Aufnahmen) */
const hot = new Map<string, Clip>()
const HOT_MAX = 200
const remember = (k: string, c: Clip) => {
  hot.delete(k)
  hot.set(k, c)
  if (hot.size > HOT_MAX) hot.delete(hot.keys().next().value as string)
}

/** Fehlgeschlagene Texte nicht ständig neu versuchen */
const failed = new Map<string, number>()
const RETRY_AFTER = 3_600_000
const queue = new ClipQueue()

export function hotClip(text: string, lang: ClipLang, voice = cfg.voice): Clip | null {
  return hot.get(clipKey(voice, lang, text)) ?? null
}

export async function cachedClip(text: string, lang: ClipLang, voice = cfg.voice): Promise<Clip | null> {
  const k = clipKey(voice, lang, text)
  const h = hot.get(k)
  if (h) return h
  const c = await store.get(k)
  if (c) {
    remember(k, c)
    if (!ready.has(k)) {
      ready.add(k)
      notify()
    }
  }
  return c
}

/**
 * Aufnahme holen oder erzeugen lassen; null, wenn Gemini aus ist oder es nicht klappt.
 * `voice` legt die Stimme fest (Standard: die eingestellte), `force` erlaubt Hörproben auch bei „Systemstimme“.
 */
export async function requestClip(text: string, lang: ClipLang, prio: Priority, opts: { voice?: string; force?: boolean; regenerate?: boolean } = {}): Promise<Clip | null> {
  const voice = opts.voice ?? cfg.voice
  if (!aiRouter.hasKey() || (!opts.force && !cfg.enabled) || !text.trim()) return null
  const k = clipKey(voice, lang, text)
  if (!opts.regenerate) {
    const c = await cachedClip(text, lang, voice)
    if (c) return c
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null
  if (prio === 'background' && Date.now() - (failed.get(k) ?? 0) < RETRY_AFTER) return null
  // Neues Gerät: erst schauen, ob es die Aufnahme schon im Abgleich gibt, dann erst erzeugen
  if (prio !== 'play' && !gateOpen) {
    await syncGate
    const c = await cachedClip(text, lang, voice)
    if (c && !opts.regenerate) return c
  }
  const kind: ProgressKind = isSlowVoice(voice) ? 'slow' : lang
  if (!queue.pending(k)) {
    if (!queue.size()) startBatch()
    batch.total[kind]++
  }
  const p = queue.add(k, prio, async () => {
    const t0 = Date.now()
    try {
      return await runJob()
    } finally {
      batch.done[kind]++
      batch.durations.push(Date.now() - t0)
      if (batch.durations.length > 12) batch.durations.shift()
      notify()
    }
  })
  notify()
  const clip = await p
  if (!queue.size()) batch.finishedAt = Date.now()
  notify()
  return clip

  async function runJob(): Promise<Clip | null> {
    if (!aiRouter.hasKey()) return null
    const { clip } = await produceClip(text, generator(voice, prio === 'background'))
    if (!clip) {
      failed.set(k, Date.now())
      return null
    }
    failed.delete(k)
    remember(k, clip)
    ready.add(k)
    await store.put(k, clip)
    if (opts.regenerate && syncer) {
      const memKey = `hangul-studio:audio-sync:${syncer.id}`
      setItem(memKey, forgetSynced(getItem<SyncMemory>(memKey, { known: {}, synced: [] }), [k]))
    }
    scheduleAudioPush()
    clearTimeout(idle)
    idle = setTimeout(() => { if (!queue.size()) closeSession() }, 30_000)
    return clip
  }
}

// ---------- Erst holen, dann erzeugen ----------

/** Offen, sobald der erste Abgleich gelaufen ist – oder nach kurzer Zeit, wenn kein Konto verbunden ist */
let gateOpen = typeof window === 'undefined'
let openGateFn: () => void = () => undefined
const syncGate = new Promise<void>((resolve) => {
  openGateFn = resolve
})

function openGate() {
  if (gateOpen) return
  gateOpen = true
  openGateFn()
}

if (typeof window !== 'undefined') {
  setTimeout(() => {
    // Ohne Ziel kein Warten; mit Konto läuft der Abgleich und öffnet selbst (spätestens nach 30 s trotzdem)
    if (!slots.account) openGate()
    else setTimeout(openGate, 25_000)
  }, 5_000)
}

// ---------- Fortschritt (Anzeige „Stimmen werden erstellt“) ----------

export type ProgressKind = ClipLang | 'slow'
const emptyCounts = (): Record<ProgressKind, number> => ({ ko: 0, de: 0, slow: 0 })
let batch = { total: emptyCounts(), done: emptyCounts(), startedAt: 0, finishedAt: 0, durations: [] as number[] }

function startBatch() {
  batch = { total: emptyCounts(), done: emptyCounts(), startedAt: Date.now(), finishedAt: 0, durations: batch.durations.slice(-6) }
}

export interface ClipProgress {
  total: Record<ProgressKind, number>
  done: Record<ProgressKind, number>
  remaining: number
  /** Geschätzte Restzeit in ms; null, solange noch nichts gemessen ist */
  etaMs: number | null
  running: boolean
  startedAt: number
  finishedAt: number
}

/** Stand der aktuellen Erzeugungs-Runde (seit die Warteschlange zuletzt leer war) */
export function clipProgress(): ClipProgress {
  const remaining = queue.size()
  const d = batch.durations
  const avg = d.length ? d.reduce((a, b) => a + b, 0) / d.length : null
  return {
    total: { ...batch.total },
    done: { ...batch.done },
    remaining,
    etaMs: avg === null ? null : Math.round(avg * remaining),
    running: remaining > 0,
    startedAt: batch.startedAt,
    finishedAt: batch.finishedAt,
  }
}

export function prefetchClips(items: { text: string; lang: ClipLang }[], prio: Priority = 'background', voice = cfg.voice) {
  if (!geminiVoiceActive()) return
  void loadReady().then(() => {
    for (const it of items) {
      if (clipStatus(it.text, it.lang, voice) === 'missing') void requestClip(it.text, it.lang, prio, { voice })
    }
  })
}

/** Alle Aufnahmen neu erzeugen; bis die neue fertig ist, spielt die alte */
export function regenerateClips(items: { text: string; lang: ClipLang }[]) {
  if (!geminiVoiceActive()) return
  failed.clear()
  for (const it of items) void requestClip(it.text, it.lang, 'background', { regenerate: true })
}

/** Fehlgeschlagene wieder zulassen (Knopf „Fehlende jetzt erstellen“) */
export function retryFailed() {
  failed.clear()
  notify()
}

export const clipQueueSize = () => queue.size()

export async function clipStats() {
  return store.stats()
}

/** Wie viele der Texte haben schon eine Aufnahme mit der eingestellten Stimme? */
export async function coverage(items: { text: string; lang: ClipLang }[]): Promise<Record<ClipLang, { ready: number; total: number }>> {
  await loadReady()
  const out: Record<ClipLang, { ready: number; total: number }> = { ko: { ready: 0, total: 0 }, de: { ready: 0, total: 0 } }
  for (const it of items) {
    out[it.lang].total++
    if (ready.has(clipKey(cfg.voice, it.lang, it.text))) out[it.lang].ready++
  }
  return out
}

/**
 * Aufnahmen gelöschter Wörter entfernen – auf dem Gerät (alle Stimmen) und im Konto-Abgleich.
 * Liefert die Zahl der gelöschten Aufnahmen auf dem Gerät.
 */
export async function forgetClips(items: { text: string; lang: ClipLang }[]): Promise<number> {
  if (!items.length) return 0
  const want = new Set(items.map((it) => `${it.lang}|${textOfKey(clipKey('', it.lang, it.text))}`))
  const local = (await store.keys()).filter((k) => want.has(`${langOfKey(k)}|${textOfKey(k)}`))
  // Im Abgleich auch die Aufnahmen der eingestellten Stimme, die evtl. nur ein anderes Gerät hat
  const remote = new Set(local)
  for (const it of items) {
    remote.add(clipKey(cfg.voice, it.lang, it.text))
    if (it.lang === 'ko') remote.add(clipKey(slowVoice(cfg.voice), it.lang, it.text))
  }
  await store.remove(local)
  for (const k of local) {
    ready.delete(k)
    hot.delete(k)
    failed.delete(k)
  }
  const r = slots.account
  if (syncer && r) {
    const memKey = `hangul-studio:audio-sync:${syncer.id}`
    setItem(memKey, forgetSynced(getItem<SyncMemory>(memKey, { known: {}, synced: [] }), [...remote]))
    void removeRemote(r, [...remote]).catch(() => undefined)
  }
  notify()
  return local.length
}

export async function clearClips() {
  hot.clear()
  failed.clear()
  ready.clear()
  await store.clear()
  notify()
}

// ---------- Abgleich der Aufnahmen zwischen Geräten (nur Hangul-Studio-Konto) ----------

const slots: { account: AudioRemote | null } = { account: null }
/** Texte der Vokabeln (Koreanisch und gekürztes Deutsch) – nur deren Aufnahmen werden abgeglichen */
let syncTexts: Set<string> | null = null

export function setSyncTexts(texts: Set<string>) {
  syncTexts = texts
}

let syncer: { id: string; s: AudioSync } | null = null
let syncBusy = false
let pushTimer: ReturnType<typeof setTimeout> | undefined

export interface AudioSyncInfo {
  active: boolean
  /** Browser kann kein Opus (dann bleiben Aufnahmen auf dem Gerät) */
  unsupported?: boolean
  lastSync: number | null
  error: string
  where: 'account' | null
}

let syncInfo: AudioSyncInfo = { active: false, lastSync: null, error: '', where: null }
export const audioSyncInfo = () => syncInfo

const codec = { encode: encodeOpus, decode: decodeOpus, toB64: bytesToB64, fromB64: b64ToBytes }

/** Konto als Ziel für die Aufnahmen setzen (null = nicht verbunden) */
export function setAudioRemote(slot: 'account', remote: AudioRemote | null) {
  slots[slot] = remote
  const r = slots.account
  if (!r) {
    syncer = null
    syncInfo = { active: false, lastSync: null, error: '', where: null }
    notify()
    return
  }
  if (syncer?.id === r.id) return
  const memKey = `hangul-studio:audio-sync:${r.id}`
  syncer = {
    id: r.id,
    s: new AudioSync({
      remote: r,
      store,
      codec,
      load: () => getItem<SyncMemory>(memKey, { known: {}, synced: [] }),
      save: (m) => setItem(memKey, m),
      // Abgeglichen werden nur die Vokabeln selbst (normal und langsam); Sätze und Beugungsformen bleiben auf dem Gerät
      filter: (k) => shouldSyncKey(k) && (!syncTexts || syncTexts.has(textOfKey(k))),
    }),
  }
  syncInfo = { active: true, lastSync: null, error: '', where: 'account' }
  notify()
  if (typeof window !== 'undefined') setTimeout(() => void syncAudioNow(), 800)
}

/** Holen und hochladen; leise bei Fehlern (die App funktioniert ohne Abgleich weiter) */
export async function syncAudioNow(): Promise<void> {
  const cur = syncer
  if (!cur || syncBusy) return
  if (!(await opusSupported())) {
    syncInfo = { ...syncInfo, unsupported: true }
    notify()
    return
  }
  syncBusy = true
  try {
    const added = await cur.s.pull()
    for (const k of added) ready.add(k)
    await cur.s.push()
    if (syncer === cur) syncInfo = { ...syncInfo, lastSync: Date.now(), error: '' }
  } catch (e) {
    if (syncer === cur) syncInfo = { ...syncInfo, error: e instanceof Error ? e.message : 'Abgleich fehlgeschlagen' }
  } finally {
    syncBusy = false
    openGate()
    notify()
  }
}

function scheduleAudioPush() {
  if (!syncer) return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => void syncAudioNow(), 20_000)
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  setInterval(() => { if (document.visibilityState === 'visible') void syncAudioNow() }, 10 * 60_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - (syncInfo.lastSync ?? 0) > 60_000) void syncAudioNow()
  })
}

// Beim Laden der App im Browser: vorhandene Aufnahmen kennen
if (typeof indexedDB !== 'undefined') void loadReady()
