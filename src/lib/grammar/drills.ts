/**
 * Kontrast-Drills (Sets A–G, Interleaving als Standard), Blitz-Modus,
 * Satzpaare, Mini-Dialoge, DE->KO-Übersetzung und lokale Schwächen-Statistik.
 */
import { aiRouter } from '../aiRouter'
import { sameSentence } from '../ink'
import type { Folder, SentenceHistory, WordItem } from '../../types'
import type { ConjLogEntry } from '../conjWeak'
import { conjugate } from './morphology'
import { attachDetailed, selectParticle, type Particle } from './particles'
import { createRng, generateTasks, type GeneratedTask } from './templateEngine'
import type { GrammarSetId, GrammarTopicId, TaskFormat, TemplateBlank } from './templates'

export type DrillMode = 'contrast' | 'blitz' | 'pairs' | 'dialogues' | 'translate'

export interface ContrastSetMeta {
  id: GrammarSetId
  title: string
  subtitle: string
  badge: string
  targetKeys: readonly string[]
  color: string
  moduleHint: string
}

export const CONTRAST_SETS: readonly ContrastSetMeta[] = [
  {
    id: 'A',
    title: 'Set A · Subjekt, Thema & Objekt',
    subtitle: '이/가 vs. 은/는 vs. 을/를 & 이에요/예요',
    badge: '이/가 · 은/는 · 을/를',
    targetKeys: ['이/가', '은/는', '을/를', '이에요/예요'],
    color: '#0a84ff',
    moduleHint: 'Modul 1–2 (Woche 2–4)',
  },
  {
    id: 'B',
    title: 'Set B · Ort, Ziel & Zeit (Ø)',
    subtitle: '에 vs. 에서 vs. Ø (어제/오늘/내일/모레/지금)',
    badge: '에 · 에서 · Ø',
    targetKeys: ['에', '에서', '∅'],
    color: '#5e5ce6',
    moduleHint: 'Modul 3 (Woche 5–6)',
  },
  {
    id: 'C',
    title: 'Set C · Lebewesen, Ort & Besitz',
    subtitle: '에게/한테/께 vs. 에 vs. 의 (내/제)',
    badge: '에게 · 께 · 의',
    targetKeys: ['에게/한테', '께', '에', '의'],
    color: '#a2845e',
    moduleHint: 'Modul 4 (Woche 6–7)',
  },
  {
    id: 'D',
    title: 'Set D · Aufzählung, Zusatz & Ausschluss',
    subtitle: '과/와/하고 vs. 도 vs. 만 (inkl. Satzpaare)',
    badge: '과/와 · 도 · 만',
    targetKeys: ['과/와', '도', '만', '은/는'],
    color: '#bf5af2',
    moduleHint: 'Modul 4 (Woche 6–7)',
  },
  {
    id: 'E',
    title: 'Set E · Verneinung im Kontrast',
    subtitle: '안 vs. 못 vs. -지 않다 / -지 못하다',
    badge: '안 · 못 · -지',
    targetKeys: ['안', '못', '-지 않다', '-지 못하다'],
    color: '#ff9f0a',
    moduleHint: 'Modul 7 (Woche 11)',
  },
  {
    id: 'F',
    title: 'Set F · Zeit, Höflichkeit & Unregelmäßige',
    subtitle: 'Präsens (ㅂ/ㄷ/ㅡ/ㄹ) vs. Formell vs. Honorativ vs. Vergangenheit',
    badge: 'Beugung · Zeit · Honorativ',
    targetKeys: ['present_irreg', 'formal', 'honorific', 'past'],
    color: '#30d158',
    moduleHint: 'Modul 5, 6 & 8 (Woche 8–13)',
  },
  {
    id: 'G',
    title: 'Set G · Generalprobe (Alle Themen)',
    subtitle: 'Alle Partikeln, Verneinung, Zeiten, Komparativ/Superlativ & Fragewörter',
    badge: 'Generalprobe A1',
    targetKeys: ['이/가', '은/는', '을/를', '에', '에서', '∅', '도', '만', '안', '못', 'honorific', 'past', 'comparison', 'question'],
    color: '#ff375f',
    moduleHint: 'Modul 0–9 (Woche 1–14)',
  },
] as const

