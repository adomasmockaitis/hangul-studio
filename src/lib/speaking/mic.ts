/**
 * Mikrofon-Aufnahme für das Sprechen-Studio:
 * getUserMedia → AudioWorklet (Fallback ScriptProcessor) → Downsampling auf 16 kHz PCM16 + Pegel.
 * Es werden nie Roh-Audios gespeichert; Aufnahmen leben nur im Arbeitsspeicher.
 */

export const TARGET_RATE = 16_000

// ---------- reine Helfer (getestet) ----------

export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length)
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]))
    out[i] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767)
  }
  return out
}

/** Pegel 0…1 aus dem Effektivwert (leicht angehoben, damit leises Sprechen sichtbar ist) */
export function rmsLevel(input: ArrayLike<number>): number {
  if (!input.length) return 0
  let sum = 0
  for (let i = 0; i < input.length; i++) sum += input[i] * input[i]
  const rms = Math.sqrt(sum / input.length)
  return Math.min(1, Math.sqrt(rms) * 1.6)
}

/** Streaming-Downsampler (Mittelwert über jedes Quellfenster) – übersteht beliebige Blockgrößen. */
export class Downsampler {
  private readonly ratio: number
  private carry: Float32Array = new Float32Array(0)
  private pos = 0

  constructor(
    inRate: number,
    private readonly outRate = TARGET_RATE,
  ) {
    this.ratio = inRate / outRate
  }

  push(input: Float32Array): Int16Array {
    if (this.ratio === 1) return floatToPcm16(input)
    const buf = new Float32Array(this.carry.length + input.length)
    buf.set(this.carry)
    buf.set(input, this.carry.length)
    const out: number[] = []
    let p = this.pos
    while (p + this.ratio <= buf.length) {
      const start = Math.floor(p)
      const end = Math.min(buf.length, Math.max(start + 1, Math.ceil(p + this.ratio)))
      let sum = 0
      for (let i = start; i < end; i++) sum += buf[i]
      out.push(sum / (end - start))
      p += this.ratio
    }
    const keepFrom = Math.min(buf.length, Math.floor(p))
    this.carry = buf.slice(keepFrom)
    this.pos = p - keepFrom
    return floatToPcm16(Float32Array.from(out))
  }

  get targetRate() {
    return this.outRate
  }
}

export function concatPcm(chunks: readonly Int16Array[]): Int16Array {
  const out = new Int16Array(chunks.reduce((a, c) => a + c.length, 0))
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  return out
}

// ---------- Fehler ----------

export type MicErrorCode = 'unsupported' | 'denied' | 'failed'

export class MicError extends Error {
  readonly code: MicErrorCode
  constructor(code: MicErrorCode, message: string) {
    super(message)
    this.name = 'MicError'
    this.code = code
  }
}

function micErrorFrom(e: unknown): MicError {
  const name = e instanceof DOMException || e instanceof Error ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new MicError('denied', 'Der Mikrofon-Zugriff wurde blockiert. Bitte erlaube das Mikrofon in den Browser-Einstellungen.')
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return new MicError('failed', 'Es wurde kein Mikrofon gefunden.')
  }
  return new MicError('failed', 'Das Mikrofon konnte nicht gestartet werden.')
}

// ---------- Mikrofon ----------

export interface MicOptions {
  /** 16-kHz-PCM16-Block (ca. 0,1 s) */
  onChunk?: (pcm: Int16Array) => void
  /** Pegel 0…1 je Audio-Block */
  onLevel?: (level: number) => void
}

export interface MicHandle {
  /** Stoppt Tracks und schließt den AudioContext (mehrfach aufrufbar) */
  stop(): void
  /** Stumm: keine Chunks, Pegel 0 */
  setMuted(muted: boolean): void
  readonly usesWorklet: boolean
}

const WORKLET_SOURCE = `
class HsMicCapture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0 }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i]
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0 }
      }
    }
    return true
  }
}
registerProcessor('hs-mic-capture', HsMicCapture)
`

/** Zielgröße eines gesendeten Blocks: 1600 Samples = 100 ms bei 16 kHz */
const SEND_BLOCK = 1600

