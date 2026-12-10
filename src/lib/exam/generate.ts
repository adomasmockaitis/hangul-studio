/**
 * Hybride Klausur-Erstellung:
 * - deterministische Teile (Partikeln, 이에요/예요, Konjugation, Verneinung, Vergleich, Fragewörter, Aussprache,
 *   Fehlersuche) entstehen offline;
 * - freie Teile (Vorstellung, Übersetzung) kommen per KI (aiRouter, Profil heavyReasoning), mit Offline-Reserve-Pool.
 */
import type { GenerateOptions, GenerateResult, GeminiPart } from '../aiRouter'
import { aiRouter } from '../aiRouter'
import type { AiProfile } from '../aiModels'
import {
  buildComparisonTasks,
  buildConjugationTasks,
  buildCopulaTasks,
  buildErrorTasks,
  buildNegationTasks,
  buildOfflineIntro,
  buildOfflineTranslation,
  buildParticleTasks,
  buildPronunciationTasks,
  buildQuestionWordTasks,
  type Rnd,
} from './pool'
import { resolveExamConfig, type ExamConfig } from './profiles'
import {
  EXAM_TOPICS,
  type ExamPaper,
  type ExamTask,
  type ExamTopic,
  type ExamVocabWord,
  type FreeKoTask,
  type TranslateTask,
} from './types'

/** Teilmenge des AiRouter, die Erstellung und Bewertung brauchen (in Tests ersetzbar) */
export interface ExamAiRouter {
  hasKey(): boolean
  json<T>(
    profile: AiProfile,
    parts: GeminiPart[],
    schema: Record<string, unknown>,
    opts?: GenerateOptions & { system?: string },
  ): Promise<GenerateResult<T>>
}

export const EXAM_AI_PROFILE: AiProfile = 'heavyReasoning'

export interface AiFreeContent {
  intro: { q: string; sample: string }[]
  koDe: { ko: string; de: string }[]
  deKo: { de: string; ko: string; alternatives: string[] }[]
}

const HANGUL = /[가-힣]/

export function buildGenerationPrompt(
  need: { intro: number; koDe: number; deKo: number },
  vocab: ExamVocabWord[] = [],
): string {
  const vocabLine = vocab
    .slice(0, 80)
    .map((w) => `${w.korean}=${w.german}`)
    .join('; ')
  return [
    'Du erstellst freie Aufgaben für eine Koreanisch-Klausur (Niveau A1) für deutschsprachige Lernende.',
    'Schwierigkeit: Präsens (-아요/-어요/-해요), einfache Vergangenheit, Partikeln, keine Nebensätze.',
    vocabLine
      ? `Bevorzuge Wörter aus dem Wortschatz der lernenden Person: ${vocabLine}. Zusätzlich erlaubt: Pronomen, Zahlen, Grundwörter des A1-Kurses.`
      : 'Nutze elementaren A1-Wortschatz (Familie, Essen, Schule, Alltag).',
    '',
    'Erzeuge:',
    `- "intro": genau ${need.intro} persönliche Fragen auf Koreanisch (Vorstellung: Name, Herkunft, Beruf, Wohnort, Hobby …) mit kurzer koreanischer Musterantwort "sample".`,
    `- "koDe": genau ${need.koDe} koreanische Sätze (1–2 kurze Sätze) mit natürlicher deutscher Übersetzung "de".`,
    `- "deKo": genau ${need.deKo} deutsche Sätze "de" mit korrekter koreanischer Übersetzung "ko" und bis zu 3 weiteren korrekten Varianten in "alternatives" (z. B. mit/ohne 저는, 해요- und 합니다-Stil).`,
    'Alle Sätze müssen grammatisch korrekt sein (받침-Regeln bei 이/가, 을/를, 은/는, 과/와, 이에요/예요). Keine Sätze mit 에 nach 오늘/내일/어제/지금.',
    'Antworte ausschließlich mit JSON.',
  ].join('\n')
}

export const GENERATION_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    intro: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { q: { type: 'STRING' }, sample: { type: 'STRING' } },
        required: ['q', 'sample'],
      },
    },
    koDe: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { ko: { type: 'STRING' }, de: { type: 'STRING' } },
        required: ['ko', 'de'],
      },
    },
    deKo: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          de: { type: 'STRING' },
          ko: { type: 'STRING' },
          alternatives: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['de', 'ko'],
      },
    },
  },
  required: ['intro', 'koDe', 'deKo'],
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** Bereinigt die KI-Antwort; ungültige Einträge werden verworfen */
export function sanitizeAiContent(raw: unknown): AiFreeContent {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const arr = (k: string): unknown[] => (Array.isArray(o[k]) ? (o[k] as unknown[]) : [])
  const rec = (x: unknown) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
  return {
    intro: arr('intro')
      .map(rec)
      .map((x) => ({ q: str(x.q), sample: str(x.sample) }))
      .filter((x) => HANGUL.test(x.q) && x.q.length <= 120),
    koDe: arr('koDe')
      .map(rec)
      .map((x) => ({ ko: str(x.ko), de: str(x.de) }))
      .filter((x) => HANGUL.test(x.ko) && x.de && !x.de.match(HANGUL)),
    deKo: arr('deKo')
      .map(rec)
      .map((x) => ({
        de: str(x.de),
        ko: str(x.ko),
        alternatives: (Array.isArray(x.alternatives) ? x.alternatives : []).map(str).filter((a) => HANGUL.test(a)),
      }))
      .filter((x) => x.de && !x.de.match(HANGUL) && HANGUL.test(x.ko)),
  }
}

