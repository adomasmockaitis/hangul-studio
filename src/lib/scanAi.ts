/**
 * KI-Funktionen für Wörterbuch, Datei-Scanner, Dubletten-Schärfung und Tippfehler-Prüfung.
 * Alle Aufrufe laufen ausschließlich über `aiRouter` (Key nur im Header, automatisches Fallback).
 */
import { aiRouter, responseText, stripJsonFence, type GeminiPart } from './aiRouter'
import type { HygieneIssueKind, HygieneSuggestion } from './dictHygiene'
import { distinguishPrompt, parseDistinguish, type DupEntry } from './scanDuplicates'
import type { WordItem, WordType } from '../types'

export type StatusFn = (msg: string) => void

export interface ExtractedWord {
  korean: string
  german: string
  pronunciation?: string
  wordType?: string
  tags?: string[]
  conjugations?: Record<string, string>
}

export type ExtractInput = { text: string } | { mimeType: string; base64: string }

const EXTRACT_PROMPT = `Du bist ein Experte für Koreanisch-Unterricht für deutschsprachige Lernende.
Extrahiere aus dem folgenden Material (auch aus unordentlichen Übungsblättern, Kursfolien, Screenshots oder Vokabellisten) ALLE koreanischen Vokabeln.
Antworte ausschließlich mit einem JSON-Array. Jedes Element hat diese Felder:
- "korean": Das koreanische Wort. Verben und Adjektive IMMER in die Grundform (Wörterbuchform auf -다) umwandeln, z. B. "가다" statt "가요".
- "german": Deutsche Übersetzung – aus dem Material übernehmen oder präzise ins Deutsche übersetzen.
- "pronunciation": Aussprachehilfe NUR in Hangul in eckigen Klammern wie "[학꾜]", falls Lautverschiebungen auftreten, sonst "". NIEMALS Romanisierung oder lateinische Buchstaben.
- "wordType": genau einer von "verb", "adjective", "noun", "other".
- "tags": Array deutscher Tags: immer die Wortart (z. B. "#Verb", "#Adjektiv", "#Nomen") plus ein Thema (z. B. "#Essen", "#Schule", "#Personen").
- "conjugations": Nur bei Verben/Adjektiven, Objekt mit den vier korrekt berechneten Formen: "presentPolite" (-아요/-어요/-해요), "presentFormal" (-습니다/-ㅂ니다), "pastPolite" (-았어요/-었어요/-했어요), "futurePolite" (-(으)ㄹ 거예요, z. B. "갈 거예요").
Keine Duplikate. Ignoriere reine Grammatikerklärungen und ganze Sätze, sofern sie keine Vokabeln sind. Wenn nichts Passendes gefunden wird, antworte mit [].`

function parseJson<T>(text: string): T {
  return JSON.parse(stripJsonFence(text)) as T
}

/** Rettet vollständige Objekte aus einem abgeschnittenen JSON-Array */
function salvageArray(text: string): unknown[] {
  const t = stripJsonFence(text)
  const start = t.indexOf('[')
  if (start < 0) return []
  for (let end = t.lastIndexOf('}'); end > start; end = t.lastIndexOf('}', end - 1)) {
    try {
      const arr = JSON.parse(t.slice(start, end + 1) + ']')
      if (Array.isArray(arr)) return arr
    } catch {
      /* weiter nach vorne suchen */
    }
  }
  return []
}

/**
 * Vokabeln aus Text, Bild oder PDF per KI (`heavyReasoning`) extrahieren.
 * Wirft `AiAuthError` oder `AiUnavailableError`, wenn kein Key hinterlegt bzw. kein Modell erreichbar ist.
 */
export async function extractVocabularyAi(
  input: ExtractInput,
  onStatus?: StatusFn,
): Promise<{ words: ExtractedWord[]; truncated: boolean; model: string }> {
  const parts: GeminiPart[] =
    'text' in input
      ? [{ text: `${EXTRACT_PROMPT}\n\nMaterial:\n"""\n${input.text}\n"""` }]
      : [{ text: EXTRACT_PROMPT }, { inlineData: { mimeType: input.mimeType, data: input.base64 } }]

  const res = await aiRouter.generate(
    'heavyReasoning',
    {
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    },
    {
      timeoutMs: 90_000,
      onSwitch: (from, to) => {
        if (to) onStatus?.(`${from} nicht verfügbar – wechsle zu ${to} …`)
      },
    },
  )

  const text = responseText(res.data)
  let parsed: unknown
  let truncated = false
  try {
    parsed = parseJson<unknown>(text)
  } catch {
    parsed = salvageArray(text)
    truncated = true
  }
  const arr = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { words?: unknown })?.words)
      ? (parsed as { words: unknown[] }).words
      : []
  return { words: arr as ExtractedWord[], truncated, model: res.model }
}

export type WordDraft = Pick<WordItem, 'korean' | 'german' | 'pronunciation' | 'wordType' | 'conjugations'>

