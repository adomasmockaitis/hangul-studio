/**
 * Gemini-Live-Gespräch (WebSocket, SPEC-v3 5.3 primär):
 *  - Verbindung nur über Ephemeral Token (aiRouter.createEphemeralToken) – nie mit API-Key in der URL
 *  - Modellkette „liveAudio“ aus aiModels (aiRouter.liveOrder) mit Fallback auf das nächste Modell
 *  - setup: systemInstruction aus dem Szenario, Audio-Antwort, Ein- und Ausgabe-Transkription
 *  - Mikrofon 16 kHz PCM16 → realtimeInput; Antwort 24 kHz → AudioPlayer; interrupted leert die Wiedergabe
 *  - Thinking-Text-Parts in modelTurn werden ignoriert (nur Audio + outputTranscription zählen)
 */
import type { Scenario } from '../../data/scenarios'
import { AiAuthError, AiHttpError, aiRouter, type BreakReason } from '../aiRouter'
import { decodeGeminiAudio, type Pcm16 } from '../audio/geminiAudio'
import { LIVE_WS_CONSTRAINED, liveWsUrl } from '../audio/liveTts'
import { int16ToBase64 } from '../audio/ttsText'
import { Emitter } from './emitter'
import { MicError, startMic, type MicHandle, type MicOptions } from './mic'
import { AudioPlayer } from './player'
import { buildCallInstruction, openingInstruction, SLOW_SUFFIX } from './session'
import type { CallClient, CallEvents, CallState } from './types'

export { LIVE_WS_CONSTRAINED }

/** Keines der Live-Modelle ist erreichbar → Aufrufer wechselt auf Push-to-Talk */
export class LiveUnavailableError extends Error {
  readonly tried: { model: string; reason: string }[]
  constructor(tried: { model: string; reason: string }[]) {
    super(tried.length ? `Live-Verbindung nicht möglich (${tried.map((t) => `${t.model}: ${t.reason}`).join('; ')})` : 'Alle Live-Modelle pausieren gerade')
    this.name = 'LiveUnavailableError'
    this.tried = tried
  }
}

// ---------- reine Protokoll-Helfer (getestet) ----------

