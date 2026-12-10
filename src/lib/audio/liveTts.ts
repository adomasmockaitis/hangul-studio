/**
 * Vorlesen über die Gemini Live API (WebSocket mit kurzlebigem Ephemeral Token)
 * sowie Gegenprüfung per Live-Transkription oder REST-Transkription über aiRouter.
 */
import { LIVE_TRANSCRIBE_MODEL } from '../aiModels'
import { aiRouter, type AiRouter } from '../aiRouter'
import { decodeGeminiAudio } from './geminiAudio'
import { READ_ALOUD_INSTRUCTION, bytesToBase64, int16ToBase64, isVerbatim, pcmChunksToWav, resampleTo16k } from './ttsText'

/** Constrained-WebSocket-Endpunkt für Ephemeral Tokens (kein API-Key in der URL) */
export const LIVE_WS_CONSTRAINED =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained'

/** Baut die WebSocket-URL mit kurzlebigem Zugriffstoken */
export function liveWsUrl(ephemeralToken: string): string {
  return `${LIVE_WS_CONSTRAINED}?access_token=${encodeURIComponent(ephemeralToken.trim())}`
}

export interface SpeakResult {
  text: string
  /** Was das Modell laut eigener Mitschrift gesagt hat */
  transcript: string
  verbatim: boolean
  /** ms bis zum ersten Audio-Stück */
  firstAudioMs: number | null
  totalMs: number
  /** PCM 16 Bit Mono */
  pcm: Int16Array[]
  sampleRate: number
  /** Länge des empfangenen Audios */
  audioMs?: number
  /** Audiostücke, die erst nach „turnComplete“ kamen */
  lateChunks?: number
  error?: string
}

export interface LiveTransportDeps {
  /** Liefert ein kurzlebiges Token; Standard: aiRouter.createEphemeralToken() */
  createToken?: () => Promise<string>
  /** WebSocket-Konstruktor (für Tests überschreibbar) */
  WebSocketImpl?: typeof WebSocket
}

/** So lange nach „turnComplete“ noch auf nachgeschickte Stücke warten */
const LATE_GRACE_MS = 700

const VERIFY_REST_PROMPT =
  'Transkribiere exakt, was in dieser Aufnahme gesprochen wird – nur den gesprochenen Text in Originalsprache und Originalschrift (Koreanisch in Hangul), ohne Übersetzung, ohne Ergänzung. Ist etwas abgeschnitten, schreib nur den hörbaren Teil. Nichts zu hören: leere Antwort.'

/** Alle „text“-Felder einer unbekannten Antwortstruktur einsammeln */
function anyText(o: unknown): string {
  if (!o || typeof o !== 'object') return ''
  let out = ''
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (k === 'text' && typeof v === 'string') out += v
    else if (v && typeof v === 'object') out += anyText(v)
  }
  return out
}

async function decodeWsPayload(data: unknown): Promise<string> {
  if (typeof data === 'string') return data
  if (typeof Blob !== 'undefined' && data instanceof Blob) return data.text()
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data)
  if (ArrayBuffer.isView(data)) return new TextDecoder().decode(data)
  if (data && typeof (data as { text?: unknown }).text === 'function') {
    return (data as { text: () => Promise<string> }).text()
  }
  return String(data ?? '')
}

function resolveWebSocketImpl(custom?: typeof WebSocket): typeof WebSocket | undefined {
  return custom ?? (typeof WebSocket !== 'undefined' ? WebSocket : undefined)
}

/** Eine Live-Sitzung für mehrere Texte nacheinander */
export class LiveSession {
  private ws: WebSocket | null = null
  private handler: ((msg: Record<string, unknown>) => void) | null = null
  private readonly model: string
  private readonly voice: string
  private readonly instruction: string
  private readonly createToken: () => Promise<string>
  private readonly WebSocketImpl?: typeof WebSocket

  constructor(model: string, voice: string, instruction = READ_ALOUD_INSTRUCTION, deps: LiveTransportDeps = {}) {
    this.model = model
    this.voice = voice
    this.instruction = instruction
    this.createToken = deps.createToken ?? (() => aiRouter.createEphemeralToken())
    this.WebSocketImpl = deps.WebSocketImpl
  }

