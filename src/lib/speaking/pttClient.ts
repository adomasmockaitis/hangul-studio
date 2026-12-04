/**
 * Push-to-Talk-Fallback (SPEC-v3 5.3): Aufnahme → generateContent mit Audio-Input
 * (Gesprächsverlauf + Szenario-Prompt, JSON: Transkript, Antwort ko + de) → Wiedergabe über speech.ts.
 * Läuft ohne WebSocket und dient als automatischer Ersatz, wenn die Live-Verbindung nicht klappt.
 */
import type { Scenario } from '../../data/scenarios'
import { AiAuthError, AiUnavailableError, aiRouter, responseText, stripJsonFence, type AiRouter, type GenerateBody } from '../aiRouter'
import { bytesToBase64, pcmChunksToWav, syllableCount } from '../audio/ttsText'
import { Emitter } from './emitter'
import { MIN_SAMPLES, TARGET_RATE, startRecording, type Recording } from './mic'
import { buildCallInstruction } from './session'
import type { CallClient, CallEvents, CallState, Turn } from './types'

export const PTT_RULES =
  "The learner's turn arrives as an audio recording. Answer ONLY with JSON: " +
  '{"heard":"exact Hangul transcription of what the learner said (empty string if nothing intelligible)",' +
  '"replyKo":"your in-role reply in Korean (1-2 short sentences)","replyDe":"German translation of replyKo"}. ' +
  'The German text is allowed ONLY inside replyDe. Do not correct mistakes in replyKo.'

export const PTT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    heard: { type: 'STRING' },
    replyKo: { type: 'STRING' },
    replyDe: { type: 'STRING' },
  },
  required: ['heard', 'replyKo', 'replyDe'],
}

export interface PttReply {
  heard: string
  replyKo: string
  replyDe: string
}

/** Liest die Modellantwort robust; reiner Text mit Hangul gilt als Antwort ohne Übersetzung. */
export function parsePttReply(raw: string | null | undefined): PttReply | null {
  if (!raw) return null
  const text = stripJsonFence(raw)
  const tryParse = (s: string): PttReply | null => {
    try {
      const o = JSON.parse(s) as Record<string, unknown>
      const replyKo = typeof o.replyKo === 'string' ? o.replyKo.trim() : ''
      if (!replyKo) return null
      return {
        heard: typeof o.heard === 'string' ? o.heard.trim() : '',
        replyKo,
        replyDe: typeof o.replyDe === 'string' ? o.replyDe.trim() : '',
      }
    } catch {
      return null
    }
  }
  const direct = tryParse(text)
  if (direct) return direct
  const a = text.indexOf('{')
  const b = text.lastIndexOf('}')
  if (a >= 0 && b > a) {
    const inner = tryParse(text.slice(a, b + 1))
    if (inner) return inner
  }
  return /[\uAC00-\uD7A3]/.test(text) && !text.includes('{') ? { heard: '', replyKo: text.trim(), replyDe: '' } : null
}

/** Gesprächsverlauf + neue Audio-Aufnahme als generateContent-Inhalt. */
export function buildPttContents(history: readonly Pick<Turn, 'role' | 'text'>[], wavBase64: string): GenerateBody['contents'] {
  const contents: GenerateBody['contents'] = []
  const past = history.filter((t) => t.text.trim())
  if (past.length && past[0].role === 'model') {
    contents.push({ role: 'user', parts: [{ text: '(Der Anruf beginnt.)' }] })
  }
  for (const t of past) contents.push({ role: t.role === 'user' ? 'user' : 'model', parts: [{ text: t.text.trim() }] })
  contents.push({
    role: 'user',
    parts: [{ inlineData: { mimeType: 'audio/wav', data: wavBase64 } }, { text: 'Das ist meine Antwort als Aufnahme.' }],
  })
  return contents
}

/** Geschätzte Sprechdauer der Antwort (für die Zustandsanzeige) */
export function estimateSpeechMs(text: string, slow: boolean): number {
  return Math.round(600 + syllableCount(text) * (slow ? 420 : 300))
}

export interface PttOptions {
  scenario: Scenario
  activeWords?: readonly string[]
  slow?: boolean
  /** bisheriger Gesprächsverlauf (z. B. nach dem Wechsel von Live) */
  history?: readonly Turn[]
}

export interface PttDeps {
  router?: Pick<AiRouter, 'generate'>
  record?: typeof startRecording
  /** Antwort vorlesen; Standard: speech.ts (Gemini-Stimme, sonst Systemstimme) */
  speak?: (text: string, slow: boolean) => void
}

async function defaultSpeak(text: string, slow: boolean) {
  const mod = await import('../speech')
  if (slow) mod.speakSlow(text)
  else mod.speakSentence(text)
}

function errorMessage(e: unknown): string {
  if (e instanceof AiAuthError) return e.message
  if (e instanceof AiUnavailableError) return 'Gerade ist kein KI-Modell erreichbar. Bitte versuche es gleich noch einmal.'
  return 'Die Antwort konnte nicht verarbeitet werden. Bitte versuche es noch einmal.'
}

export class PttClient extends Emitter<CallEvents> implements CallClient {
  readonly mode = 'ptt' as const
  private readonly opts: PttOptions
  private readonly deps: PttDeps
  private readonly history: Turn[]
  private slow: boolean
  private muted = false
  private state: CallState = 'idle'
  private turnId: number
  private recording: Recording | null = null
  private starting: Promise<void> | null = null
  private busy = false
  private stopped = false
  private speakTimer: ReturnType<typeof setTimeout> | undefined
  private levelTimer: ReturnType<typeof setInterval> | undefined
  private abort = new AbortController()

