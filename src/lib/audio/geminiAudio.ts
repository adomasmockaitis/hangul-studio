/**
 * Gemini liefert Sprachausgabe je nach Modell in zwei Formaten (Live-Test 04.12.2026):
 * - `audio/wav` (RIFF-Container, z. B. gemini-3.8-flash-tts / -lite-tts)
 * - rohes PCM `audio/L16;codec=pcm;rate=24000` bzw. `audio/l16; rate=24000` (2.5-/3.1-TTS, Live API)
 * Diese Helfer machen daraus einheitlich 16-Bit-Mono-PCM + Abtastrate.
 */

export interface Pcm16 {
  samples: Int16Array
  sampleRate: number
  channels: number
}

export function base64ToBytes(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }
  return new Uint8Array(Buffer.from(b64, 'base64'))
}

/** Abtastrate aus einem mimeType wie `audio/L16;codec=pcm;rate=24000` (Standard 24 kHz) */
export function rateFromMime(mime: string, fallback = 24000): number {
  const m = /rate\s*=\s*(\d+)/i.exec(mime)
  return m ? Number(m[1]) : fallback
}

export const isWavMime = (mime: string) => /wav/i.test(mime)

/** RIFF/WAVE (PCM 16 Bit) einlesen */
export function parseWav(bytes: Uint8Array): Pcm16 {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3])
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('Keine WAV-Datei')
  let off = 12
  let sampleRate = 24000, channels = 1, bits = 16
  while (off + 8 <= bytes.length) {
    const id = tag(off)
    const size = dv.getUint32(off + 4, true)
    const body = off + 8
    if (id === 'fmt ') {
      channels = dv.getUint16(body + 2, true)
      sampleRate = dv.getUint32(body + 4, true)
      bits = dv.getUint16(body + 14, true)
    } else if (id === 'data') {
      if (bits !== 16) throw new Error(`Nur 16-Bit-WAV unterstützt (hier ${bits} Bit)`)
      const len = Math.min(size, bytes.length - body) & ~1
      const copy = bytes.slice(body, body + len)
      return { samples: new Int16Array(copy.buffer, copy.byteOffset, len / 2), sampleRate, channels }
    }
    off = body + size + (size & 1)
  }
  throw new Error('WAV ohne Daten-Block')
}

/** Beliebige Gemini-Audioantwort → PCM16 */
export function decodeGeminiAudio(mimeType: string, base64: string): Pcm16 {
  const bytes = base64ToBytes(base64)
  const looksRiff = bytes.length >= 4 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
  if (isWavMime(mimeType) || looksRiff) return parseWav(bytes)
  const len = bytes.length & ~1
  const copy = bytes.slice(0, len)
  return { samples: new Int16Array(copy.buffer, copy.byteOffset, len / 2), sampleRate: rateFromMime(mimeType), channels: 1 }
}

/** PCM16 → WAV-Bytes (z. B. zum Speichern oder für <audio>) */
export function pcmToWav(pcm: Pcm16): Uint8Array {
  const dataLen = pcm.samples.length * 2
  const out = new Uint8Array(44 + dataLen)
  const dv = new DataView(out.buffer)
  const w = (o: number, s: string) => { for (let i = 0; i < 4; i++) out[o + i] = s.charCodeAt(i) }
  w(0, 'RIFF'); dv.setUint32(4, 36 + dataLen, true); w(8, 'WAVE')
  w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, pcm.channels, true)
  dv.setUint32(24, pcm.sampleRate, true); dv.setUint32(28, pcm.sampleRate * pcm.channels * 2, true)
  dv.setUint16(32, pcm.channels * 2, true); dv.setUint16(34, 16, true)
  w(36, 'data'); dv.setUint32(40, dataLen, true)
  out.set(new Uint8Array(pcm.samples.buffer, pcm.samples.byteOffset, dataLen), 44)
  return out
}

/** PCM16 → Float32 (für Web Audio) */
export function pcmToFloat32(pcm: Pcm16): Float32Array {
  const f = new Float32Array(pcm.samples.length)
  for (let i = 0; i < f.length; i++) f[i] = pcm.samples[i] / 32768
  return f
}
