import { describe, expect, it } from 'vitest'
import { decodeGeminiAudio, parseWav, pcmToFloat32, pcmToWav, rateFromMime } from './geminiAudio'

const toB64 = (u: Uint8Array) => Buffer.from(u).toString('base64')
const pcm = (n: number, rate = 24000) => ({ samples: Int16Array.from({ length: n }, (_, i) => (i * 97) % 30000 - 15000), sampleRate: rate, channels: 1 })

describe('geminiAudio', () => {
  it('liest die Abtastrate aus beiden mimeType-Schreibweisen', () => {
    expect(rateFromMime('audio/L16;codec=pcm;rate=24000')).toBe(24000)
    expect(rateFromMime('audio/l16; rate=16000')).toBe(16000)
    expect(rateFromMime('audio/wav')).toBe(24000)
  })

  it('WAV ↔ PCM verlustfrei', () => {
    const p = pcm(1000, 22050)
    const back = parseWav(pcmToWav(p))
    expect(back.sampleRate).toBe(22050)
    expect(Array.from(back.samples)).toEqual(Array.from(p.samples))
  })

  it('dekodiert audio/wav (3.8-TTS) und rohes L16 (2.5-/3.1-TTS) gleich', () => {
    const p = pcm(480)
    const fromWav = decodeGeminiAudio('audio/wav', toB64(pcmToWav(p)))
    const raw = new Uint8Array(p.samples.buffer.slice(0))
    const fromRaw = decodeGeminiAudio('audio/L16;codec=pcm;rate=24000', toB64(raw))
    expect(Array.from(fromWav.samples)).toEqual(Array.from(p.samples))
    expect(Array.from(fromRaw.samples)).toEqual(Array.from(p.samples))
    expect(fromRaw.sampleRate).toBe(24000)
  })

  it('erkennt einen RIFF-Container auch bei falschem mimeType', () => {
    const p = pcm(10, 16000)
    expect(decodeGeminiAudio('audio/l16; rate=24000', toB64(pcmToWav(p))).sampleRate).toBe(16000)
  })

  it('wandelt in Float32 im Bereich [-1, 1)', () => {
    const f = pcmToFloat32({ samples: Int16Array.from([-32768, 0, 16384]), sampleRate: 24000, channels: 1 })
    expect(Array.from(f)).toEqual([-1, 0, 0.5])
  })

  it('lehnt Nicht-WAV ab', () => {
    expect(() => parseWav(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toThrow()
  })
})