export function getContrastSetMeta(id: GrammarSetId): ContrastSetMeta {
  return CONTRAST_SETS.find((s) => s.id === id) ?? CONTRAST_SETS[0]
}

export interface DrillTask extends GeneratedTask {
  /** Antwortmöglichkeiten pro Lücke (für Blitz-Modus / Wahlhilfe) */
  options: readonly (readonly string[])[]
}

export interface DrillOptions {
  set: GrammarSetId
  mode?: DrillMode
  count?: number
  seed?: number
  topics?: readonly GrammarTopicId[]
  words?: readonly WordItem[]
  folders?: readonly Folder[]
  sentenceHistory?: SentenceHistory
  now?: number
}

function shuffleArr<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Kontrastives Interleaving (Greedy Max-Remaining-Count):
 * Vermeidet zwei aufeinanderfolgende Aufgaben mit demselben `targetKey`,
 * wann immer die Verteilung das mathematisch zulässt.
 */
export function interleaveTasks<T extends { targetKey: string }>(tasks: readonly T[]): T[] {
  if (tasks.length <= 2) return [...tasks]

  const queues = new Map<string, T[]>()
  for (const t of tasks) {
    const list = queues.get(t.targetKey)
    if (list) list.push(t)
    else queues.set(t.targetKey, [t])
  }

  const result: T[] = []
  let prevKey: string | null = null

  while (result.length < tasks.length) {
    let bestKey: string | null = null
    let bestLen = -1

    for (const [key, list] of queues) {
      if (!list.length || key === prevKey) continue
      if (list.length > bestLen) {
        bestLen = list.length
        bestKey = key
      }
    }

    // Falls nur noch eine Kategorie übrig ist, muss sie genommen werden
    if (bestKey === null) {
      for (const [key, list] of queues) {
        if (list.length > 0) {
          bestKey = key
          break
        }
      }
    }

    if (bestKey === null) break
    const nextItem = queues.get(bestKey)!.shift()!
    result.push(nextItem)
    prevKey = bestKey
  }

  return result
}

const QUESTION_WORDS = ['누가', '뭐', '어디', '언제', '어느', '왜', '얼마', '무슨', '몇'] as const

