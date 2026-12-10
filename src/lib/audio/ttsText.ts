/**
 * Reine Text- und PCM-Helfer für die Sprachausgabe (ohne Browser- oder Netzwerkabhängigkeiten).
 */
import { pcmToWav } from './geminiAudio'

export const READ_ALOUD_INSTRUCTION =
  'Du bist die Vorlesestimme einer Sprachlern-App. Jede Nachricht enthält genau einen Text. ' +
  'Sprich exakt diesen Text genau einmal vor – Wort für Wort, ohne etwas hinzuzufügen, wegzulassen, zu übersetzen, zu erklären oder zu antworten. ' +
  'Koreanischen Text sprichst du mit natürlicher koreanischer Standardaussprache (Seoul), deutschen Text mit natürlicher deutscher Aussprache. ' +
  'Keine Begrüßung, keine Rückfrage, kein Kommentar.'

/** Anweisung für langsames, deutliches Vorlesen (wie die langsame Wiedergabe in Wörterbüchern) */
export const SLOW_INSTRUCTION =
  READ_ALOUD_INSTRUCTION +
  ' Sprich dabei deutlich langsamer als normal (etwa zwei Drittel des normalen Tempos) und sehr deutlich artikuliert – ' +
  'wie die langsame Aussprache in einem Wörterbuch für Sprachlernende. ' +
  'Halte dieses Tempo bei JEDEM Text gleich, egal ob einzelnes Wort oder Satz – nie schneller, nie in normalem Tempo. ' +
  'Ein einzelnes Wort sprichst du flüssig am Stück (nicht Silbe für Silbe getrennt), mit allen natürlichen Lautregeln (z. B. 한국어 wie [한구거], 감사합니다 wie [감사함니다]). ' +
  'In Sätzen machst du nur zwischen den Wörtern eine kurze Pause. ' +
  'Sprich den Text genau einmal: nicht wiederholen, nichts davor oder danach. Bleib natürlich in Betonung und Satzmelodie.'

/** Lern-Tempo: Wörter Silbe für Silbe, Sätze Wort für Wort mit deutlichen Pausen */
export const SLOW_STEP_INSTRUCTION =
  READ_ALOUD_INSTRUCTION +
  ' Sprich langsam für Sprachlernende. Ist der Text ein einzelnes Wort oder eine kurze Wendung, sprich ihn Silbe für Silbe, ' +
  'mit einer kleinen, hörbaren Pause zwischen den Silben (z. B. 학교 → „학 … 교“). Sag das Wort danach NICHT noch einmal am Stück. ' +
  'Ist der Text ein Satz, sprich ihn Wort für Wort mit einer deutlichen Pause nach jedem Wort, aber jedes Wort selbst flüssig und mit natürlicher Aussprache. ' +
  'Sprich jeden Text genau einmal.'

/** Pausen stehen schon im Text (Trennzeichen zwischen Silben bzw. Wörtern) */
export const SLOW_TEXT_INSTRUCTION =
  READ_ALOUD_INSTRUCTION +
  ' Der Text ist für Sprachlernende mit Trennzeichen (z. B. „-“, „·“ oder „…“) zwischen Silben oder Wörtern geschrieben. ' +
  'Mach an jedem Trennzeichen eine kurze Pause (etwa eine Viertelsekunde) und sprich die Trennzeichen nicht mit. ' +
  'Sprich jede Silbe bzw. jedes Wort deutlich, etwas langsamer als normal. Sag den Text danach NICHT noch einmal am Stück.'

/** Deutlich langsamer mit allen Lautregeln, keine Silbentrennung im Wort */
export const SLOW_NATURAL_INSTRUCTION = `You are a professional Korean pronunciation instructor recording slow-speed reference audio for absolute beginners (A1/TOPIK I level).
Each message contains exactly one text. Read it aloud exactly once. Output ONLY the spoken audio, with no conversation, greeting or commentary. German text is read with natural German pronunciation.

VOICE & PACING RULES:
1. Target speed: about 55-60% of normal native conversational speed (roughly 2.0-2.5 syllables per second), like a clear dictionary slow-playback recording.
2. Slow down by gently elongating the vowel core of each syllable while keeping airflow continuous. NEVER chop a word into isolated syllables and NEVER insert pauses inside a word (어절).
3. Apply all standard Korean sound-change rules (표준 발음법) smoothly across syllable boundaries:
   - Liaison (연음): 한국어 -> [한구거], 괜찮아요 -> [괜차나요], 물을 -> [무를]
   - Nasalization (비음화): 감사합니다 -> [감사함니다]
   - Tensification and cluster simplification (경음화/자음군 단순화): 읽다 -> [익따], 학교에 -> [학꾜에]
4. Sentences: keep each word+particle unit (어절, e.g. 학교에, 물을) as one smooth breath group. Place a brief pause (about 0.25-0.35 s) only at spaces between words.`