  async open(timeoutMs = 10_000): Promise<number> {
    const WS = resolveWebSocketImpl(this.WebSocketImpl)
    if (!WS) throw new Error('WebSocket ist in dieser Umgebung nicht verfügbar')
    const token = await this.createToken()
    const t0 = performance.now()
    return new Promise((resolve, reject) => {
      const ws = new WS(liveWsUrl(token))
      this.ws = ws
      let settled = false
      const fail = (err: Error) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        ws.onclose = null
        try { ws.close() } catch { /* schon geschlossen */ }
        if (this.ws === ws) this.ws = null
        reject(err)
      }
      const timer = setTimeout(() => fail(new Error('Verbindung: Zeitüberschreitung')), timeoutMs)
      ws.onerror = () => fail(new Error('WebSocket-Fehler'))
      ws.onclose = (e) => fail(new Error(`Verbindung geschlossen (${e.code}${e.reason ? ': ' + e.reason : ''})`))

      // Nachrichten strikt in Ankunftsreihenfolge verarbeiten: Blob.text() ist asynchron, sonst könnte
      // „turnComplete“ vor dem letzten Audiostück ankommen und das Wortende abschneiden.
      let queue = Promise.resolve()
      ws.onmessage = (ev) => {
        queue = queue.then(async () => {
          const raw = await decodeWsPayload(ev.data)
          let msg: Record<string, unknown>
          try {
            msg = JSON.parse(raw) as Record<string, unknown>
          } catch {
            return
          }
          if ('setupComplete' in msg) {
            if (!settled) {
              settled = true
              clearTimeout(timer)
              resolve(Math.round(performance.now() - t0))
            }
            return
          }
          this.handler?.(msg)
        })
      }
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            setup: {
              model: `models/${this.model}`,
              generationConfig: {
                responseModalities: ['AUDIO'],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.voice } } },
              },
              systemInstruction: { parts: [{ text: this.instruction }] },
              outputAudioTranscription: {},
            },
          }),
        )
      }
    })
  }

  speak(text: string, timeoutMs = 15_000): Promise<SpeakResult> {
    const ws = this.ws
    const WS = resolveWebSocketImpl(this.WebSocketImpl)
    const openState = WS?.OPEN ?? 1
    const t0 = performance.now()
    const res: SpeakResult = { text, transcript: '', verbatim: false, firstAudioMs: null, totalMs: 0, pcm: [], sampleRate: 24000 }
    return new Promise((resolve) => {
      if (!ws || ws.readyState !== openState) {
        resolve({ ...res, error: 'Keine offene Verbindung' })
        return
      }
      let done = false
      let quiet: ReturnType<typeof setTimeout> | undefined
      let turnDone = false
      const finish = (error?: string) => {
        if (done) return
        done = true
        clearTimeout(timer)
        clearTimeout(quiet)
        this.handler = null
        res.totalMs = Math.round(performance.now() - t0)
        res.transcript = res.transcript.trim()
        res.verbatim = isVerbatim(text, res.transcript)
        res.audioMs = Math.round((res.pcm.reduce((a, c) => a + c.length, 0) / res.sampleRate) * 1000)
        resolve(error ? { ...res, error } : res)
      }
      const timer = setTimeout(() => finish('Zeitüberschreitung'), timeoutMs)
      ws.onclose = (e) => finish(`Verbindung geschlossen (${e.code}${e.reason ? ': ' + e.reason : ''})`)
      // Die Live API schickt Audio und Mitschrift teils NACH „turnComplete“ nach. Deshalb erst abschließen,
      // wenn danach eine Weile nichts mehr kommt – sonst landet das Wortende beim nächsten Text.
      const settle = () => {
        clearTimeout(quiet)
        quiet = setTimeout(() => finish(), LATE_GRACE_MS)
      }
      this.handler = (msg) => {
        const sc = msg.serverContent as
          | { modelTurn?: { parts?: { text?: string; inlineData?: { mimeType?: string; data?: string } }[] }; outputTranscription?: { text?: string }; turnComplete?: boolean }
          | undefined
        if (!sc) return
        for (const p of sc.modelTurn?.parts ?? []) {
          // Thinking-Text-Parts in modelTurn bewusst ignorieren; nur Audio-Blöcke dekodieren
          if (p.inlineData?.data) {
            if (res.firstAudioMs === null) res.firstAudioMs = Math.round(performance.now() - t0)
            try {
              const decoded = decodeGeminiAudio(p.inlineData.mimeType ?? 'audio/L16;rate=24000', p.inlineData.data)
              res.sampleRate = decoded.sampleRate
              if (decoded.samples.length) res.pcm.push(decoded.samples)
            } catch {
              /* defektes Audiopaket überspringen */
            }
            if (turnDone) res.lateChunks = (res.lateChunks ?? 0) + 1
          }
        }
        if (sc.outputTranscription?.text) res.transcript += sc.outputTranscription.text
        if (sc.turnComplete) turnDone = true
        if (turnDone) settle()
      }
      ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } }))
    })
  }

  close() {
    if (this.ws) {
      this.ws.onclose = null
      try { this.ws.close() } catch { /* schon geschlossen */ }
    }
    this.ws = null
  }
}