function buildOptionsForBlank(blank: TemplateBlank, set: GrammarSetId, rng: () => number): string[] {
  const answer = blank.answer
  const accepted = new Set(blank.accepted ?? [])
  const pool: string[] = []

  const add = (cand: string) => {
    if (!cand || cand === answer || accepted.has(cand) || pool.includes(cand)) return
    pool.push(cand)
  }

  const p = blank.particle
  const n = blank.noun

  // Kontraktionen
  if (n && (answer === '제가' || answer === '내가' || answer === '네가' || answer === '누가')) {
    add(`${n}가`)
    add(n === '저' ? '제' : n === '나' ? '내' : '네')
    add(n === '저' ? '저는' : '나는')
  } else if (n && (answer === '제' || answer === '내' || answer === '네')) {
    add(`${n}의`)
    add(n === '저' ? '제가' : '내가')
    add('우리')
  } else if (p === '안' || p === '못') {
    add(p === '안' ? '못' : '안')
    add('아니')
    add('없')
  } else if (p === '-지 않다' || p === '-지 못하다') {
    add(p === '-지 않다' ? '못해요' : '않아요')
    add('안 해요')
    add('아니에요')
  } else if (p === '제일' || p === '가장') {
    add('더')
    add('보다')
    add('아주')
  } else if (p === '보다') {
    add('처럼')
    add('더')
    add('에서')
  } else if (QUESTION_WORDS.includes(answer as (typeof QUESTION_WORDS)[number]) || p === 'question') {
    for (const q of shuffleArr(QUESTION_WORDS, rng)) add(q)
  } else if (
    blank.verbLemma &&
    (p === 'present_irreg' || p === 'formal' || p === 'honorific' || p === 'past')
  ) {
    const lemma = blank.verbLemma
    try {
      add(conjugate(lemma, { tense: 'present', style: 'informal', honorific: false }).form)
      add(conjugate(lemma, { tense: 'present', style: 'formal', honorific: false }).form)
      add(conjugate(lemma, { tense: 'past', style: 'informal', honorific: false }).form)
      add(conjugate(lemma, { tense: 'present', style: 'informal', honorific: true }).form)
      add(conjugate(lemma, { tense: 'past', style: 'informal', honorific: true }).form)
    } catch {
      /* Fallback unten */
    }
  } else if (n && (p === '이/가' || p === '은/는' || p === '을/를' || p === '과/와' || p === '이에요/예요' || p === '이었어요/였어요')) {
    // Gleiche Partikel-Familie (anderes 받침) + direkte Kontrast-Partikeln
    const otherSame =
      p === '이/가'
        ? answer === '이' ? '가' : '이'
        : p === '을/를'
          ? answer === '을' ? '를' : '을'
          : p === '은/는'
            ? answer === '은' ? '는' : '은'
            : p === '과/와'
              ? answer === '과' ? '와' : '과'
              : p === '이에요/예요'
                ? answer === '이에요' ? '예요' : '이에요'
                : answer === '이었어요' ? '였어요' : '이었어요'
    add(otherSame)

    const contrastParticles: Particle[] =
      set === 'A'
        ? ['이/가', '은/는', '을/를']
        : set === 'D'
          ? ['과/와', '도', '만', '은/는']
          : ['이/가', '은/는', '을/를', '도']
    for (const cp of contrastParticles) {
      add(selectParticle(n, cp))
    }
    if (p === '이에요/예요') {
      add('아니에요')
      add('있어요')
    }
  } else if (p === '에' || p === '에서' || p === '∅' || p === '에게' || p === '한테' || p === '께') {
    const candidates =
      set === 'B'
        ? ['에', '에서', '∅', n ? selectParticle(n, '은/는') : '은']
        : set === 'C'
          ? ['에게', '한테', '께', '에', '의']
          : ['에', '에서', '에게', '∅', '의']
    for (const c of candidates) add(c)
  } else if (p === '도' || p === '만' || p === '의') {
    add('도')
    add('만')
    if (n) {
      add(selectParticle(n, '은/는'))
      add(selectParticle(n, '이/가'))
      add(selectParticle(n, '을/를'))
    }
    add('의')
    add('에')
  }

  // Fallback-Ablenker
  for (const fb of ['이', '가', '은', '는', '을', '를', '에', '에서', '도', '만']) {
    if (pool.length >= 3) break
    add(fb)
  }

  const chosen = [answer, ...shuffleArr(pool, rng).slice(0, 3)]
  return shuffleArr(chosen, rng)
}

function formatFilterForMode(mode: DrillMode): { formats?: readonly TaskFormat[]; excludeFormats?: readonly TaskFormat[] } {
  switch (mode) {
    case 'pairs':
      return { formats: ['pair'] }
    case 'dialogues':
      return { formats: ['dialogue'] }
    case 'translate':
      return { formats: ['translate'] }
    case 'contrast':
    case 'blitz':
      return { excludeFormats: ['translate'] }
  }
}

/**
 * Erstellt eine kontrastive Übungsrunde mit Interleaving als Standard.
 */
