/**
 * Selbstheilendes KI-Routing (SPEC-v3 Abschnitt 6.2).
 *
 * - Fähigkeits-Profile statt fester Einzelmodelle (Ketten in aiModels.ts).
 * - Circuit Breaker: 429/503/404/Timeout → Modell sofort für einen Cooldown sperren und ohne Wartezeit
 *   das nächste probieren; 404 („no longer available“) sperrt für die ganze Sitzung.
 * - Das zuletzt erfolgreiche Modell je Profil wird gemerkt und zuerst probiert.
 * - Der API-Key geht ausschließlich über den Header `x-goog-api-key` – nie in URL, Logs oder Fehlermeldungen.
 * - Live-API im Browser über kurzlebige Ephemeral Tokens (Browser-WebSockets können keine Header setzen).
 */
import { API_BASE, EXCLUDED_MODELS, MODEL_CHAINS, type AiProfile, type ModelSpec } from './aiModels'

// ---------- Fehler ----------

export class AiHttpError extends Error {
  readonly status: number
  readonly model: string
  constructor(status: number, model: string, message: string) {
    super(message)
    this.name = 'AiHttpError'
    this.status = status
    this.model = model
  }
}

/** Kein Modell des Profils ist gerade erreichbar → Aufrufer nimmt den Offline-Fallback */
export class AiUnavailableError extends Error {
  readonly profile: AiProfile
  readonly tried: { model: string; reason: string }[]
  constructor(profile: AiProfile, tried: { model: string; reason: string }[]) {
    super(tried.length ? `Kein Modell für „${profile}“ erreichbar (${tried.map((t) => `${t.model}: ${t.reason}`).join('; ')})` : `Alle Modelle für „${profile}“ pausieren gerade`)
    this.name = 'AiUnavailableError'
    this.profile = profile
    this.tried = tried
  }
}

/** Ungültiger/fehlender Key o. Ä. – Modellwechsel hilft nicht */
export class AiAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AiAuthError'
  }
}

// ---------- Circuit Breaker ----------

export const COOLDOWN_MS = {
  rateLimit: 10 * 60_000,
  overloaded: 5 * 60_000,
  timeout: 5 * 60_000,
  /** 404 / nicht unterstützt: für die ganze Sitzung */
  gone: Number.POSITIVE_INFINITY,
} as const

export type BreakReason = keyof typeof COOLDOWN_MS

export interface BreakerEntry {
  until: number
  reason: BreakReason
}

/** Ordnet einen Fehler einem Cooldown zu; null = nicht wechselbar (sofort weiterreichen) */
export function classifyError(e: unknown): BreakReason | null {
  if (e instanceof AiHttpError) {
    if (e.status === 429) return 'rateLimit'
    if (e.status === 404) return 'gone'
    if (e.status === 408 || e.status === 0) return 'timeout'
    if (e.status >= 500) return 'overloaded'
    if (e.status === 400 && /not supported|no longer available|not found|thinking level/i.test(e.message)) return 'gone'
    return null
  }
  if (e instanceof Error && (e.name === 'AbortError' || e.name === 'TimeoutError')) return 'timeout'
  if (e instanceof TypeError) return 'timeout' // Netzwerkfehler (fetch failed)
  return null
}

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function browserStore(): KeyValueStore | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

const LAST_KEY = (p: AiProfile) => `hangul-studio-v2:ai-last:${p}`

// ---------- Status (für die KI-Statuspille) ----------

export type AiState = 'idle' | 'connecting' | 'ready' | 'offline'
export interface AiStatus {
  state: AiState
  profile?: AiProfile
  model?: string
  ms?: number
  note?: string
}

// ---------- Router ----------

export interface RouterDeps {
  fetch?: typeof fetch
  now?: () => number
  store?: KeyValueStore | null
}

export interface GenerateOptions {
  /** Zeitlimit pro Modellversuch (ms) */
  timeoutMs?: number
  /** Gesamtbudget über alle Modellwechsel (ms) */
  budgetMs?: number
  /** Wird bei jedem Modellwechsel aufgerufen (für Statusanzeigen) */
  onSwitch?: (from: string, to: string | null, reason: BreakReason) => void
  signal?: AbortSignal
}

export interface GenerateResult<T = unknown> {
  model: string
  ms: number
  data: T
}

export interface GeminiPart {
  text?: string
  inlineData?: { mimeType: string; data: string }
}

export interface GenerateBody {
  contents: { role?: string; parts: GeminiPart[] }[]
  generationConfig?: Record<string, unknown>
  systemInstruction?: { parts: GeminiPart[] }
}

