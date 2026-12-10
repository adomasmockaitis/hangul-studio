import { aiRouter } from '../aiRouter'
import { hasBatchim, normalizeKorean } from '../hangul'
import { isOnCooldown } from '../mergeV3'
import { SENTENCE_COOLDOWN_MS, SENTENCE_HISTORY_MAX, type SentenceHistory, type WordItem } from '../../types'

export const RECENT_NEGATIVE_LIMIT = 10

export interface ContextSentence {
  /** Vollständiger koreanischer Satz */
  ko: string
  /** Satz mit Lücke `___` */
  clozeKo: string
  /** Erwartete Lücken-Antwort (z. B. Grundform oder gebeugte Form im Satz) */
  answer: string
  /** Deutsche Übersetzung */
  de: string
  /** Herkunft des Satzes */
  source: 'word' | 'template' | 'ai'
  /** Eindeutiger Schlüssel für `sentenceHistory` */
  historyKey: string
}

export type ContextAiGenerator = (
  word: WordItem,
  recentSentences: string[],
) => Promise<Omit<ContextSentence, 'source' | 'historyKey'> | null>

export function sentenceHistoryKey(ko: string): string {
  return `ctx:${ko.normalize('NFC').trim()}`
}

/**
 * Liefert die letzten bis zu `limit` (Standard: 10) gesehenen Sätze als Negativliste für die KI.
 */
export function extractRecentSentences(history: SentenceHistory, limit = RECENT_NEGATIVE_LIMIT): string[] {
  if (limit <= 0) return []
  const sorted = Object.entries(history).sort(
    ([ka, a], [kb, b]) => b.seen - a.seen || ka.localeCompare(kb),
  )
  const out: string[] = []
  const seen = new Set<string>()
  for (const [key] of sorted) {
    const text = key.replace(/^ctx:/, '').trim()
    if (!text || seen.has(text)) continue
    seen.add(text)
    out.push(text)
    if (out.length >= limit) break
  }
  return out
}

/**
 * Protokolliert einen gesehenen bzw. richtig gelösten Kontext-Satz in `SentenceHistory`.
 */
