/**
 * Wiedergabe der Live-Antwort (24-kHz-PCM-Stücke) nahtlos hintereinander; Pegel für die Sprachwelle;
 * clear() für Unterbrechungen (interrupted).
 */
import { pcmToFloat32, type Pcm16 } from '../audio/geminiAudio'
import { rmsLevel } from './mic'

export class AudioPlayer {
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private nextTime = 0
  private readonly sources = new Set<AudioBufferSourceNode>()
  private readonly scratch = new Float32Array(512)

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    const AC: typeof AudioContext | undefined =
      typeof AudioContext !== 'undefined' ? AudioContext : (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    try {
      this.ctx = new AC()
    } catch {
      return null
    }
    this.analyser = this.ctx.createAnalyser()
    this.analyser.fftSize = 512
    this.analyser.connect(this.ctx.destination)
    return this.ctx
  }

  /** Aus einer Nutzergeste heraus aufrufen (Autoplay-Regeln). */
  async resume(): Promise<void> {
    const ctx = this.ensure()
    if (ctx && ctx.state === 'suspended') await ctx.resume().catch(() => undefined)
  }

  enqueue(pcm: Pcm16): void {
    const ctx = this.ensure()
    if (!ctx || !this.analyser || !pcm.samples.length) return
    const data = pcmToFloat32(pcm)
    const buffer = ctx.createBuffer(1, data.length, pcm.sampleRate)
    buffer.copyToChannel(new Float32Array(data), 0)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.connect(this.analyser)
    const start = Math.max(ctx.currentTime + 0.03, this.nextTime)
    src.start(start)
    this.nextTime = start + buffer.duration
    this.sources.add(src)
    src.onended = () => {
      this.sources.delete(src)
    }
  }

  /** Spielt gerade (oder gleich) etwas? */
  isPlaying(): boolean {
    return !!this.ctx && this.sources.size > 0 && this.nextTime > this.ctx.currentTime
  }

  /** Wiedergabe-Pegel 0…1 */
  level(): number {
    if (!this.analyser || !this.isPlaying()) return 0
    this.analyser.getFloatTimeDomainData(this.scratch)
    return rmsLevel(this.scratch)
  }

  /** Bricht alle geplanten Stücke ab (Nutzer unterbricht). */
  clear(): void {
    for (const s of this.sources) {
      s.onended = null
      try {
        s.stop()
      } catch {
        /* lief noch nicht */
      }
      s.disconnect()
    }
    this.sources.clear()
    this.nextTime = 0
  }

  close(): void {
    this.clear()
    try {
      this.analyser?.disconnect()
    } catch {
      /* egal */
    }
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => undefined)
    this.ctx = null
    this.analyser = null
  }
}
