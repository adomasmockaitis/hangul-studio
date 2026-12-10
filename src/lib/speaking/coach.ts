/**
 * Aussprache-Coach (SPEC-v3 Säule 5.1) und KI-Prompts für Call-Hilfen:
 *  a) zeichengenaues Hangul-Diff (Zieltext vs. Transkription)
 *  b) Bewertung nach Ähnlichkeit (Schwellen siehe unten)
 *  c) kurzes deutsches Feedback (KI über lightText, sonst Offline-Regeln)
 *  d) Debriefing- und Tipp-Prompts samt robusten JSON-Parsern
 */
import { aiRouter, stripJsonFence, type AiRouter } from '../aiRouter'
import { pcmChunksToWav, bytesToBase64 } from '../audio/ttsText'
import { decomposeSyllable } from '../hangul'
import { SOUND_CHANGE_LABELS, pronounce } from '../hangul/soundChanges'
import type { PronunciationRating } from '../../types'
import type { BilingualPhrase } from '../../data/scenarios'
import type { Turn } from './types'
import { TARGET_RATE } from './mic'

// ---------- Bewertung ----------

/**
 * Schwellen der Jamo-Ähnlichkeit (1 − Editierdistanz / Länge, auf Laut-Ebene):
 *  ≥ CLEAR_MIN  → „Klar verstanden“ (identisch oder höchstens ein kleiner Laut bei längeren Sätzen daneben)
 *  ≥ ALMOST_MIN → „Fast – nochmal“   (z. B. ein Laut in einem Kurzwort: ㄱ→ㄲ bei 가다 = 0,75)
 *  sonst        → „Undeutlich“
 */
export const CLEAR_MIN = 0.9
export const ALMOST_MIN = 0.6

export const RATING_LABELS: Record<PronunciationRating, string> = {
  clear: 'Klar verstanden',
  almost: 'Fast – nochmal',
  unclear: 'Undeutlich',
}

export function ratingFromSimilarity(similarity: number): PronunciationRating {
  if (similarity >= CLEAR_MIN) return 'clear'
  if (similarity >= ALMOST_MIN) return 'almost'
  return 'unclear'
}

// ---------- Normalisierung & Zerlegung ----------

/** Entfernt Leerzeichen, Satzzeichen und Klammern; behält Buchstaben (Hangul, Latein) und Ziffern. */
export function normalizeForDiff(s: string): string {
  return s.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '')
}

/** Zerlegt Text in eine Folge von Lauten (Hangul-Silben → Anlaut/Vokal/Endlaut, stummes ㅇ am Anfang entfällt). */
export function toSoundUnits(s: string): string[] {
  const out: string[] = []
  for (const ch of normalizeForDiff(s)) {
    const d = decomposeSyllable(ch)
    if (!d) {
      out.push(ch)
      continue
    }
    if (d.initial && d.initial !== 'ㅇ') out.push(d.initial)
    out.push(d.medial)
    if (d.final) out.push(d.final)
  }
  return out
}

function editDistance(a: readonly string[], b: readonly string[]): number {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}

/** Ähnlichkeit 0…1 auf Laut-Ebene (1 = identisch). */
export function similarity(target: string, heard: string): number {
  const a = toSoundUnits(target)
  const b = toSoundUnits(heard)
  if (!a.length) return b.length ? 0 : 1
  if (!b.length) return 0
  return Math.max(0, 1 - editDistance(a, b) / Math.max(a.length, b.length))
}

// ---------- Zeichengenaues Diff ----------

export type DiffStatus = 'ok' | 'wrong' | 'missing' | 'extra'

export interface DiffCell {
  ch: string
  status: DiffStatus
}

export interface HangulDiff {
  /** Zieltext Zeichen für Zeichen: ok / wrong (anders gehört) / missing (nicht gehört) */
  target: DiffCell[]
  /** Verstandener Text: ok / wrong (statt Ziel) / extra (zu viel) */
  heard: DiffCell[]
  /** Falsch gehörte Paare (Ziel → gehört) */
  pairs: { target: string; heard: string }[]
}