export type StepSep = '-' | '·' | '…' | ','

/** Wort → Silben mit Trennzeichen („학-생“), Satz → Wörter mit Trennzeichen („학교에 - 가요“) */
export function stepText(text: string, sep: StepSep): string {
  const t = text.trim().replace(/[.!?。]+$/, '')
  if (/\s/.test(t)) return t.split(/\s+/).join(sep === ',' ? ', ' : ` ${sep} `)
  const parts = [...t].reduce<string[]>((acc, ch) => {
    // Hangul-Silben einzeln, alles andere (Ziffern, Latein) bleibt zusammen
    if (/[가-힣]/.test(ch) || !acc.length || /[가-힣]/.test(acc[acc.length - 1].slice(-1))) acc.push(ch)
    else acc[acc.length - 1] += ch
    return acc
  }, [])
  return parts.join(sep === ',' ? ', ' : sep)
}

/** Zählt koreanische Hangul-Silben im Text */
export const syllableCount = (text: string) => (text.match(/[가-힣]/g) ?? []).length

/**
 * Prüft, ob eine langsame Aufnahme plausibel lang ist (mindestens `perSyllable` ms je Silbe;
 * ohne koreanische Silben immer gültig).
 */
export function slowLengthOk(text: string, audioMs: number, perSyllable = 300): boolean {
  const n = syllableCount(text)
  return !n || audioMs >= n * perSyllable
}

export interface SlowAnalysis {
  /** Dauer ohne Stille am Anfang/Ende */
  netMs: number
  /** Dauer je Silbe (Wortpausen bei Sätzen abgezogen) */
  perSyllableMs: number
  /** Längste Stille mitten in der Aufnahme */
  maxGapMs: number
  ok: boolean
  reason: string
}