export function buildSetupMessage(model: string, instruction: string, voice: string): Record<string, unknown> {
  return {
    setup: {
      model: `models/${model}`,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      },
      systemInstruction: { parts: [{ text: instruction }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
  }
}

export interface ParsedServerMessage {
  setupComplete: boolean
  /** Audio-Stücke der Modellantwort (Thinking-Text-Parts bewusst nicht enthalten) */
  audio: { mimeType: string; data: string }[]
  inputText: string
  outputText: string
  turnComplete: boolean
  interrupted: boolean
  goAway: boolean
}

export function parseServerMessage(msg: Record<string, unknown>): ParsedServerMessage {
  const out: ParsedServerMessage = {
    setupComplete: 'setupComplete' in msg,
    audio: [],
    inputText: '',
    outputText: '',
    turnComplete: false,
    interrupted: false,
    goAway: 'goAway' in msg,
  }
  const sc = msg.serverContent as
    | {
        modelTurn?: { parts?: { text?: string; inlineData?: { mimeType?: string; data?: string } }[] }
        inputTranscription?: { text?: string }
        outputTranscription?: { text?: string }
        turnComplete?: boolean
        interrupted?: boolean
      }
    | undefined
  if (!sc) return out
  for (const p of sc.modelTurn?.parts ?? []) {
    if (p.inlineData?.data) out.audio.push({ mimeType: p.inlineData.mimeType ?? 'audio/L16;rate=24000', data: p.inlineData.data })
  }
  out.inputText = sc.inputTranscription?.text ?? ''
  out.outputText = sc.outputTranscription?.text ?? ''
  out.turnComplete = !!sc.turnComplete
  out.interrupted = !!sc.interrupted
  return out
}

/** Ordnet einen Verbindungsabbruch einem Circuit-Breaker-Grund zu (1007/1008 = Modell lehnt Setup ab). */
export function closeReason(code: number): BreakReason {
  return code === 1007 || code === 1008 || code === 4004 ? 'gone' : 'overloaded'
}

async function decodeWsPayload(data: unknown): Promise<string> {
  if (typeof data === 'string') return data
  if (typeof Blob !== 'undefined' && data instanceof Blob) return data.text()
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data)
  if (ArrayBuffer.isView(data)) return new TextDecoder().decode(data)
  return String(data ?? '')
}

// ---------- Client ----------

export interface LiveClientOptions {
  scenario: Scenario
  activeWords?: readonly string[]
  slow?: boolean
  voice?: string
}

export interface LiveDeps {
  createToken?: () => Promise<string>
  WebSocketImpl?: typeof WebSocket
  models?: () => string[]
  report?: (model: string, ok: boolean, reason?: BreakReason) => void
  startMic?: (opts: MicOptions) => Promise<MicHandle>
  createPlayer?: () => AudioPlayer
}

const CONNECT_TIMEOUT_MS = 10_000
const LEVEL_INTERVAL_MS = 70

export class LiveClient extends Emitter<CallEvents> implements CallClient {
  readonly mode = 'live' as const
  private readonly opts: LiveClientOptions
  private readonly deps: LiveDeps
  private ws: WebSocket | null = null
  private mic: MicHandle | null = null
  private readonly player: AudioPlayer
  private ready = false
  private stopped = false
  private muted = false
  private slow: boolean
  private state: CallState = 'idle'
  private levelTimer: ReturnType<typeof setInterval> | undefined
  private userLevel = 0
  private turnId = 0
  private userText = ''
  private modelText = ''
  private userTurn = 0
  private modelTurn = 0
  private modelTurnOpen = false
  /** Modell, mit dem die Verbindung steht */
  model: string | null = null

  constructor(opts: LiveClientOptions, deps: LiveDeps = {}) {
    super()
    this.opts = opts
    this.deps = deps
    this.slow = !!opts.slow
    this.player = deps.createPlayer ? deps.createPlayer() : new AudioPlayer()
  }

  private setState(s: CallState) {
    if (this.state === s) return
    this.state = s
    this.emit('state', s)
  }

  /** Verbindet mit dem ersten erreichbaren Live-Modell. Wirft LiveUnavailableError oder MicError. */
  async start(): Promise<void> {
    this.stopped = false
    this.setState('connecting')
    await this.player.resume()

    const router = aiRouter
    const order = (this.deps.models ?? (() => router.liveOrder()))()
    const report = this.deps.report ?? ((m: string, ok: boolean, r?: BreakReason) => router.reportLive(m, ok, r))
    if (!order.length) {
      this.setState('ended')
      throw new LiveUnavailableError([])
    }

    let mic: MicHandle
    try {
      mic = await (this.deps.startMic ?? startMic)({
        onChunk: (pcm) => this.sendAudio(pcm),
        onLevel: (l) => {
          this.userLevel = l
        },
      })
    } catch (e) {
      this.setState('ended')
      throw e instanceof MicError ? e : new MicError('failed', 'Das Mikrofon konnte nicht gestartet werden.')
    }
    if (this.stopped) {
      mic.stop()
      this.setState('ended')
      return
    }
    this.mic = mic
    this.mic.setMuted(this.muted)

    const tried: { model: string; reason: string }[] = []
    for (const model of order) {
      if (this.stopped) break
      try {
        await this.connect(model)
        if (this.stopped) return
        report(model, true)
        this.model = model
        this.ready = true
        this.levelTimer = setInterval(() => this.emitLevel(), LEVEL_INTERVAL_MS)
        this.setState('thinking')
        this.send({ clientContent: { turns: [{ role: 'user', parts: [{ text: openingInstruction(this.opts.scenario) }] }], turnComplete: true } })
        return
      } catch (e) {
        if (this.stopped) return
        if (e instanceof AiAuthError || (e instanceof AiHttpError && (e.status === 401 || e.status === 403))) {
          this.mic.stop()
          this.mic = null
          this.setState('ended')
          throw e
        }
        const reason = e instanceof CloseError ? closeReason(e.code) : 'overloaded'
        report(model, false, reason)
        tried.push({ model, reason: e instanceof Error ? e.message : String(e) })
      }
    }
    this.mic.stop()
    this.mic = null
    this.setState('ended')
    throw new LiveUnavailableError(tried)
  }

  private connect(model: string): Promise<void> {
    const WS = this.deps.WebSocketImpl ?? (typeof WebSocket !== 'undefined' ? WebSocket : undefined)
    if (!WS) return Promise.reject(new Error('WebSocket ist in dieser Umgebung nicht verfügbar'))
    const createToken = this.deps.createToken ?? (() => aiRouter.createEphemeralToken())
    const instruction = buildCallInstruction(this.opts.scenario, { activeWords: this.opts.activeWords, slow: this.slow })
    const voice = this.opts.voice ?? 'Kore'

    return createToken().then((token) => {
      if (this.stopped) return Promise.reject(new Error('Abgebrochen'))
      return new Promise<void>((resolve, reject) => {
        const ws = new WS(liveWsUrl(token))
        this.ws = ws
        let settled = false
        const fail = (err: Error) => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          ws.onclose = null
          ws.onerror = null
          ws.onmessage = null
          try {
            ws.close()
          } catch {
            /* schon zu */
          }
          if (this.ws === ws) this.ws = null
          reject(err)
        }
        const timer = setTimeout(() => fail(new Error('Verbindung: Zeitüberschreitung')), CONNECT_TIMEOUT_MS)
        ws.onerror = () => fail(new Error('WebSocket-Fehler'))
        ws.onclose = (e) => {
          if (!settled) return fail(new CloseError(e.code, `Verbindung geschlossen (${e.code}${e.reason ? ': ' + e.reason : ''})`))
          this.handleClosed(e.code)
        }
        // Nachrichten strikt in Ankunftsreihenfolge verarbeiten (Blob.text() ist asynchron)
        let queue: Promise<void> = Promise.resolve()
        ws.onmessage = (ev) => {
          queue = queue.then(async () => {
            let msg: Record<string, unknown>
            try {
              msg = JSON.parse(await decodeWsPayload(ev.data)) as Record<string, unknown>
            } catch {
              return
            }
            if ('setupComplete' in msg) {
              if (!settled) {
                settled = true
                clearTimeout(timer)
                resolve()
              }
              return
            }
            this.handleMessage(msg)
          })
        }
        ws.onopen = () => ws.send(JSON.stringify(buildSetupMessage(model, instruction, voice)))
      })
    })
  }

  private send(obj: unknown) {
    const ws = this.ws
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj))
  }

  private sendAudio(pcm: Int16Array) {
    if (!this.ready || this.muted || this.stopped) return
    this.send({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: int16ToBase64(pcm) } } })
  }

  private emitLevel() {
    this.emit('level', { user: this.muted ? 0 : this.userLevel, model: this.player.level() })
  }

  // ----- Nachrichten -----

  private emitTurn(role: 'user' | 'model', final: boolean) {
    const text = role === 'user' ? this.userText : this.modelText
    if (!text.trim() && !final) return
    const id = role === 'user' ? this.userTurn : this.modelTurn
    if (final && !text.trim()) return
    this.emit('transcript', { id, role, text: text.trim(), final })
  }

  private finishUser() {
    if (!this.userText.trim()) {
      this.userText = ''
      return
    }
    this.emitTurn('user', true)
    this.userText = ''
  }

  private finishModel() {
    this.modelTurnOpen = false
    if (!this.modelText.trim()) {
      this.modelText = ''
      return
    }
    this.emitTurn('model', true)
    this.modelText = ''
  }

  private handleMessage(msg: Record<string, unknown>) {
    const m = parseServerMessage(msg)
    if (m.inputText) {
      // Nutzer spricht → laufende Modell-Antwort ist abgeschlossen bzw. unterbrochen
      if (this.modelText || this.modelTurnOpen) this.finishModel()
      if (!this.userText) this.userTurn = ++this.turnId
      this.userText += m.inputText
      this.emitTurn('user', false)
      this.setState('listening')
    }
    if (m.audio.length || m.outputText) {
      if (this.userText) this.finishUser()
      if (!this.modelTurnOpen) {
        this.modelTurn = ++this.turnId
        this.modelTurnOpen = true
      }
      this.setState('speaking')
    }
    for (const a of m.audio) {
      let pcm: Pcm16
      try {
        pcm = decodeGeminiAudio(a.mimeType, a.data)
      } catch {
        continue // defektes Audiopaket überspringen
      }
      this.player.enqueue(pcm)
    }
    if (m.outputText) {
      this.modelText += m.outputText
      this.emitTurn('model', false)
    }
    if (m.interrupted) {
      this.player.clear()
      this.finishModel()
      this.setState('listening')
    }
    if (m.turnComplete) {
      this.finishModel()
      this.setState('listening')
    }
    if (m.goAway) this.emit('error', 'Der Server beendet die Verbindung in Kürze.')
  }

  private handleClosed(code: number) {
    if (this.stopped) return
    clearInterval(this.levelTimer)
    this.levelTimer = undefined
    this.ws = null
    this.mic?.stop()
    this.mic = null
    this.player.clear()
    this.finishUser()
    this.finishModel()
    this.ready = false
    this.setState('ended')
    this.emit('error', `Die Live-Verbindung wurde beendet (Code ${code}).`)
  }

  // ----- Steuerung -----

  setMuted(muted: boolean) {
    this.muted = muted
    this.mic?.setMuted(muted)
    if (muted) this.userLevel = 0
  }

  /** Tempo: wirkt beim Verbindungsaufbau; während des Calls als Hinweis ohne Antwortzwang. */
  setSlow(slow: boolean) {
    if (slow === this.slow) return
    this.slow = slow
    const note = slow
      ? `(Note to the partner: ${SLOW_SUFFIX})`
      : '(Note to the partner: you may return to your normal slow A1 pace.)'
    this.send({ clientContent: { turns: [{ role: 'user', parts: [{ text: note }] }], turnComplete: false } })
  }

  stop() {
    if (this.stopped && !this.ws && !this.mic) return
    this.stopped = true
    this.ready = false
    this.modelTurnOpen = false
    clearInterval(this.levelTimer)
    this.levelTimer = undefined
    this.finishUser()
    this.finishModel()
    const ws = this.ws
    this.ws = null
    if (ws) {
      ws.onclose = null
      ws.onerror = null
      ws.onmessage = null
      try {
        ws.close()
      } catch {
        /* schon zu */
      }
    }
    this.mic?.stop()
    this.mic = null
    this.player.close()
    this.setState('ended')
    this.clearHandlers()
  }
}

class CloseError extends Error {
  readonly code: number
  constructor(code: number, message: string) {
    super(message)
    this.code = code
  }
}