/** Zeichengenaues Diff über kleinste gemeinsame Teilfolge; direkt benachbarte Auslassung+Einfügung zählt als Verwechslung. */
export function hangulDiff(targetText: string, heardText: string): HangulDiff {
  const a = [...normalizeForDiff(targetText)]
  const b = [...normalizeForDiff(heardText)]
  const n = a.length
  const m = b.length
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }

  const target: DiffCell[] = []
  const heard: DiffCell[] = []
  const pairs: { target: string; heard: string }[] = []
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      target.push({ ch: a[i], status: 'ok' })
      heard.push({ ch: b[j], status: 'ok' })
      i++
      j++
      continue
    }
    // Lauf von Abweichungen bis zum nächsten Treffer einsammeln
    const dels: string[] = []
    const ins: string[] = []
    while ((i < n || j < m) && !(i < n && j < m && a[i] === b[j])) {
      if (j >= m || (i < n && lcs[i + 1][j] >= lcs[i][j + 1])) dels.push(a[i++])
      else ins.push(b[j++])
    }
    const paired = Math.min(dels.length, ins.length)
    for (let k = 0; k < paired; k++) {
      target.push({ ch: dels[k], status: 'wrong' })
      heard.push({ ch: ins[k], status: 'wrong' })
      pairs.push({ target: dels[k], heard: ins[k] })
    }
    for (let k = paired; k < dels.length; k++) target.push({ ch: dels[k], status: 'missing' })
    for (let k = paired; k < ins.length; k++) heard.push({ ch: ins[k], status: 'extra' })
  }
  return { target, heard, pairs }
}

export interface AttemptEvaluation {
  heard: string
  diff: HangulDiff
  similarity: number
  rating: PronunciationRating
}

/** Reine Auswertung: Diff + Ähnlichkeit + Bewertung. */
export function evaluateAttempt(target: string, heard: string): AttemptEvaluation {
  const cleaned = heard.trim()
  const sim = cleaned ? similarity(target, cleaned) : 0
  return { heard: cleaned, diff: hangulDiff(target, cleaned), similarity: sim, rating: ratingFromSimilarity(sim) }
}

// ---------- Offline-Feedback ----------

export type ConfusionKind = 'eo_o' | 'eu_u' | 'tense' | 'aspirated' | 'lenis' | 'batchim' | 'syllable'

export interface Confusion {
  kind: ConfusionKind
  /** Zielsilbe (bzw. Ziel-Laut) für die Meldung */
  target: string
  heard: string
}

const GROUPS: readonly (readonly [lenis: string, tense: string, aspirated: string | null])[] = [
  ['ㄱ', 'ㄲ', 'ㅋ'],
  ['ㄷ', 'ㄸ', 'ㅌ'],
  ['ㅂ', 'ㅃ', 'ㅍ'],
  ['ㅈ', 'ㅉ', 'ㅊ'],
  ['ㅅ', 'ㅆ', null],
]

function mannerOf(initial: string): { group: number; manner: 'lenis' | 'tense' | 'aspirated' } | null {
  for (let g = 0; g < GROUPS.length; g++) {
    if (GROUPS[g][0] === initial) return { group: g, manner: 'lenis' }
    if (GROUPS[g][1] === initial) return { group: g, manner: 'tense' }
    if (GROUPS[g][2] === initial) return { group: g, manner: 'aspirated' }
  }
  return null
}