/** Mehrere PCM16-Blöcke nahtlos zu einem Array zusammenfügen */
export function joinPcm(chunks: Int16Array[]): Int16Array {
  const total = chunks.reduce((a, c) => a + c.length, 0)
  const out = new Int16Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

/**
 * Prüft eine langsame Aufnahme: 280–580 ms je Silbe, bei Einzelwörtern keine Lücke über 160 ms
 * (sonst unerwünschte Silbentrennung).
 */
export function analyzeSlow(chunks: Int16Array[], sampleRate: number, text: string): SlowAnalysis {
  const all = joinPcm(chunks)
  const n = all.length
  const win = Math.max(1, Math.floor(sampleRate * 0.01))
  const threshold = 32768 * Math.pow(10, -38 / 20)
  const loud: boolean[] = []
  for (let i = 0; i + win <= n; i += win) {
    let sum = 0
    for (let j = i; j < i + win; j++) sum += all[j] * all[j]
    loud.push(Math.sqrt(sum / win) > threshold)
  }
  const first = loud.indexOf(true)
  const last = loud.lastIndexOf(true)
  const syl = syllableCount(text)
  if (first < 0) return { netMs: 0, perSyllableMs: 0, maxGapMs: 0, ok: false, reason: 'stumm' }
  let gap = 0
  let maxGap = 0
  for (let i = first; i <= last; i++) {
    gap = loud[i] ? 0 : gap + 1
    maxGap = Math.max(maxGap, gap)
  }
  const netMs = (last - first + 1) * 10
  const maxGapMs = maxGap * 10
  const spaces = (text.trim().match(/\s+/g) ?? []).length
  const perSyllableMs = syl ? Math.round((netMs - spaces * 250) / syl) : 0
  if (!syl) return { netMs, perSyllableMs, maxGapMs, ok: true, reason: '' }
  const minPer = syl <= 2 ? 300 : 280
  if (perSyllableMs < minPer) return { netMs, perSyllableMs, maxGapMs, ok: false, reason: 'zu schnell' }
  if (perSyllableMs > 580) return { netMs, perSyllableMs, maxGapMs, ok: false, reason: 'zu langsam' }
  if (!spaces && maxGapMs > 160) return { netMs, perSyllableMs, maxGapMs, ok: false, reason: 'Silben getrennt' }
  if (spaces && maxGapMs > 450) return { netMs, perSyllableMs, maxGapMs, ok: false, reason: 'Pause zu lang' }
  return { netMs, perSyllableMs, maxGapMs, ok: true, reason: '' }
}

/**
 * Endprüfung: Natürliche Sprache klingt am Ende leise aus. Hört das Audio mitten im Ton auf,
 * ist es abgeschnitten. Verglichen wird die Lautstärke der letzten 30 ms mit dem lautesten 20-ms-Fenster.
 */
export const TAIL_CUT_RATIO = 0.15

export function tailCheck(chunks: Int16Array[], sampleRate: number): { ratio: number; cut: boolean } {
  const all = joinPcm(chunks)
  const n = all.length
  if (!n) return { ratio: 1, cut: true }
  const rms = (from: number, to: number) => {
    let sum = 0
    for (let i = from; i < to; i++) sum += all[i] * all[i]
    return Math.sqrt(sum / Math.max(1, to - from))
  }
  const win = Math.floor(sampleRate * 0.02)
  let peak = 1
  for (let i = 0; i + win <= n; i += win) peak = Math.max(peak, rms(i, i + win))
  const tail = rms(Math.max(0, n - Math.floor(sampleRate * 0.03)), n)
  const ratio = Math.round((tail / peak) * 100) / 100
  return { ratio, cut: ratio > TAIL_CUT_RATIO }
}

/** Text mit Schlusszeichen senden, damit das Modell am Satzende sauber abphrasieren kann */
export const withFinalStop = (t: string) => (/[.!?。…~]$/.test(t.trim()) ? t.trim() : t.trim() + '.')

const normalizeForCompare = (s: string) => s.normalize('NFC').replace(/[\s.,!?·'"„“…~-]/g, '').toLowerCase()

/**
 * Die Gegenprüfung schickt bei Pausen (z. B. langsames Sprechen) den bisherigen Text nach der Pause oft
 * noch einmal komplett – dann steht der Anfang doppelt: „A B“ wird zu „AA B“. Wiederholten Anfang entfernen.
 */
export function collapseRepeat(s: string): string {
  let t = s
  for (let guard = 0; guard < 5; guard++) {
    const compact = t.replace(/\s+/g, ' ')
    let cut = -1
    // Längsten Anfang suchen, der direkt danach noch einmal beginnt
    for (let k = Math.floor(compact.length / 2); k >= 2; k--) {
      const head = compact.slice(0, k).trim()
      const rest = compact.slice(k).trimStart()
      if (head.length >= 2 && rest.startsWith(head)) {
        cut = k
        break
      }
    }
    if (cut < 0) return t
    t = compact.slice(cut).trimStart()
  }
  return t
}

/** Wörtlich gesprochen? Toleriert auch doppelten Satzanfang aus der Transkriptions-Gegenprüfung */
export const isVerbatim = (text: string, transcript: string) =>
  !!transcript &&
  (normalizeForCompare(text) === normalizeForCompare(transcript) ||
    normalizeForCompare(text) === normalizeForCompare(collapseRepeat(transcript)))

/** PCM-Blöcke in eine Mono-WAV-Datei packen */
export function pcmChunksToWav(chunks: Int16Array[], sampleRate: number): Uint8Array {
  return pcmToWav({ samples: joinPcm(chunks), sampleRate, channels: 1 })
}

/** Lineares Resampling auf 16 kHz – die übliche Eingangsrate der Gemini Live API */
export function resampleTo16k(chunks: Int16Array[], rate: number): Int16Array {
  const src = joinPcm(chunks)
  const n = src.length
  if (rate === 16000) return src
  const outLen = Math.floor((n * 16000) / rate)
  const out = new Int16Array(outLen)
  for (let i = 0; i < outLen; i++) {
    const x = (i * rate) / 16000
    const i0 = Math.floor(x)
    const f = x - i0
    out[i] = Math.round((src[i0] ?? 0) * (1 - f) + (src[i0 + 1] ?? src[i0] ?? 0) * f)
  }
  return out
}

/** Bytes plattformunabhängig (Browser + Node) in Base64 kodieren */
export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(s)
  }
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
}

/** Int16-PCM-Samples in Base64 kodieren */
export function int16ToBase64(a: Int16Array): string {
  return bytesToBase64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength))
}