  constructor(opts: PttOptions, deps: PttDeps = {}) {
    super()
    this.opts = opts
    this.deps = deps
    this.slow = !!opts.slow
    this.history = [...(opts.history ?? [])]
    this.turnId = this.history.reduce((m, t) => Math.max(m, t.id), 0)
  }

  get isRecording() {
    return !!this.recording || !!this.starting
  }

  private setState(s: CallState) {
    if (this.state === s) return
    this.state = s
    this.emit('state', s)
  }

  private say(text: string, de?: string) {
    const id = ++this.turnId
    const turn: Turn = { id, role: 'model', text, final: true, ...(de ? { de } : {}) }
    this.history.push(turn)
    this.emit('transcript', { id, role: 'model', text, final: true, de })
    this.speakAloud(text)
  }

  private speakAloud(text: string) {
    this.setState('speaking')
    clearInterval(this.levelTimer)
    let t = 0
    this.levelTimer = setInterval(() => {
      t += 1
      this.emit('level', { user: 0, model: 0.35 + 0.3 * Math.abs(Math.sin(t / 2.2)) })
    }, 90)
    try {
      if (this.deps.speak) this.deps.speak(text, this.slow)
      else void defaultSpeak(text, this.slow).catch(() => undefined)
    } catch {
      /* Wiedergabe-Fehler stören das Gespräch nicht */
    }
    clearTimeout(this.speakTimer)
    this.speakTimer = setTimeout(() => {
      clearInterval(this.levelTimer)
      this.emit('level', { user: 0, model: 0 })
      if (!this.stopped) this.setState('listening')
    }, estimateSpeechMs(text, this.slow))
  }

  async start(): Promise<void> {
    this.stopped = false
    this.abort = new AbortController()
    this.setState('connecting')
    if (!this.history.length) this.say(this.opts.scenario.openingLine.ko, this.opts.scenario.openingLine.de)
    else this.setState('listening')
  }

  /** Taste gedrückt / Mikro-Button angetippt: Aufnahme beginnt. */
  async holdStart(): Promise<void> {
    if (this.stopped || this.busy || this.isRecording || this.muted) return
    clearTimeout(this.speakTimer)
    clearInterval(this.levelTimer)
    if (!this.deps.speak) {
      void import('../speech').then((m) => m.stopSpeech()).catch(() => undefined)
    }
    const record = this.deps.record ?? startRecording
    this.starting = (async () => {
      try {
        const rec = await record({
          onLevel: (l) => this.emit('level', { user: l, model: 0 }),
          onAutoStop: () => void this.holdEnd(),
        })
        if (this.stopped) {
          rec.cancel()
          return
        }
        this.recording = rec
        this.setState('listening')
      } catch (e) {
        if (!this.stopped) {
          this.emit('error', e instanceof Error ? e.message : 'Das Mikrofon konnte nicht gestartet werden.')
        }
      }
    })()
    await this.starting
    this.starting = null
  }

  /** Taste losgelassen / erneut getippt: Aufnahme wird gesendet. */
  async holdEnd(): Promise<void> {
    if (this.starting) await this.starting
    const rec = this.recording
    if (!rec) return
    this.recording = null
    const pcm = rec.stop()
    this.emit('level', { user: 0, model: 0 })
    if (this.stopped) return
    if (pcm.length < MIN_SAMPLES) {
      this.emit('error', 'Das war zu kurz – halte die Taste beim Sprechen gedrückt.')
      this.setState('listening')
      return
    }
    await this.respond(pcm)
  }

  private async respond(pcm: Int16Array) {
    this.busy = true
    this.setState('thinking')
    try {
      const wav = bytesToBase64(pcmChunksToWav([pcm], TARGET_RATE))
      const body: GenerateBody = {
        contents: buildPttContents(this.history, wav),
        systemInstruction: { parts: [{ text: `${buildCallInstruction(this.opts.scenario, { activeWords: this.opts.activeWords, slow: this.slow })}\n${PTT_RULES}` }] },
        generationConfig: { responseMimeType: 'application/json', responseSchema: PTT_SCHEMA },
      }
      const router = this.deps.router ?? aiRouter
      const res = await router.generate('heavyReasoning', body, { budgetMs: 35_000, timeoutMs: 20_000, signal: this.abort.signal })
      if (this.stopped) return
      const reply = parsePttReply(responseText(res.data))
      if (!reply) throw new Error('Keine auswertbare Antwort')
      if (reply.heard) {
        const id = ++this.turnId
        this.history.push({ id, role: 'user', text: reply.heard, final: true })
        this.emit('transcript', { id, role: 'user', text: reply.heard, final: true })
      }
      this.say(reply.replyKo, reply.replyDe || undefined)
    } catch (e) {
      if (!this.stopped) {
        this.emit('error', errorMessage(e))
        this.setState('listening')
      }
    } finally {
      this.busy = false
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted
  }

  setSlow(slow: boolean) {
    this.slow = slow
  }

  stop() {
    this.stopped = true
    this.abort.abort()
    clearTimeout(this.speakTimer)
    clearInterval(this.levelTimer)
    this.recording?.cancel()
    this.recording = null
    void import('../speech').then((m) => m.stopSpeech()).catch(() => undefined)
    this.setState('ended')
    this.clearHandlers()
  }
}