export async function fetchAiFreeContent(
  need: { intro: number; koDe: number; deKo: number },
  vocab: ExamVocabWord[],
  router: ExamAiRouter = aiRouter,
): Promise<AiFreeContent> {
  const r = await router.json<unknown>(EXAM_AI_PROFILE, [{ text: buildGenerationPrompt(need, vocab) }], GENERATION_SCHEMA, {
    timeoutMs: 40_000,
    budgetMs: 70_000,
  })
  return sanitizeAiContent(r.data)
}

type Draft = Omit<ExamTask, 'id'>

export interface GenerateExamOptions {
  vocab?: ExamVocabWord[]
  router?: ExamAiRouter
  rnd?: Rnd
  now?: () => number
  /** KI deaktivieren (nur Offline-Pool) */
  offlineOnly?: boolean
}

function topicDrafts(topic: ExamTopic, count: number, rnd: Rnd): Draft[] {
  const withTopic = <T extends object>(items: T[]): Draft[] => items.map((x) => ({ ...x, topic }) as unknown as Draft)
  switch (topic) {
    case 'intro':
      return withTopic(buildOfflineIntro(count, rnd))
    case 'copula':
      return withTopic(buildCopulaTasks(count, rnd))
    case 'particles':
      return withTopic(buildParticleTasks(count, rnd))
    case 'translation':
      return withTopic(buildOfflineTranslation(count, rnd))
    case 'conjugation':
      return withTopic(buildConjugationTasks(count, rnd))
    case 'negation':
      return withTopic(buildNegationTasks(count, rnd))
    case 'comparison':
      return withTopic(buildComparisonTasks(count, rnd))
    case 'questionWords':
      return withTopic(buildQuestionWordTasks(count, rnd))
    case 'pronunciation':
      return withTopic(buildPronunciationTasks(count, rnd))
    case 'errorSpotting':
      return withTopic(buildErrorTasks(count, rnd))
  }
}

/** Reine Offline-Klausur (deterministisch + Reserve-Pool), synchron */
export function buildOfflineExam(config: ExamConfig, opts: { rnd?: Rnd; now?: () => number } = {}): ExamPaper {
  const rnd = opts.rnd ?? Math.random
  const now = (opts.now ?? Date.now)()
  const drafts: Draft[] = []
  for (const topic of EXAM_TOPICS) {
    if (!config.topics.includes(topic)) continue
    drafts.push(...topicDrafts(topic, config.counts[topic] ?? 0, rnd))
  }
  return {
    id: `exam-${now.toString(36)}-${Math.floor(rnd() * 1e6).toString(36)}`,
    createdAt: now,
    profile: config.profile,
    title: config.title,
    topics: [...config.topics],
    durationMs: config.durationMin * 60_000,
    tasks: drafts.map((d, i) => ({ ...d, id: `t${i + 1}` }) as ExamTask),
    aiUsed: false,
  }
}

/** Ersetzt Vorstellung/Übersetzung durch KI-Aufgaben, soweit gültige KI-Inhalte vorliegen (Rest bleibt Offline-Reserve) */
export function mergeAiContent(paper: ExamPaper, ai: AiFreeContent): ExamPaper {
  let used = false
  let introIdx = 0
  let koDeIdx = 0
  let deKoIdx = 0
  const tasks = paper.tasks.map((t): ExamTask => {
    if (t.kind === 'free-ko') {
      const c = ai.intro[introIdx++]
      if (!c) return t
      used = true
      return { ...t, q: c.q, sample: c.sample || t.sample, source: 'ai' } satisfies FreeKoTask
    }
    if (t.kind === 'translate') {
      if (t.dir === 'ko-de') {
        const c = ai.koDe[koDeIdx++]
        if (!c) return t
        used = true
        return { ...t, prompt: c.ko, sample: c.de, source: 'ai' } satisfies TranslateTask
      }
      const c = ai.deKo[deKoIdx++]
      if (!c) return t
      used = true
      return { ...t, prompt: c.de, sample: c.ko, alternatives: c.alternatives, source: 'ai' } satisfies TranslateTask
    }
    return t
  })
  return { ...paper, tasks, aiUsed: used }
}

/** Erstellt die komplette Klausur; bei fehlender/gestörter KI greift der Offline-Reserve-Pool */
export async function generateExam(config: ExamConfig, opts: GenerateExamOptions = {}): Promise<ExamPaper> {
  const base = buildOfflineExam(config, opts)
  const router = opts.router ?? aiRouter
  const need = {
    intro: base.tasks.filter((t) => t.kind === 'free-ko').length,
    koDe: base.tasks.filter((t) => t.kind === 'translate' && t.dir === 'ko-de').length,
    deKo: base.tasks.filter((t) => t.kind === 'translate' && t.dir === 'de-ko').length,
  }
  if (need.intro + need.koDe + need.deKo === 0) return base
  if (opts.offlineOnly) return { ...base, aiNote: 'Offline-Aufgaben (KI nicht genutzt).' }
  if (!router.hasKey()) {
    return { ...base, aiNote: 'Kein API-Key hinterlegt – freie Aufgaben stammen aus dem Offline-Pool.' }
  }
  try {
    const ai = await fetchAiFreeContent(need, opts.vocab ?? [], router)
    const merged = mergeAiContent(base, ai)
    return merged.aiUsed ? merged : { ...merged, aiNote: 'KI lieferte keine gültigen Aufgaben – Offline-Pool verwendet.' }
  } catch {
    return { ...base, aiNote: 'KI nicht erreichbar – freie Aufgaben stammen aus dem Offline-Pool.' }
  }
}

/** Komfortfunktion: Profil + Optionen → Klausur */
export function generateExamForProfile(
  profile: Parameters<typeof resolveExamConfig>[0],
  cfg: Parameters<typeof resolveExamConfig>[1],
  opts: GenerateExamOptions = {},
): Promise<ExamPaper> {
  return generateExam(resolveExamConfig(profile, cfg), opts)
}