/** Erkennt typische Verwechslungen aus den falsch gehörten Paaren. */
export function detectConfusions(pairs: readonly { target: string; heard: string }[]): Confusion[] {
  const found: Confusion[] = []
  for (const p of pairs) {
    const t = decomposeSyllable(p.target)
    const h = decomposeSyllable(p.heard)
    if (!t || !h) {
      found.push({ kind: 'syllable', target: p.target, heard: p.heard })
      continue
    }
    const before = found.length
    const vowelPair = `${t.medial}${h.medial}`
    if (vowelPair === 'ㅓㅗ' || vowelPair === 'ㅗㅓ') found.push({ kind: 'eo_o', target: p.target, heard: p.heard })
    else if (vowelPair === 'ㅡㅜ' || vowelPair === 'ㅜㅡ') found.push({ kind: 'eu_u', target: p.target, heard: p.heard })
    const mt = mannerOf(t.initial)
    const mh = mannerOf(h.initial)
    if (mt && mh && mt.group === mh.group && mt.manner !== mh.manner) {
      found.push({ kind: mt.manner === 'tense' ? 'tense' : mt.manner === 'aspirated' ? 'aspirated' : 'lenis', target: p.target, heard: p.heard })
    }
    if (t.final !== h.final) found.push({ kind: 'batchim', target: p.target, heard: p.heard })
    if (found.length === before && t.medial !== h.medial) found.push({ kind: 'syllable', target: p.target, heard: p.heard })
  }
  return found
}

function confusionSentence(c: Confusion): string {
  const t = c.target
  switch (c.kind) {
    case 'eo_o':
      return decomposeSyllable(t)?.medial === 'ㅓ'
        ? `Bei „${t}“ steht ㅓ (어): Mund weit öffnen, Lippen entspannt lassen – nicht zu ㅗ runden.`
        : `Bei „${t}“ steht ㅗ (오): Lippen deutlich runden und vorstülpen, Mund nur halb öffnen.`
    case 'eu_u':
      return decomposeSyllable(t)?.medial === 'ㅡ'
        ? `Bei „${t}“ steht ㅡ (으): Lippen flach lassen und die Zähne fast schließen – nicht wie ㅜ runden.`
        : `Bei „${t}“ steht ㅜ (우): Lippen deutlich runden wie bei „u“.`
    case 'tense':
      return `„${t}“ hat einen gespannten Doppelkonsonanten: Spanne die Kehle an und sprich ihn ohne Luftstoß.`
    case 'aspirated':
      return `„${t}“ hat einen behauchten Laut: Lass einen deutlichen Luftstoß hören (Hand vor den Mund halten).`
    case 'lenis':
      return `„${t}“ beginnt mit einem weichen Laut: ohne Spannung und ohne Luftstoß sprechen.`
    case 'batchim':
      return `Achte bei „${t}“ auf den Endlaut (받침): Er wird nur kurz angesetzt und nicht weiter ausgesprochen.`
    default:
      return `„${t}“ klang wie „${c.heard}“ – sprich diese Silbe langsam und deutlich.`
  }
}

/** Offline-Feedback (max. 2 Sätze) aus Auswertung + Ausspracheregeln. */
export function offlineFeedback(target: string, ev: AttemptEvaluation): string {
  if (!ev.heard) return 'Ich konnte nichts verstehen – sprich etwas lauter und näher am Mikrofon.'
  if (ev.rating === 'clear' && ev.diff.pairs.length === 0 && !ev.diff.target.some((c) => c.status === 'missing')) {
    return 'Sehr gut – das war klar verständlich.'
  }
  const sentences: string[] = []
  const seen = new Set<ConfusionKind>()
  for (const c of detectConfusions(ev.diff.pairs)) {
    if (seen.has(c.kind)) continue
    seen.add(c.kind)
    sentences.push(confusionSentence(c))
    if (sentences.length === 2) break
  }
  if (sentences.length < 2) {
    const missing = ev.diff.target.filter((c) => c.status === 'missing').map((c) => c.ch)
    if (missing.length) sentences.push(`Es fehlte: ${missing.join(' ')} – sprich jede Silbe vollständig.`)
  }
  if (sentences.length < 2) {
    const p = pronounce(target)
    const rule = p.rules[0]
    if (rule) {
      sentences.push(`Beachte die Regel „${SOUND_CHANGE_LABELS[rule].title}“: ${target} klingt wie [${p.result}].`)
    }
  }
  if (!sentences.length) sentences.push('Fast – sprich das Ganze noch einmal etwas langsamer und deutlicher.')
  return sentences.slice(0, 2).join(' ')
}