const DEFAULT_TIMEOUT_MS = 20_000

export class AiRouter {
  private apiKey = ''
  private readonly breaker = new Map<string, BreakerEntry>()
  private status: AiStatus = { state: 'idle' }
  private readonly listeners = new Set<() => void>()
  private readonly fetchFn: typeof fetch
  private readonly now: () => number
  private readonly store: KeyValueStore | null

  constructor(deps: RouterDeps = {}) {
    this.fetchFn = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
    this.now = deps.now ?? (() => Date.now())
    this.store = deps.store === undefined ? browserStore() : deps.store
  }

  // ----- Konfiguration -----

  setApiKey(key: string) {
    const k = key.trim()
    if (k !== this.apiKey) {
      this.apiKey = k
      this.breaker.clear() // neuer Key → neue Kontingente
    }
  }

  hasKey() {
    return !!this.apiKey
  }

  // ----- Status -----

  getStatus = () => this.status
  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => {
      this.listeners.delete(l)
    }
  }
  private publish(s: AiStatus) {
    this.status = s
    this.listeners.forEach((l) => l())
  }

  // ----- Circuit Breaker -----

  /** Sperrt ein Modell für den passenden Cooldown */
  trip(model: string, reason: BreakReason) {
    this.breaker.set(model, { until: this.now() + COOLDOWN_MS[reason], reason })
  }

  isOpen(model: string): boolean {
    const b = this.breaker.get(model)
    if (!b) return false
    if (b.until <= this.now()) {
      this.breaker.delete(model)
      return false
    }
    return true
  }

  breakerState(): Record<string, BreakerEntry> {
    return Object.fromEntries([...this.breaker.entries()].filter(([m]) => this.isOpen(m)))
  }

  resetBreaker() {
    this.breaker.clear()
  }

  lastSuccess(profile: AiProfile): string | null {
    const m = this.store?.getItem(LAST_KEY(profile)) ?? null
    return m && !EXCLUDED_MODELS.includes(m) && MODEL_CHAINS[profile].some((s) => s.id === m) ? m : null
  }

  private remember(profile: AiProfile, model: string) {
    try {
      this.store?.setItem(LAST_KEY(profile), model)
    } catch {
      /* Speicher voll/gesperrt – egal */
    }
  }

  /** Probier-Reihenfolge: zuletzt erfolgreich → Kette; ohne ausgeschlossene und gesperrte Modelle */
  order(profile: AiProfile): ModelSpec[] {
    const chain = MODEL_CHAINS[profile].filter((s) => !EXCLUDED_MODELS.includes(s.id))
    const last = this.lastSuccess(profile)
    const sorted = last ? [...chain.filter((s) => s.id === last), ...chain.filter((s) => s.id !== last)] : chain
    return sorted.filter((s) => !this.isOpen(s.id))
  }

  // ----- REST -----

  private requireKey() {
    if (!this.apiKey) throw new AiAuthError('Kein Gemini-API-Key hinterlegt.')
  }

  /** Ein einzelner REST-Aufruf an ein Modell (Key nur im Header) */
  async callModel(model: string, method: string, body: unknown, timeoutMs = DEFAULT_TIMEOUT_MS, signal?: AbortSignal): Promise<unknown> {
    this.requireKey()
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    const onAbort = () => ctrl.abort()
    signal?.addEventListener('abort', onAbort)
    try {
      const res = await this.fetchFn(`${API_BASE}/v1beta/models/${encodeURIComponent(model)}:${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      })
      if (!res.ok) throw new AiHttpError(res.status, model, await errorMessage(res))
      return await res.json()
    } catch (e) {
      if (e instanceof AiHttpError) throw e
      if (ctrl.signal.aborted && !signal?.aborted) throw new AiHttpError(408, model, `Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)} s`)
      throw e
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
  }

  /**
   * Zentraler Aufruf eines Profils: probiert die Kette, wechselt bei wechselbaren Fehlern sofort
   * und sperrt das Modell per Circuit Breaker. Wirft AiUnavailableError, wenn nichts antwortet.
   */
  async generate(profile: AiProfile, body: GenerateBody, opts: GenerateOptions = {}): Promise<GenerateResult<GeminiResponse>> {
    this.requireKey()
    const order = this.order(profile).filter((s) => s.transport === 'rest')
    const deadline = opts.budgetMs ? this.now() + opts.budgetMs : Number.POSITIVE_INFINITY
    const tried: { model: string; reason: string }[] = []
    if (!order.length) {
      this.publish({ state: 'offline', profile, note: 'Alle Modelle pausieren' })
      throw new AiUnavailableError(profile, tried)
    }
    this.publish({ state: 'connecting', profile })
    for (let i = 0; i < order.length; i++) {
      const model = order[i].id
      const remaining = deadline - this.now()
      if (remaining < 300) break
      const t0 = this.now()
      try {
        const data = (await this.callModel(model, 'generateContent', body, Math.min(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS, remaining), opts.signal)) as GeminiResponse
        const ms = this.now() - t0
        this.remember(profile, model)
        this.publish({ state: 'ready', profile, model, ms })
        return { model, ms, data }
      } catch (e) {
        if (opts.signal?.aborted) throw e
        const reason = classifyError(e)
        if (!reason) {
          if (e instanceof AiHttpError && (e.status === 400 || e.status === 401 || e.status === 403) && /api key|permission|unauthenticated/i.test(e.message)) {
            this.publish({ state: 'offline', profile, note: 'API-Key ungültig' })
            throw new AiAuthError('Der Gemini-API-Key wurde abgelehnt. Bitte in den Einstellungen prüfen.')
          }
          throw e
        }
        this.trip(model, reason)
        tried.push({ model, reason })
        opts.onSwitch?.(model, order[i + 1]?.id ?? null, reason)
      }
    }
    this.publish({ state: 'offline', profile, note: 'Kein Modell erreichbar' })
    throw new AiUnavailableError(profile, tried)
  }

  /** Text-Antwort eines Profils */
  async text(profile: AiProfile, parts: GeminiPart[], opts: GenerateOptions & { system?: string; maxTokens?: number } = {}): Promise<GenerateResult<string>> {
    const body: GenerateBody = { contents: [{ role: 'user', parts }] }
    if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] }
    if (opts.maxTokens) body.generationConfig = { maxOutputTokens: opts.maxTokens }
    const r = await this.generate(profile, body, opts)
    return { ...r, data: responseText(r.data) }
  }

  /** Strukturierte JSON-Antwort (responseSchema); wirft, wenn die Antwort kein gültiges JSON ist */
  async json<T>(profile: AiProfile, parts: GeminiPart[], schema: Record<string, unknown>, opts: GenerateOptions & { system?: string } = {}): Promise<GenerateResult<T>> {
    const body: GenerateBody = { contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema } }
    if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] }
    const r = await this.generate(profile, body, opts)
    return { ...r, data: JSON.parse(stripJsonFence(responseText(r.data))) as T }
  }

  /** Sprachausgabe über die TTS-Kette; Audio als Base64 mit dem gelieferten mimeType (WAV oder rohes L16-PCM!) */
  async speak(text: string, voice: string, opts: GenerateOptions = {}): Promise<GenerateResult<{ mimeType: string; base64: string }>> {
    const body: GenerateBody = {
      contents: [{ parts: [{ text }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    }
    const r = await this.generate('tts', body, opts)
    const part = r.data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
    if (!part?.inlineData) throw new AiHttpError(502, r.model, 'Keine Audiodaten in der Antwort')
    return { ...r, data: { mimeType: part.inlineData.mimeType, base64: part.inlineData.data } }
  }

  /** Audio → koreanischer Text über die Transcribe-Kette */
  async transcribe(audio: { mimeType: string; base64: string }, prompt = 'Transkribiere diese koreanische Aufnahme. Gib nur den Hangul-Text aus.', opts: GenerateOptions = {}): Promise<GenerateResult<string>> {
    return this.text('transcribe', [{ inlineData: { mimeType: audio.mimeType, data: audio.base64 } }, { text: prompt }], opts)
  }

  // ----- Live API -----

  /**
   * Kurzlebiges Token für die Live API (v1alpha/auth_tokens). Der echte Key bleibt im Header;
   * die WebSocket-URL enthält nur das Einmal-Token.
   */
  async createEphemeralToken(opts: { uses?: number; ttlMs?: number; newSessionTtlMs?: number } = {}): Promise<string> {
    this.requireKey()
    const now = this.now()
    const res = await this.fetchFn(`${API_BASE}/v1alpha/auth_tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        uses: opts.uses ?? 1,
        expireTime: new Date(now + (opts.ttlMs ?? 30 * 60_000)).toISOString(),
        newSessionExpireTime: new Date(now + (opts.newSessionTtlMs ?? 60_000)).toISOString(),
      }),
    })
    if (!res.ok) throw new AiHttpError(res.status, 'auth_tokens', await errorMessage(res))
    const j = (await res.json()) as { name?: string }
    if (!j.name) throw new AiHttpError(502, 'auth_tokens', 'Kein Token erhalten')
    return j.name
  }

  /** Live-Modelle in Probier-Reihenfolge (für den Live-Client in Phase 7) */
  liveOrder(): string[] {
    return this.order('liveAudio').map((s) => s.id)
  }

  /** Meldet das Ergebnis eines Live-Verbindungsversuchs an Breaker und Gedächtnis */
  reportLive(model: string, ok: boolean, reason: BreakReason = 'overloaded') {
    if (ok) {
      this.remember('liveAudio', model)
      this.publish({ state: 'ready', profile: 'liveAudio', model })
    } else this.trip(model, reason)
  }

  // ----- Modell-Check (Einstellungen → KI & Modelle) -----

  /** models.list mit Header-Auth */
  async listModels(): Promise<{ id: string; methods: string[] }[]> {
    this.requireKey()
    const out: { id: string; methods: string[] }[] = []
    let pageToken = ''
    for (let page = 0; page < 5; page++) {
      const res = await this.fetchFn(`${API_BASE}/v1beta/models?pageSize=1000${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`, {
        headers: { 'x-goog-api-key': this.apiKey },
      })
      if (!res.ok) throw new AiHttpError(res.status, 'models.list', await errorMessage(res))
      const j = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[]; nextPageToken?: string }
      for (const m of j.models ?? []) out.push({ id: m.name.replace(/^models\//, ''), methods: m.supportedGenerationMethods ?? [] })
      if (!j.nextPageToken) break
      pageToken = j.nextPageToken
    }
    return out
  }

  /**
   * 1-Klick-Live-Check: jedes REST-Modell eines Profils mit einer Mini-Anfrage testen (inkl. Antwortzeit).
   * Aktualisiert den Circuit Breaker entsprechend. Live-Modelle prüft der Live-Client selbst.
   */
  async liveCheck(profiles: AiProfile[] = ['fastVision', 'heavyReasoning', 'lightText', 'transcribe', 'tts'], onResult?: (r: CheckResult) => void): Promise<CheckResult[]> {
    this.requireKey()
    const results: CheckResult[] = []
    const seen = new Set<string>()
    for (const profile of profiles) {
      for (const spec of MODEL_CHAINS[profile]) {
        if (spec.transport !== 'rest' || EXCLUDED_MODELS.includes(spec.id)) continue
        const key = `${profile}|${spec.id}`
        if (seen.has(key)) continue
        seen.add(key)
        const body: GenerateBody = profile === 'tts'
          ? { contents: [{ parts: [{ text: '네' }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }
          : { contents: [{ parts: [{ text: 'Antworte nur mit: ok' }] }], generationConfig: { maxOutputTokens: 8 } }
        const t0 = this.now()
        let r: CheckResult
        try {
          await this.callModel(spec.id, 'generateContent', body, 15_000)
          r = { profile, model: spec.id, ok: true, ms: this.now() - t0 }
          this.breaker.delete(spec.id)
        } catch (e) {
          const reason = classifyError(e)
          if (reason) this.trip(spec.id, reason)
          r = { profile, model: spec.id, ok: false, ms: this.now() - t0, status: e instanceof AiHttpError ? e.status : undefined, reason: reason ?? 'error' }
        }
        results.push(r)
        onResult?.(r)
      }
    }
    return results
  }
}

export interface CheckResult {
  profile: AiProfile
  model: string
  ok: boolean
  ms: number
  status?: number
  reason?: BreakReason | 'error'
}

// ---------- Antwort-Helfer ----------

export interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
}

export function responseText(r: GeminiResponse): string {
  return (r.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim()
}

/** Entfernt ```json-Zäune, falls ein Modell sie trotz JSON-Modus liefert */
export function stripJsonFence(t: string): string {
  const m = t.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return m ? m[1] : t.trim()
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { error?: { message?: string } }
    // Sicherheitsnetz: niemals etwas, das wie ein Key aussieht, in Fehlermeldungen übernehmen
    return (j?.error?.message ?? `HTTP ${res.status}`).replace(/AIza[0-9A-Za-z_-]{20,}/g, '[key]')
  } catch {
    return `HTTP ${res.status}`
  }
}

/** App-weite Router-Instanz */
export const aiRouter = new AiRouter()