export function buildContrastDrill(options: DrillOptions): DrillTask[] {
  const count = Math.max(1, options.count ?? 10)
  const seed = options.seed ?? 42
  const mode = options.mode ?? 'contrast'
  const rng = createRng(seed)
  const formatFilter = formatFilterForMode(mode)

  let rawTasks: GeneratedTask[] = []

  if (mode === 'contrast' || mode === 'blitz') {
    // Ausgewogen über die targetKeys des Sets ziehen, damit Interleaving optimal wirkt
    const meta = getContrastSetMeta(options.set)
    const keys = meta.targetKeys
    const perKeyCount = Math.max(2, Math.ceil(count / keys.length) + 1)
    const buckets: GeneratedTask[][] = keys.map((key, i) =>
      generateTasks({
        set: options.set,
        topics: options.topics,
        targetKeys: [key],
        ...formatFilter,
        count: perKeyCount,
        seed: seed + i * 97,
        words: options.words,
        folders: options.folders,
        sentenceHistory: options.sentenceHistory,
        now: options.now,
      }),
    )

    const seenIds = new Set<string>()
    const seenKo = new Set<string>()
    let roundIdx = 0
    while (rawTasks.length < count) {
      let progressed = false
      for (const bucket of buckets) {
        if (rawTasks.length >= count) break
        const item = bucket[roundIdx]
        if (item && !seenIds.has(item.id) && !seenKo.has(item.ko)) {
          seenIds.add(item.id)
          seenKo.add(item.ko)
          rawTasks.push(item)
          progressed = true
        }
      }
      if (!progressed) break
      roundIdx++
    }

    // Falls noch Plätze fehlen (z. B. kleines Set), allgemein auffüllen
    if (rawTasks.length < count) {
      const extra = generateTasks({
        set: options.set,
        topics: options.topics,
        ...formatFilter,
        count: count * 2,
        seed: seed + 7919,
        words: options.words,
        folders: options.folders,
        sentenceHistory: options.sentenceHistory,
        now: options.now,
      })
      for (const item of extra) {
        if (rawTasks.length >= count) break
        if (!seenIds.has(item.id) && !seenKo.has(item.ko)) {
          seenIds.add(item.id)
          seenKo.add(item.ko)
          rawTasks.push(item)
        }
      }
    }
  } else {
    rawTasks = generateTasks({
      set: options.set,
      topics: options.topics,
      ...formatFilter,
      count,
      seed,
      words: options.words,
      folders: options.folders,
      sentenceHistory: options.sentenceHistory,
      now: options.now,
    })
    // Falls für das konkrete Teil-Set kein Eintrag in diesem Format existiert, set-übergreifend holen
    if (!rawTasks.length) {
      rawTasks = generateTasks({
        set: 'G',
        topics: options.topics,
        ...formatFilter,
        count,
        seed,
        words: options.words,
        folders: options.folders,
        sentenceHistory: options.sentenceHistory,
        now: options.now,
      })
    }
  }

  const interleaved = interleaveTasks(rawTasks.slice(0, count))
  return interleaved.map((task) => ({
    ...task,
    options: task.blanks.map((blank) => buildOptionsForBlank(blank, task.set, rng)),
  }))
}

function normalizeNullToken(v: string): string {
  const s = v.trim().normalize('NFC')
  if (s === 'Ø' || s === 'ø' || s === '-' || s.toLowerCase() === 'keine' || s.toLowerCase() === 'null') {
    return '∅'
  }
  return s
}

export interface BlankCheckResult {
  ok: boolean
  usedAlternative: boolean
  normalizedInput: string
}

/** Prüft eine Lücken-Antwort (inkl. Null-Partikel-Schreibweisen und akzeptierter Alternativen). */
export function checkBlankAnswer(blank: TemplateBlank, userInput: string): BlankCheckResult {
  const normInput = normalizeNullToken(userInput)
  const normExpected = normalizeNullToken(blank.answer)
  if (!normInput) {
    return { ok: false, usedAlternative: false, normalizedInput: normInput }
  }
  if (normInput === normExpected) {
    return { ok: true, usedAlternative: false, normalizedInput: normInput }
  }
  // Falls Nutzer das ganze Wort + Partikel geschrieben hat (z. B. '커피를' statt '를')
  if (blank.noun && blank.particle !== '∅') {
    const fullExpected = `${blank.noun}${normExpected}`
    if (normInput === fullExpected) {
      return { ok: true, usedAlternative: false, normalizedInput: normInput }
    }
  }
  for (const alt of blank.accepted ?? []) {
    const normAlt = normalizeNullToken(alt)
    if (normInput === normAlt || (blank.noun && normInput === `${blank.noun}${normAlt}`)) {
      return { ok: true, usedAlternative: true, normalizedInput: normInput }
    }
  }
  return { ok: false, usedAlternative: false, normalizedInput: normInput }
}

export interface TranslationCheckResult {
  ok: boolean
  feedback: string
  via: 'exact' | 'ai' | 'offline'
}

export function checkTranslationAnswer(expectedKo: string, userKo: string): TranslationCheckResult {
  const ok = sameSentence(expectedKo, userKo)
  return {
    ok,
    feedback: ok
      ? 'Genau richtig übersetzt!'
      : `Erwartet: ${expectedKo}`,
    via: 'exact',
  }
}