export interface VerifyLiveOptions extends LiveTransportDeps {
  model?: string
  onRaw?: (raw: string) => void
  timeoutMs?: number
}

/**
 * Gegenprüfung über ein Transcribe-Live-Modell (kein Tageslimit): eigene kurze Verbindung pro Text,
 * Audio als 16-kHz-PCM senden, danach Ende signalisieren und allen zurückkommenden Text einsammeln.
 * Das genaue Antwortformat dieses Modells ist nicht dokumentiert – daher werden alle Textfelder gelesen.
 */
export async function verifyAudioLive(chunks: Int16Array[], sampleRate: number, opts: VerifyLiveOptions = {}): Promise<string> {
  const WS = resolveWebSocketImpl(opts.WebSocketImpl)
  if (!WS) throw new Error('WebSocket ist in dieser Umgebung nicht verfügbar')
  const model = opts.model ?? LIVE_TRANSCRIBE_MODEL
  const timeoutMs = opts.timeoutMs ?? 12_000
  const createToken = opts.createToken ?? (() => aiRouter.createEphemeralToken())
  const token = await createToken()
  const pcm16 = resampleTo16k(chunks, sampleRate)

  return new Promise((resolve, reject) => {
    const ws = new WS(liveWsUrl(token))
    let text = ''
    let quiet: ReturnType<typeof setTimeout> | undefined
    let settled = false
    const end = (err?: Error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      clearTimeout(quiet)
      ws.onclose = null
      try { ws.close() } catch { /* schon geschlossen */ }
      if (err && !text) reject(err)
      else resolve(text.trim())
    }
    const timer = setTimeout(() => end(new Error('Zeitüberschreitung')), timeoutMs)
    ws.onerror = () => end(new Error('WebSocket-Fehler'))
    ws.onclose = (e) => end(new Error(`Verbindung geschlossen (${e.code}${e.reason ? ': ' + e.reason : ''})`))
    let queue = Promise.resolve()
    ws.onmessage = (ev) => {
      queue = queue.then(async () => {
        const raw = await decodeWsPayload(ev.data)
        // Rohe Antwort für die Auswertung (lange Base64-Daten gekürzt)
        opts.onRaw?.(raw.replace(/"[A-Za-z0-9+/=]{200,}"/g, '"…"').slice(0, 600))
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          return
        }
        if ('setupComplete' in msg) {
          // Audio in Stücken zu 0,2 s, dann 0,4 s Stille und Ende des Datenstroms
          const step = 3200
          const padded = new Int16Array(pcm16.length + 6400)
          padded.set(pcm16)
          for (let i = 0; i < padded.length; i += step) {
            ws.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data: int16ToBase64(padded.subarray(i, i + step)) } } }))
          }
          ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }))
          return
        }
        const sc = msg.serverContent as
          | { inputTranscription?: { text?: string }; outputTranscription?: { text?: string }; modelTurn?: { parts?: { text?: string }[] }; turnComplete?: boolean }
          | undefined
        if (!sc) {
          const t = anyText(msg)
          if (t) text += t
          return
        }
        // interimInputTranscription enthält jedes Mal den GANZEN bisherigen Text → ersetzen statt anhängen
        const interim = (sc as { interimInputTranscription?: { text?: string } }).interimInputTranscription?.text
        if (interim) text = interim
        else {
          const piece = sc.inputTranscription?.text ?? sc.outputTranscription?.text ?? sc.modelTurn?.parts?.map((p) => p.text ?? '').join('') ?? anyText(sc)
          if (piece) text += piece
        }
        clearTimeout(quiet)
        // Fertig, wenn das Modell den Zug beendet oder 1,5 s lang nichts mehr kommt
        quiet = setTimeout(() => end(), sc.turnComplete ? 300 : 1500)
      })
    }
    ws.onopen = () => {
      ws.send(JSON.stringify({ setup: { model: `models/${model}`, inputAudioTranscription: {} } }))
    }
  })
}

/**
 * Ausweich-Gegenprüfung über aiRouter.transcribe (REST-Kette, falls Live-Transkription nicht erreichbar ist).
 */
export async function verifyAudioRest(chunks: Int16Array[], sampleRate: number, router: Pick<AiRouter, 'transcribe'> = aiRouter): Promise<string> {
  const wav = pcmChunksToWav(chunks, sampleRate)
  const res = await router.transcribe({ mimeType: 'audio/wav', base64: bytesToBase64(wav) }, VERIFY_REST_PROMPT)
  return res.data.trim()
}