export async function startMic(opts: MicOptions = {}): Promise<MicHandle> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new MicError('unsupported', 'Dieser Browser unterstützt keinen Mikrofon-Zugriff (oder die Seite läuft nicht über HTTPS).')
  }
  const AC: typeof AudioContext | undefined =
    typeof AudioContext !== 'undefined' ? AudioContext : (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) throw new MicError('unsupported', 'Dieser Browser unterstützt keine Audio-Verarbeitung.')

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
  } catch (e) {
    throw micErrorFrom(e)
  }

  let ctx: AudioContext | null = null
  let source: MediaStreamAudioSourceNode | null = null
  let node: AudioNode | null = null
  let sink: GainNode | null = null
  let workletUrl: string | null = null
  let muted = false
  let stopped = false
  let usesWorklet = false

  const cleanup = () => {
    if (stopped) return
    stopped = true
    try {
      if (node) {
        if ('port' in node) (node as AudioWorkletNode).port.onmessage = null
        if ('onaudioprocess' in node) (node as ScriptProcessorNode).onaudioprocess = null
        node.disconnect()
      }
      source?.disconnect()
      sink?.disconnect()
    } catch {
      /* schon getrennt */
    }
    stream.getTracks().forEach((t) => t.stop())
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined)
    if (workletUrl) URL.revokeObjectURL(workletUrl)
  }

  try {
    ctx = new AC()
    if (ctx.state === 'suspended') await ctx.resume()
    const down = new Downsampler(ctx.sampleRate, TARGET_RATE)
    let pending: Int16Array[] = []
    let pendingLen = 0

    const handleFrame = (frame: Float32Array) => {
      if (stopped) return
      if (muted) {
        opts.onLevel?.(0)
        return
      }
      opts.onLevel?.(rmsLevel(frame))
      const pcm = down.push(frame)
      if (!pcm.length) return
      pending.push(pcm)
      pendingLen += pcm.length
      if (pendingLen >= SEND_BLOCK) {
        const block = concatPcm(pending)
        pending = []
        pendingLen = 0
        opts.onChunk?.(block)
      }
    }

    source = ctx.createMediaStreamSource(stream)
    sink = ctx.createGain()
    sink.gain.value = 0 // Verarbeitung am Laufen halten, aber nichts auf die Lautsprecher geben
    sink.connect(ctx.destination)

    if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined' && typeof Blob !== 'undefined') {
      try {
        workletUrl = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }))
        await ctx.audioWorklet.addModule(workletUrl)
        const wn = new AudioWorkletNode(ctx, 'hs-mic-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 })
        wn.port.onmessage = (ev: MessageEvent<Float32Array>) => handleFrame(ev.data)
        source.connect(wn)
        wn.connect(sink)
        node = wn
        usesWorklet = true
      } catch {
        node = null // Fallback unten
      }
    }
    if (!node) {
      const sp = ctx.createScriptProcessor(2048, 1, 1)
      sp.onaudioprocess = (ev) => handleFrame(new Float32Array(ev.inputBuffer.getChannelData(0)))
      source.connect(sp)
      sp.connect(sink)
      node = sp
    }
  } catch (e) {
    cleanup()
    throw e instanceof MicError ? e : new MicError('failed', 'Die Audio-Verarbeitung für das Mikrofon konnte nicht gestartet werden.')
  }

  return {
    stop: cleanup,
    setMuted(m) {
      muted = m
      if (m) opts.onLevel?.(0)
    },
    usesWorklet,
  }
}

// ---------- Aufnahme einer Äußerung (Coach & Push-to-Talk) ----------

export interface Recording {
  /** Beendet die Aufnahme und liefert 16-kHz-PCM16 */
  stop(): Int16Array
  /** Verwirft die Aufnahme */
  cancel(): void
}

export const MAX_RECORDING_MS = 15_000

/**
 * Nimmt auf, bis stop() aufgerufen wird (oder nach maxMs automatisch – dann meldet onAutoStop).
 */
export async function startRecording(opts: { onLevel?: (l: number) => void; maxMs?: number; onAutoStop?: () => void } = {}): Promise<Recording> {
  const chunks: Int16Array[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  const mic = await startMic({ onChunk: (c) => chunks.push(c), onLevel: opts.onLevel })
  let done = false
  const finish = () => {
    if (done) return false
    done = true
    clearTimeout(timer)
    mic.stop()
    return true
  }
  timer = setTimeout(() => {
    if (finish()) opts.onAutoStop?.()
  }, opts.maxMs ?? MAX_RECORDING_MS)
  return {
    stop() {
      finish()
      return concatPcm(chunks)
    },
    cancel() {
      finish()
      chunks.length = 0
    },
  }
}

/** Mindestlänge, ab der eine Aufnahme auswertbar ist (0,4 s) */
export const MIN_SAMPLES = Math.round(TARGET_RATE * 0.4)