/** Kürzt auf höchstens `max` Sätze (Modelle halten sich nicht immer an die Vorgabe). */
export function clampSentences(text: string, max = 2): string {
  const flat = text.replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim()
  const parts = flat.match(/[^.!?。]+[.!?。]*/g)?.map((s) => s.trim()).filter(Boolean) ?? []
  return parts.slice(0, max).join(' ').slice(0, 400)
}

export function buildFeedbackPrompt(target: string, ev: AttemptEvaluation): string {
  return [
    'Du bist ein freundlicher Koreanisch-Ausspracheberater für deutschsprachige Anfänger (A1).',
    `Zieltext: ${target}`,
    `Verstanden wurde: ${ev.heard || '(nichts)'}`,
    `Bewertung: ${RATING_LABELS[ev.rating]} (Ähnlichkeit ${Math.round(ev.similarity * 100)} %)`,
    'Gib einen konkreten Aussprache-Tipp auf Deutsch, höchstens 2 kurze Sätze (z. B. Vokalöffnung bei 어/오, gespannte Doppelkonsonanten, Liaison).',
    'Kein Markdown, keine Aufzählung, keine Wiederholung des Zieltexts.',
  ].join('\n')
}

export interface FeedbackResult {
  text: string
  source: 'ai' | 'offline'
}

/** Feedback über lightText; bei jedem Fehler (kein Key, offline, Limit) greifen die Offline-Regeln. */
export async function coachFeedback(
  target: string,
  ev: AttemptEvaluation,
  router: Pick<AiRouter, 'text' | 'hasKey'> = aiRouter,
  signal?: AbortSignal,
): Promise<FeedbackResult> {
  const offline = offlineFeedback(target, ev)
  if (!ev.heard || ev.rating === 'clear' || !router.hasKey()) return { text: offline, source: 'offline' }
  try {
    const r = await router.text('lightText', [{ text: buildFeedbackPrompt(target, ev) }], { maxTokens: 160, budgetMs: 8000, signal })
    const text = clampSentences(r.data, 2)
    return text ? { text, source: 'ai' } : { text: offline, source: 'offline' }
  } catch {
    return { text: offline, source: 'offline' }
  }
}

// ---------- Transkription ----------

export const COACH_TRANSCRIBE_PROMPT =
  'The speaker is a German learner speaking KOREAN (language: ko-KR). Transcribe exactly what is said in this recording as Korean text written in Hangul (한글) – exactly as it sounds, including pronunciation mistakes. Never use Latin letters, romanization or German spelling, even if the pronunciation has a foreign accent: map every sound to the closest Hangul syllable. Do not correct, complete or translate anything. Output only the Hangul text. If nothing is audible: empty answer.'

/** Zweiter, strengerer Versuch, falls der erste kein Hangul geliefert hat. */
export const COACH_TRANSCRIBE_RETRY_PROMPT =
  `${COACH_TRANSCRIBE_PROMPT}\nYour previous answer contained no Hangul. This is Korean speech. Answer ONLY with Hangul syllables (가-힣) and spaces.`

export const NOT_KOREAN_MESSAGE = 'Das wurde nicht als Koreanisch erkannt. Sprich bitte noch einmal – etwas lauter und deutlicher.'