export function recordSentenceHistory(
  history: SentenceHistory,
  key: string,
  opts: { correct?: boolean; now?: number } = {},
): SentenceHistory {
  const now = opts.now ?? Date.now()
  const prev = history[key]
  const nextEntry = opts.correct
    ? { seen: now, correct: now }
    : prev?.correct
      ? { seen: now, correct: prev.correct }
      : { seen: now }

  const updated: SentenceHistory = { ...history, [key]: nextEntry }
  const entries = Object.entries(updated)
  if (entries.length <= SENTENCE_HISTORY_MAX) return updated

  entries.sort(
    ([ka, a], [kb, b]) =>
      Math.max(b.seen, b.correct ?? 0) - Math.max(a.seen, a.correct ?? 0) || ka.localeCompare(kb),
  )
  return Object.fromEntries(entries.slice(0, SENTENCE_HISTORY_MAX))
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Baut mögliche Oberflächenformen eines Wortes (Grundform, Konjugationen, Verbstamm).
 */
function candidateForms(word: WordItem): string[] {
  const forms: string[] = []
  const conj = word.conjugations
  if (conj) {
    for (const f of [conj.presentPolite, conj.pastPolite, conj.presentFormal, conj.futurePolite]) {
      if (f?.trim()) forms.push(f.trim())
    }
  }
  const base = word.korean.trim()
  if (base) forms.push(base)
  if ((word.wordType === 'verb' || word.wordType === 'adjective') && base.endsWith('다') && base.length >= 2) {
    forms.push(base.slice(0, -1))
  }
  return [...new Set(forms)].sort((a, b) => b.length - a.length)
}

/**
 * Versucht aus den gespeicherten Beispielsätzen des Wortes (`word.examples`)
 * einen Lückensatz zu erzeugen. Bevorzugt Sätze außerhalb des 48-h-Cooldowns.
 */
export function clozeFromWordExample(
  word: WordItem,
  history: SentenceHistory = {},
  now = Date.now(),
): ContextSentence | null {
  const examples = word.examples ?? []
  if (!examples.length) return null

  const forms = candidateForms(word)
  const matches: ContextSentence[] = []

  for (const ex of examples) {
    const ko = ex.ko.trim()
    if (!ko) continue

    let answer = ''
    let clozeKo = ''

    for (const form of forms) {
      if (!form) continue
      const idx = ko.indexOf(form)
      if (idx >= 0) {
        // Bei Verbstamm-Match das ganze Wort bis zum nächsten Leerzeichen/Satzzeichen ersetzen
        const tokenMatch = ko.match(new RegExp(`${escapeRegExp(form)}[가-힣]*`))
        const matched = tokenMatch?.[0] ?? form
        answer = matched
        clozeKo = ko.replace(matched, '___')
        break
      }
    }

    if (!clozeKo) continue
    matches.push({
      ko,
      clozeKo,
      answer,
      de: ex.de.trim() || word.german,
      source: 'word',
      historyKey: sentenceHistoryKey(ko),
    })
  }

  if (!matches.length) return null
  const fresh = matches.find((m) => !isOnCooldown(history, m.historyKey, now, SENTENCE_COOLDOWN_MS))
  return fresh ?? matches[0]
}

function lastSyllable(text: string): string {
  const chars = Array.from(text.trim()).filter((c) => /[가-힣]/.test(c))
  return chars[chars.length - 1] ?? ''
}

function particleIeyo(word: string): string {
  return hasBatchim(lastSyllable(word)) ? '이에요' : '예요'
}

function particleIGa(word: string): string {
  return hasBatchim(lastSyllable(word)) ? '이' : '가'
}

function particleEulReul(word: string): string {
  return hasBatchim(lastSyllable(word)) ? '을' : '를'
}

function buildOfflineCandidates(word: WordItem): ContextSentence[] {
  const koWord = word.korean.trim()
  const deMeaning = word.german.trim()
  const candidates: Omit<ContextSentence, 'source' | 'historyKey'>[] = []

  if (word.wordType === 'noun') {
    const cop = particleIeyo(koWord)
    const obj = particleEulReul(koWord)
    const subj = particleIGa(koWord)
    candidates.push(
      {
        ko: `이것은 ${koWord}${cop}.`,
        clozeKo: `이것은 ___${cop}.`,
        answer: koWord,
        de: `Das ist „${deMeaning}“.`,
      },
      {
        ko: `저는 ${koWord}${obj} 좋아해요.`,
        clozeKo: `저는 ___${obj} 좋아해요.`,
        answer: koWord,
        de: `Ich mag „${deMeaning}“.`,
      },
      {
        ko: `여기에 ${koWord}${subj} 있어요.`,
        clozeKo: `여기에 ___${subj} 있어요.`,
        answer: koWord,
        de: `Hier gibt es „${deMeaning}“.`,
      },
    )
  } else if (word.wordType === 'verb') {
    const form = word.conjugations?.presentPolite?.trim() || koWord
    candidates.push(
      {
        ko: `저는 오늘 한국어로 ${form}.`,
        clozeKo: '저는 오늘 한국어로 ___.',
        answer: form,
        de: `Heute: „${deMeaning}“.`,
      },
      {
        ko: `친구와 같이 자주 ${form}.`,
        clozeKo: '친구와 같이 자주 ___.',
        answer: form,
        de: `Gemeinsam mit Freunden: „${deMeaning}“.`,
      },
    )
  } else if (word.wordType === 'adjective') {
    const form = word.conjugations?.presentPolite?.trim() || koWord
    candidates.push(
      {
        ko: `오늘 분위기가 정말 ${form}.`,
        clozeKo: '오늘 분위기가 정말 ___.',
        answer: form,
        de: `Heute wirklich: „${deMeaning}“.`,
      },
      {
        ko: `생각보다 아주 ${form}.`,
        clozeKo: '생각보다 아주 ___.',
        answer: form,
        de: `Ziemlich: „${deMeaning}“.`,
      },
    )
  } else {
    candidates.push({
      ko: `이 표현은 „${koWord}“라고 해요.`,
      clozeKo: '이 표현은 „___“라고 해요.',
      answer: koWord,
      de: `Ausdruck für „${deMeaning}“.`,
    })
  }

  return candidates.map((c) => ({
    ...c,
    source: 'template' as const,
    historyKey: sentenceHistoryKey(c.ko),
  }))
}

/**
 * Erzeugt einen grammatisch passenden Offline-Lückensatz per Schablone.
 */
export function offlineContextSentence(
  word: WordItem,
  history: SentenceHistory = {},
  now = Date.now(),
): ContextSentence {
  const pool = buildOfflineCandidates(word)
  const fresh = pool.find((c) => !isOnCooldown(history, c.historyKey, now, SENTENCE_COOLDOWN_MS))
  return fresh ?? pool[0]
}

/**
 * Erstellt den KI-Prompt (Profil `lightText`) inkl. Negativliste der letzten 10 Sätze.
 */
export function buildContextSentencePrompt(word: WordItem, recentSentences: string[]): string {
  const recent = recentSentences.slice(0, RECENT_NEGATIVE_LIMIT)
  const formHint = word.conjugations?.presentPolite
    ? ` (z. B. gebeugt als „${word.conjugations.presentPolite}“)`
    : ''
  const negativeBlock = recent.length
    ? `\nVermeide unbedingt diese bereits verwendeten Sätze:\n${recent.map((s) => `- ${s}`).join('\n')}`
    : ''

  return (
    `Erstelle genau einen kurzen, natürlichen koreanischen A1-Lückensatz für das Wort „${word.korean}“ ` +
    `(Bedeutung: „${word.german}“${formHint}). ` +
    'In `clozeKo` steht an der Stelle des Zielworts genau `___`. ' +
    '`answer` enthält exakt die im Satz `ko` verwendete Form des Zielworts (koreanisch, ohne Partikel-Lücke wenn möglich). ' +
    '`de` ist die kurze deutsche Übersetzung.' +
    negativeBlock +
    '\nAntworte ausschließlich als JSON mit den Feldern ko, clozeKo, answer, de.'
  )
}

export const defaultContextAiGenerator: ContextAiGenerator = async (word, recentSentences) => {
  const prompt = buildContextSentencePrompt(word, recentSentences)
  const schema: Record<string, unknown> = {
    type: 'OBJECT',
    properties: {
      ko: { type: 'STRING' },
      clozeKo: { type: 'STRING' },
      answer: { type: 'STRING' },
      de: { type: 'STRING' },
    },
    required: ['ko', 'clozeKo', 'answer', 'de'],
  }

  const res = await aiRouter.json<{ ko?: string; clozeKo?: string; answer?: string; de?: string }>(
    'lightText',
    [{ text: prompt }],
    schema,
    { timeoutMs: 12_000, budgetMs: 18_000 },
  )

  const ko = String(res.data?.ko ?? '').trim()
  const clozeKo = String(res.data?.clozeKo ?? '').trim()
  const answer = String(res.data?.answer ?? '').trim()
  const de = String(res.data?.de ?? '').trim()

  if (!/[가-힣]/.test(ko) || !clozeKo.includes('___') || !/[가-힣]/.test(answer)) {
    return null
  }
  return { ko, clozeKo, answer, de: de || word.german }
}

export interface ResolveContextOptions {
  history?: SentenceHistory
  now?: number
  useAi?: boolean
  forceAi?: boolean
  aiGenerate?: ContextAiGenerator
}

/**
 * Liefert einen Kontext-Lückensatz in folgender Priorität:
 * 1. Beispielsatz des Wortes (`word.examples`), sofern nicht `forceAi`
 * 2. Optional KI-Satz (`lightText`) mit Negativliste der letzten 10 Sätze aus `history`
 * 3. Offline-Schablone mit korrekter 받침-Anbindung
 */
export async function resolveContextSentence(
  word: WordItem,
  opts: ResolveContextOptions = {},
): Promise<ContextSentence> {
  const history = opts.history ?? {}
  const now = opts.now ?? Date.now()

  if (!opts.forceAi) {
    const fromWord = clozeFromWordExample(word, history, now)
    if (fromWord) return fromWord
  }

  const canUseAi = Boolean(opts.useAi && (opts.aiGenerate || aiRouter.hasKey()))
  if (canUseAi) {
    const recent = extractRecentSentences(history, RECENT_NEGATIVE_LIMIT)
    const generator = opts.aiGenerate ?? defaultContextAiGenerator
    try {
      const aiRes = await generator(word, recent)
      if (aiRes && aiRes.clozeKo.includes('___') && /[가-힣]/.test(aiRes.answer)) {
        return {
          ...aiRes,
          source: 'ai',
          historyKey: sentenceHistoryKey(aiRes.ko),
        }
      }
    } catch {
      /* Offline-Schablone übernimmt lautloser Fallback */
    }
  }

  return offlineContextSentence(word, history, now)
}

/**
 * Prüft eine koreanische Eingabe gegen einen Kontext-Lückensatz (erlaubt gebeugte Antwort oder Grundform).
 */
export function matchesContextAnswer(input: string, ctx: ContextSentence, word: WordItem): boolean {
  const got = normalizeKorean(input)
  if (!got) return false
  if (got === normalizeKorean(ctx.answer)) return true
  if (got === normalizeKorean(word.korean)) return true
  const polite = word.conjugations?.presentPolite
  if (polite && got === normalizeKorean(polite)) return true
  return false
}