/** Einzelnes koreanisches Wort über `lightText` um Übersetzung, Aussprache, Wortart und Beugungen ergänzen. */
export async function completeWordAi(korean: string, onStatus?: StatusFn): Promise<Partial<WordDraft>> {
  const prompt =
    `Koreanisches Wort: "${korean}". Antworte nur als JSON mit den Feldern: ` +
    '"german" (kurze deutsche Übersetzung), ' +
    '"pronunciation" (NUR wenn sich die Aussprache durch Lautverschiebung vom Schriftbild unterscheidet: Aussprache in Hangul in eckigen Klammern wie "[학꾜]", sonst leerer String; KEINE Romanisierung), ' +
    '"wordType" (genau einer von: verb, adjective, noun, other), ' +
    'und nur für Verben/Adjektive "conjugations" mit den Feldern presentPolite (-아요/-어요/-해요), presentFormal (-습니다/-ㅂ니다), pastPolite (-았어요/-었어요/-했어요), futurePolite (-(으)ㄹ 거예요) als vollständig ausgeschriebene Formen.'

  const res = await aiRouter.generate(
    'lightText',
    {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    },
    {
      timeoutMs: 25_000,
      onSwitch: (from, to) => {
        if (to) onStatus?.(`${from} nicht verfügbar – wechsle zu ${to} …`)
      },
    },
  )
  return parseJson<Partial<WordDraft>>(responseText(res.data))
}

/** Batch-Übersetzungs-Prompt über `lightText` ausführen (für `fillTranslations`). */
export async function translateBatchAi(prompt: string): Promise<string> {
  const res = await aiRouter.text('lightText', [{ text: prompt }], { timeoutMs: 25_000 })
  return res.data
}

/** Schärft deutsche Übersetzungen einer Dubletten-Gruppe über `lightText`. */
export async function sharpenTranslationsAi(entries: DupEntry[]): Promise<Map<string, string>> {
  const res = await aiRouter.text('lightText', [{ text: distinguishPrompt(entries) }], { timeoutMs: 25_000 })
  const out = parseDistinguish(res.data)
  if (!out.length) throw new Error('Keine verwertbare Antwort')
  const norm = (s: string) => s.replace(/\s+/g, '')
  const changes = new Map<string, string>()
  entries.forEach((e, i) => {
    const hit = out.find((o) => norm(o.korean) === norm(e.korean)) ?? out[i]
    if (hit && hit.german !== e.german) changes.set(e.id, hit.german)
  })
  return changes
}

const VALID_ISSUES = new Set<HygieneIssueKind>([
  'typo',
  'particle_remnant',
  'missing_da_base',
  'whitespace_punctuation',
  'mixed_script',
])
const VALID_WORD_TYPES = new Set<WordType>(['verb', 'adjective', 'noun', 'other'])

/**
 * Prüft bis zu 60 Wörterbuch-Einträge je Batch per KI (`lightText`) auf subtile Tippfehler,
 * mitgespeicherte Partikeln oder fehlende `-다`-Grundformen.
 */
export async function suggestHygieneAi(words: readonly WordItem[]): Promise<HygieneSuggestion[]> {
  if (!words.length) return []
  const byId = new Map(words.map((w) => [w.id, w]))
  const out: HygieneSuggestion[] = []
  const batchSize = 60

  for (let i = 0; i < words.length; i += batchSize) {
    const batch = words.slice(i, i + batchSize)
    const compact = batch.map((w) => ({
      id: w.id,
      ko: w.korean,
      de: w.german,
      type: w.wordType,
    }))
    const prompt = [
      'Prüfe diese koreanisch-deutschen Vokabeln auf echte Qualitätsprobleme:',
      '1. Tippfehler oder phonetische Falschschreibungen im Koreanischen (z. B. 도사관 → 도서관).',
      '2. Mitgespeicherte Partikeln/Kontextreste (z. B. 학교에 → 학교, 친구와 함께 → 친구).',
      '3. Verben/Adjektive, die konjugiert statt in der Grundform auf -다 stehen (z. B. 먹어요 → 먹다).',
      '4. Offensichtlich vertauschte oder fehlerhafte Zuordnungen.',
      'Melde NUR eindeutige Fehler. Korrekte Wörterbuchformen komplett weglassen.',
      'Antworte ausschließlich als JSON-Array:',
      '[{"id":"...","issue":"typo|particle_remnant|missing_da_base|mixed_script","message":"Kurze deutsche Begründung","korean":"korrigiertes Koreanisch (optional)","german":"korrigiertes Deutsch (optional)","wordType":"verb|adjective|noun|other (optional)"}]',
      '',
      JSON.stringify(compact),
    ].join('\n')

    const res = await aiRouter.generate(
      'lightText',
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      },
      { timeoutMs: 30_000 },
    )
    const raw = parseJson<unknown>(responseText(res.data))
    if (!Array.isArray(raw)) continue

    for (const item of raw) {
      if (!item || typeof item !== 'object') continue
      const r = item as Record<string, unknown>
      const id = typeof r.id === 'string' ? r.id : ''
      const word = byId.get(id)
      if (!word) continue
      const issue: HygieneIssueKind = VALID_ISSUES.has(r.issue as HygieneIssueKind) ? (r.issue as HygieneIssueKind) : 'typo'
      const message = typeof r.message === 'string' && r.message.trim() ? r.message.trim() : 'KI-Korrekturvorschlag'
      const fix: Partial<WordItem> = {}
      if (typeof r.korean === 'string' && r.korean.trim() && r.korean.trim() !== word.korean) {
        fix.korean = r.korean.trim()
      }
      if (typeof r.german === 'string' && r.german.trim() && r.german.trim() !== word.german) {
        fix.german = r.german.trim()
      }
      if (typeof r.wordType === 'string' && VALID_WORD_TYPES.has(r.wordType as WordType) && r.wordType !== word.wordType) {
        fix.wordType = r.wordType as WordType
      }
      if (!Object.keys(fix).length) continue
      out.push({ wordId: id, issue, message, fix })
    }
  }

  return out
}