const cleanTranscript = (s: string) => s.replace(/^["„“'`]+|["“”'`]+$/g, '').trim()

/** PCM16 (16 kHz) → WAV → Transcribe-Kette. Wirft bei Router-Fehlern oder wenn auch nach Nachfrage kein Hangul kommt. */
export async function transcribeAttempt(pcm16: Int16Array, router: Pick<AiRouter, 'transcribe'> = aiRouter, signal?: AbortSignal): Promise<string> {
  const wav = pcmChunksToWav([pcm16], TARGET_RATE)
  const audio = { mimeType: 'audio/wav', base64: bytesToBase64(wav) }
  const first = cleanTranscript((await router.transcribe(audio, COACH_TRANSCRIBE_PROMPT, { signal, budgetMs: 25_000 })).data)
  if (!first || hasHangul(first)) return first
  const second = cleanTranscript((await router.transcribe(audio, COACH_TRANSCRIBE_RETRY_PROMPT, { signal, budgetMs: 20_000 })).data)
  if (!second || hasHangul(second)) return second
  throw new Error(NOT_KOREAN_MESSAGE)
}

// ---------- Debriefing ----------

export interface DebriefCorrection {
  said: string
  better: string
  note?: string
}

export interface DebriefWord {
  ko: string
  de: string
}

export interface Debrief {
  corrections: DebriefCorrection[]
  newWords: DebriefWord[]
}

export const MAX_CORRECTIONS = 3
export const MAX_NEW_WORDS = 6
const MAX_TRANSCRIPT_CHARS = 6000

const hasHangul = (s: string) => /[\uAC00-\uD7A3\u3131-\u318E]/.test(s)

export function formatTranscript(turns: readonly Pick<Turn, 'role' | 'text'>[]): string {
  const lines = turns.filter((t) => t.text.trim()).map((t) => `${t.role === 'user' ? 'Lernende' : 'Partner'}: ${t.text.trim()}`)
  let out = lines.join('\n')
  if (out.length > MAX_TRANSCRIPT_CHARS) out = out.slice(out.length - MAX_TRANSCRIPT_CHARS)
  return out
}

export function buildDebriefPrompt(scenario: { title: string; aiRole: string; politeness: 'haeyo' | 'hamnida' }, turns: readonly Pick<Turn, 'role' | 'text'>[]): string {
  const level = scenario.politeness === 'hamnida' ? 'formell (-습니다/-ㅂ니다)' : 'höflich (-아요/-어요)'
  return [
    'Du bist ein wertschätzender Koreanisch-Lehrer. Hier ist die Mitschrift eines Übungsgesprächs (Szenario: ' + scenario.title + ', Partnerrolle: ' + scenario.aiRole + ', gewünschte Höflichkeit: ' + level + ').',
    'Mitschrift (automatisch transkribiert, kleine Hörfehler sind möglich):',
    formatTranscript(turns),
    '',
    'Aufgabe:',
    `1. Wähle höchstens ${MAX_CORRECTIONS} konkrete Verbesserungen aus den Sätzen der LERNENDEN. Nur echte Fehler oder deutlich unnatürliche Formulierungen; gib genau den Satz der Lernenden („said“), die natürlichere Version („better“) und eine kurze, freundliche Begründung auf Deutsch („note“). Gibt es nichts zu verbessern: leere Liste.`,
    `2. Nenne höchstens ${MAX_NEW_WORDS} nützliche koreanische Wörter aus den Zügen des PARTNERS (Grundform) mit deutscher Bedeutung.`,
    'Antworte AUSSCHLIESSLICH mit gültigem JSON in genau dieser Form, ohne Markdown und ohne Text davor oder danach:',
    '{"corrections":[{"said":"...","better":"...","note":"..."}],"newWords":[{"ko":"...","de":"..."}]}',
  ].join('\n')
}

function cleanStr(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

function extractJson(raw: string): unknown {
  const text = stripJsonFence(raw)
  try {
    return JSON.parse(text)
  } catch {
    const a = text.indexOf('{')
    const b = text.lastIndexOf('}')
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(text.slice(a, b + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

export const EMPTY_DEBRIEF: Debrief = { corrections: [], newWords: [] }

/** Robuster Parser: kaputtes oder fehlendes JSON ergibt eine leere Nachbesprechung, nie einen Fehler. */
export function parseDebrief(raw: string | null | undefined): Debrief {
  if (!raw || typeof raw !== 'string') return { corrections: [], newWords: [] }
  const root = extractJson(raw)
  if (!root || typeof root !== 'object') return { corrections: [], newWords: [] }
  const obj = root as { corrections?: unknown; newWords?: unknown }

  const corrections: DebriefCorrection[] = []
  if (Array.isArray(obj.corrections)) {
    for (const item of obj.corrections) {
      if (!item || typeof item !== 'object') continue
      const c = item as Record<string, unknown>
      const said = cleanStr(c.said)
      const better = cleanStr(c.better)
      if (!said || !better || said === better || !hasHangul(better)) continue
      const note = cleanStr(c.note, 240)
      corrections.push({ said, better, ...(note ? { note } : {}) })
      if (corrections.length === MAX_CORRECTIONS) break
    }
  }

  const newWords: DebriefWord[] = []
  const seen = new Set<string>()
  if (Array.isArray(obj.newWords)) {
    for (const item of obj.newWords) {
      if (!item || typeof item !== 'object') continue
      const w = item as Record<string, unknown>
      const ko = cleanStr(w.ko, 40)
      const de = cleanStr(w.de, 80)
      if (!ko || !de || !hasHangul(ko) || seen.has(ko)) continue
      seen.add(ko)
      newWords.push({ ko, de })
      if (newWords.length === MAX_NEW_WORDS) break
    }
  }
  return { corrections, newWords }
}

/** Nachbesprechung über die „heavyReasoning“-Kette; wirft bei Router-Fehlern (Aufrufer zeigt dann Hinweis). */
export async function requestDebrief(
  scenario: { title: string; aiRole: string; politeness: 'haeyo' | 'hamnida' },
  turns: readonly Pick<Turn, 'role' | 'text'>[],
  router: Pick<AiRouter, 'text'> = aiRouter,
  signal?: AbortSignal,
): Promise<Debrief> {
  const r = await router.text('heavyReasoning', [{ text: buildDebriefPrompt(scenario, turns) }], { budgetMs: 30_000, signal })
  return parseDebrief(r.data)
}

// ---------- „Hänge fest / Tipp“ ----------

export function buildTipPrompt(scenario: { title: string; aiRole: string; userGoal: string; politeness: 'haeyo' | 'hamnida' }, turns: readonly Pick<Turn, 'role' | 'text'>[]): string {
  const style = scenario.politeness === 'hamnida' ? '-습니다/-ㅂ니다' : '-아요/-어요'
  return [
    `Ein Deutscher (A1) übt Koreanisch im Gespräch „${scenario.title}“ (Partner: ${scenario.aiRole}; Ziel: ${scenario.userGoal}).`,
    'Bisheriger Verlauf:',
    formatTranscript(turns.slice(-8)) || '(noch nichts gesagt)',
    `Gib genau 2 kurze, passende Antwortideen für die Lernenden (A1, Stil ${style}, höchstens 8 Wörter) mit deutscher Übersetzung.`,
    'Antworte NUR mit JSON: {"ideas":[{"ko":"...","de":"..."},{"ko":"...","de":"..."}]}',
  ].join('\n')
}

/** Liest Tipp-Antworten robust (max. 2 gültige Ideen, sonst leere Liste). */
export function parseTips(raw: string | null | undefined): BilingualPhrase[] {
  if (!raw) return []
  const root = extractJson(raw)
  const ideas = root && typeof root === 'object' ? (root as { ideas?: unknown }).ideas : null
  if (!Array.isArray(ideas)) return []
  const out: BilingualPhrase[] = []
  for (const it of ideas) {
    if (!it || typeof it !== 'object') continue
    const ko = cleanStr((it as Record<string, unknown>).ko)
    const de = cleanStr((it as Record<string, unknown>).de)
    if (ko && de && hasHangul(ko)) out.push({ ko, de })
    if (out.length === 2) break
  }
  return out
}

export async function requestTips(
  scenario: { title: string; aiRole: string; userGoal: string; politeness: 'haeyo' | 'hamnida' },
  turns: readonly Pick<Turn, 'role' | 'text'>[],
  router: Pick<AiRouter, 'text'> = aiRouter,
  signal?: AbortSignal,
): Promise<BilingualPhrase[]> {
  const r = await router.text('lightText', [{ text: buildTipPrompt(scenario, turns) }], { budgetMs: 10_000, signal })
  return parseTips(r.data)
}

/** Kuratierter Tipp aus scenario.hints passend zum Gesprächsfortschritt (Anzahl Lernenden-Züge). */
export function curatedHint(hints: readonly { phase: string; ideas: readonly BilingualPhrase[] }[], userTurns: number): { phase: string; ideas: readonly BilingualPhrase[] } | null {
  if (!hints.length) return null
  return hints[Math.min(Math.max(0, userTurns), hints.length - 1)]
}