/** Optionale KI-Bewertung freier DE->KO-Übersetzungen über `lightText`, mit deterministischem Fallback. */
export async function gradeTranslationWithAi(
  de: string,
  expectedKo: string,
  userKo: string,
): Promise<TranslationCheckResult> {
  const exact = checkTranslationAnswer(expectedKo, userKo)
  if (exact.ok || !userKo.trim() || !aiRouter.hasKey()) {
    return exact
  }
  try {
    const res = await aiRouter.json<{ ok: boolean; feedback: string }>(
      'lightText',
      [
        {
          text:
            `Deutsch: "${de}"\nMusterlösung: "${expectedKo}"\nAntwort des Lernenden: "${userKo}"\n` +
            'Bewerte für A1-Koreanisch: Ist die Antwort grammatisch und inhaltlich richtig (z. B. auch mit 에게/한테, 하고/과/와, 은/는 vs 이/가 wenn natürlich)? ' +
            'Antworte knapp auf Deutsch in max. 2 Sätzen.',
        },
      ],
      {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          feedback: { type: 'string' },
        },
        required: ['ok', 'feedback'],
      },
      { timeoutMs: 8000, budgetMs: 12000 },
    )
    return {
      ok: Boolean(res.data.ok),
      feedback: res.data.feedback?.trim() || exact.feedback,
      via: 'ai',
    }
  } catch {
    return { ...exact, via: 'offline' }
  }
}

// ---------- Lokale Set-Statistik (für Schwächen-Auswahl & PDF) ----------

const LS_GRAMMAR_STATS = 'hangul-studio-v2:grammar-stats'

export type GrammarSetStats = Partial<Record<GrammarSetId, { right: number; wrong: number; updatedAt: number }>>

export function loadGrammarStats(): GrammarSetStats {
  try {
    if (typeof localStorage === 'undefined') return {}
    const raw = localStorage.getItem(LS_GRAMMAR_STATS)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as GrammarSetStats) : {}
  } catch {
    return {}
  }
}

export function saveGrammarStats(stats: GrammarSetStats): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(LS_GRAMMAR_STATS, JSON.stringify(stats))
  } catch {
    /* ignorieren */
  }
}

export function recordGrammarSetResult(set: GrammarSetId, ok: boolean, now = Date.now()): GrammarSetStats {
  const stats = loadGrammarStats()
  const prev = stats[set] ?? { right: 0, wrong: 0, updatedAt: 0 }
  const next: GrammarSetStats = {
    ...stats,
    [set]: {
      right: prev.right + (ok ? 1 : 0),
      wrong: prev.wrong + (ok ? 0 : 1),
      updatedAt: now,
    },
  }
  saveGrammarStats(next)
  return next
}

/** Ermittelt die schwächsten Kontrast-Sets (niedrigste Trefferquote zuerst). */
export function rankWeakSets(stats: GrammarSetStats, conjLog: readonly ConjLogEntry[] = []): GrammarSetId[] {
  const scored: { set: GrammarSetId; acc: number; total: number }[] = []
  const sets: GrammarSetId[] = ['A', 'B', 'C', 'D', 'E', 'F']

  for (const s of sets) {
    const st = stats[s]
    const total = (st?.right ?? 0) + (st?.wrong ?? 0)
    if (total > 0) {
      scored.push({ set: s, acc: st!.right / total, total })
    }
  }

  // Beugungs-Fehler aus conjLog beeinflussen Set F
  if (conjLog.length > 0 && !scored.some((x) => x.set === 'F')) {
    const right = conjLog.filter((c) => c.ok).length
    scored.push({ set: 'F', acc: right / conjLog.length, total: conjLog.length })
  }

  if (!scored.length) {
    return ['A', 'B', 'C', 'E']
  }

  scored.sort((a, b) => a.acc - b.acc || b.total - a.total)
  const ordered = scored.map((x) => x.set)
  for (const fallback of ['A', 'B', 'C', 'D', 'E', 'F'] as GrammarSetId[]) {
    if (!ordered.includes(fallback)) ordered.push(fallback)
  }
  return ordered
}

export { attachDetailed }
