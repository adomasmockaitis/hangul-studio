/**
 * Bewertung der Klausur.
 * Deterministisch, wo möglich (alles außer freien Antworten); KI nur für Vorstellung und Übersetzungen.
 * Ohne KI (kein Key / Fehler) bleiben freie Antworten „offen“ und werden selbst bewertet.
 */
import { aiRouter } from '../aiRouter'
import type { ExamAiRouter } from './generate'
import { EXAM_AI_PROFILE } from './generate'
import { NULL_PARTICLE_INPUTS } from './pool'
import {
  EXAM_TOPICS,
  maxPointsOf,
  type ErrorTask,
  type ExamAnswers,
  type ExamGradeResult,
  type ExamPaper,
  type ExamTask,
  type NoteResult,
  type TaskGrade,
  type TopicScore,
} from './types'

/** Notenschlüssel (aus v1 übernommen): Untergrenze in Prozent → deutsche Note */
export const GRADE_TABLE: readonly [number, string, number][] = [
  [95, '1,0', 1.0],
  [90, '1,3', 1.3],
  [85, '1,7', 1.7],
  [80, '2,0', 2.0],
  [75, '2,3', 2.3],
  [70, '2,7', 2.7],
  [65, '3,0', 3.0],
  [60, '3,3', 3.3],
  [55, '3,7', 3.7],
  [50, '4,0', 4.0],
]

/**
 * Prozentwert in deutsche Hochschulnote umrechnen:
 * ≥95 → 1,0 · ≥90 → 1,3 · ≥85 → 1,7 · ≥80 → 2,0 · ≥75 → 2,3 · ≥70 → 2,7 ·
 * ≥65 → 3,0 · ≥60 → 3,3 · ≥55 → 3,7 · ≥50 → 4,0 · <50 → 5,0 (nicht bestanden).
 */
export function percentToNote(percent: number): NoteResult {
  const p = Math.round(percent * 1e6) / 1e6
  for (const [min, note, grade] of GRADE_TABLE) {
    if (p >= min) return { note, grade, passed: true }
  }
  return { note: '5,0', grade: 5.0, passed: false }
}

/** Leerzeichen, Satzzeichen und Groß-/Kleinschreibung für den deterministischen Antwortvergleich entfernen */
export function cleanInput(raw: string): string {
  return raw.normalize('NFC').replace(/[\s.,!?·~"'()[\]{}_\-–]+/gu, '').toLowerCase()
}

export function emptyAnswers(paper: ExamPaper): ExamAnswers {
  return Object.fromEntries(paper.tasks.map((t) => [t.id, '']))
}

/** Splittet die Fehlersuche-Antwort `${index}|${korrektur}` */
export function parseErrorAnswer(raw: string): { index: number | null; text: string } {
  const i = raw.indexOf('|')
  if (i < 0) return { index: null, text: raw.trim() }
  const n = Number.parseInt(raw.slice(0, i), 10)
  return { index: Number.isFinite(n) ? n : null, text: raw.slice(i + 1).trim() }
}

export function isAnswered(task: ExamTask, raw: string | undefined): boolean {
  const v = (raw ?? '').trim()
  if (task.kind === 'error') {
    const p = parseErrorAnswer(v)
    return p.index !== null || !!p.text
  }
  return !!v
}

function matchesAny(given: string, candidates: string[]): boolean {
  const g = cleanInput(given)
  return !!g && candidates.some((c) => cleanInput(c) === g)
}

function grade(task: ExamTask, points: number | null, given: string, expected: string, feedback: string, method: TaskGrade['method'] = 'deterministic'): TaskGrade {
  return { taskId: task.id, topic: task.topic, points, max: maxPointsOf(task), given, expected, feedback, method }
}

/** Deterministische Bewertung; liefert null, wenn die Aufgabe eine freie Antwort braucht (KI/Selbstbewertung) */
export function gradeDeterministic(task: ExamTask, rawAnswer: string | undefined): TaskGrade | null {
  const given = (rawAnswer ?? '').trim()
  switch (task.kind) {
    case 'copula': {
      const stemClean = cleanInput(task.stem)
      const lastWord = cleanInput(task.stem.split(/\s+/).pop() ?? '')
      const g = cleanInput(given)
      const ok = !!g && (g === task.answer || g === stemClean + task.answer || g === lastWord + task.answer)
      return grade(task, ok ? 1 : 0, given, task.answer, ok ? 'Richtig!' : `Richtig ist „${task.answer}“ (nach Vokal 예요, nach 받침 이에요).`)
    }
    case 'particle': {
      const gRaw = given.toLowerCase()
      const gClean = cleanInput(given)
      const nounClean = cleanInput(task.noun)
      const isNull = task.answer === 'Ø'
      let ok = false
      if (isNull) {
        ok = NULL_PARTICLE_INPUTS.some((n) => n.toLowerCase() === gRaw) || (!!gClean && gClean === nounClean)
      } else if (gClean && !NULL_PARTICLE_INPUTS.some((n) => n.toLowerCase() === gRaw)) {
        const all = [task.answer, ...task.accepted]
        ok = all.some((c) => {
          const cc = cleanInput(c)
          return gClean === cc || gClean === nounClean + cc
        })
      }
      const alt = task.accepted.length ? ` (auch akzeptiert: ${task.accepted.join(', ')})` : ''
      const exp = isNull ? 'Ø (keine Partikel)' : task.answer
      return grade(task, ok ? 1 : 0, given, exp, ok ? `Richtig! ${task.explain}` : `Richtig ist „${exp}“${alt}. ${task.explain}`)
    }
    case 'conjugation': {
      const ok = matchesAny(given, [task.answer])
      return grade(task, ok ? 1 : 0, given, task.answer, ok ? 'Richtig!' : `Richtig ist „${task.answer}“. ${task.explain}`)
    }
    case 'negation': {
      const ok = matchesAny(given, [task.answer, ...task.accepted])
      const alt = task.accepted.length ? ` (auch: ${task.accepted.join(', ')})` : ''
      return grade(task, ok ? 1 : 0, given, task.answer, ok ? 'Richtig!' : `Richtig ist „${task.answer}“${alt}.`)
    }
    case 'gap': {
      const ok = matchesAny(given, [task.answer, ...task.accepted])
      return grade(task, ok ? 1 : 0, given, task.answer, ok ? 'Richtig!' : `Richtig ist „${task.answer}“. ${task.de}`)
    }
    case 'pronunciation': {
      const ok = matchesAny(given, [task.answer])
      const rules = task.rules.length ? ` Regeln: ${task.rules.join(', ')}.` : ''
      return grade(task, ok ? 1 : 0, given, task.answer, ok ? `Richtig!${rules}` : `Richtig ist [${task.answer}].${rules}`)
    }
    case 'error':
      return gradeError(task, given)
    case 'translate': {
      if (!given) return grade(task, 0, given, task.sample, 'Keine Übersetzung abgegeben.')
      if (task.dir === 'de-ko' && matchesAny(given, [task.sample, ...task.alternatives])) {
        return grade(task, 2, given, task.sample, 'Richtig!')
      }
      return null
    }
    case 'free-ko':
      if (!given) return grade(task, 0, given, task.sample, 'Keine Antwort abgegeben.')
      return null
  }
}

function gradeError(task: ErrorTask, given: string): TaskGrade {
  const p = parseErrorAnswer(given)
  const idxOk = p.index === task.errorIndex
  const corrOk = !!p.text && matchesAny(p.text, [task.correction, task.corrected])
  const points = (idxOk ? 1 : 0) + (corrOk ? 1 : 0)
  const shown = p.index !== null ? `${task.tokens[p.index] ?? '?'} → ${p.text || '–'}` : p.text || ''
  const expected = `${task.tokens[task.errorIndex]} → ${task.correction}`
  const why = task.explanation.join(' ')
  return grade(task, points, shown, expected, points === 2 ? `Richtig! ${why}` : `Fehler war „${task.tokens[task.errorIndex]}“, korrekt: „${task.correction}“. ${why}`)
}

// ---------------------------------------------------------------- KI-Bewertung freier Antworten

export interface AiTaskGrade {
  id: string
  points: number
  feedback: string
  sample: string
}

export function buildGradePrompt(items: { task: ExamTask; given: string }[]): string {
  const lines = items.map(({ task, given }) => {
    const ans = given.trim() || '(leer)'
    if (task.kind === 'free-ko') return `${task.id} [Vorstellung, max. 2] Frage: "${task.q}" | Antwort: "${ans}"`
    if (task.kind === 'translate') {
      const dir = task.dir === 'ko-de' ? 'Koreanisch → Deutsch' : 'Deutsch → Koreanisch'
      return `${task.id} [Übersetzung ${dir}, max. 2] Vorlage: "${task.prompt}" | Musterlösung: "${task.sample}" | Antwort: "${ans}"`
    }
    return `${task.id} [?] ${ans}`
  })
  return [
    'Du bewertest freie Antworten einer Koreanisch-A1-Klausur einer deutschsprachigen lernenden Person.',
    '',
    'REGELN VORSTELLUNG (0–2 Punkte): Der Inhalt ist frei (jeder Name, jedes Land, jeder Beruf ist erlaubt).',
    '- 2: passt zur Frage, grammatisch korrekter A1-Satz (höflich -아요/-어요/-이에요/-예요 oder -습니다).',
    '- 1: verständlich und passend, aber kleiner Grammatik-/Partikel-/Schreibfehler (oder nur ein Wort).',
    '- 0: leer, unverständlich, falsche Sprache oder keine Antwort auf die Frage.',
    '',
    'REGELN ÜBERSETZUNG (0–2 Punkte):',
    '- 2: Bedeutung vollständig und richtig (Synonyme, Sie/du, harmlose Tippfehler sind ok; bei Deutsch→Koreanisch auch andere korrekte Varianten).',
    '- 1: Grundbedeutung getroffen, aber kleiner Fehler (Nuance fehlt, Wort ausgelassen, falsche Zeitform, kleiner Partikelfehler).',
    '- 0: leer oder inhaltlich falsch.',
    '',
    'Gib je Aufgabe "id", "points" (0, 1 oder 2), "feedback" (1 kurzer Satz auf Deutsch) und "sample" (Musterlösung) zurück.',
    '',
    ...lines,
    '',
    `Antworte ausschließlich mit JSON: {"items":[{"id":"t1","points":2,"feedback":"…","sample":"…"}]} mit genau ${items.length} Einträgen.`,
  ].join('\n')
}

export const GRADE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          points: { type: 'INTEGER' },
          feedback: { type: 'STRING' },
          sample: { type: 'STRING' },
        },
        required: ['id', 'points', 'feedback'],
      },
    },
  },
  required: ['items'],
}

/** Liest die KI-Bewertung; unbekannte IDs werden ignoriert, Punkte auf 0..max geklemmt */
export function parseAiGrades(data: unknown, maxById: Record<string, number>): Map<string, AiTaskGrade> {
  const out = new Map<string, AiTaskGrade>()
  const items = data && typeof data === 'object' ? (data as { items?: unknown }).items : undefined
  if (!Array.isArray(items)) return out
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue
    const o = raw as Record<string, unknown>
    const id = typeof o.id === 'string' ? o.id.trim() : ''
    if (!id || !(id in maxById) || out.has(id)) continue
    const n = Math.round(Number(o.points))
    if (!Number.isFinite(n)) continue
    out.set(id, {
      id,
      points: Math.max(0, Math.min(maxById[id], n)),
      feedback: typeof o.feedback === 'string' ? o.feedback.trim() : '',
      sample: typeof o.sample === 'string' ? o.sample.trim() : '',
    })
  }
  return out
}

// ---------------------------------------------------------------- Zusammenfassung

export function summarizeGrades(items: TaskGrade[], meta: { aiGraded?: boolean; aiError?: string } = {}): ExamGradeResult {
  const totalPoints = items.reduce((s, x) => s + (x.points ?? 0), 0)
  const maxPoints = items.reduce((s, x) => s + x.max, 0)
  const percent = maxPoints > 0 ? (totalPoints / maxPoints) * 100 : 0
  const pending = items.filter((x) => x.points === null).length
  const byTopic: TopicScore[] = EXAM_TOPICS.flatMap((topic) => {
    const own = items.filter((x) => x.topic === topic)
    return own.length
      ? [{ topic, points: own.reduce((s, x) => s + (x.points ?? 0), 0), max: own.reduce((s, x) => s + x.max, 0) }]
      : []
  })
  return {
    ...percentToNote(percent),
    items,
    totalPoints,
    maxPoints,
    percent,
    pending,
    complete: pending === 0,
    aiGraded: meta.aiGraded ?? false,
    ...(meta.aiError ? { aiError: meta.aiError } : {}),
    byTopic,
  }
}

/** Übernimmt Selbstbewertungen (0..max) für offene oder bereits selbstbewertete Aufgaben und berechnet Note neu */
export function applySelfGrades(result: ExamGradeResult, picks: Record<string, number>): ExamGradeResult {
  const items = result.items.map((it) => {
    if ((it.points !== null && it.method !== 'self') || !(it.taskId in picks)) return it
    const p = Math.max(0, Math.min(it.max, Math.round(picks[it.taskId])))
    return { ...it, points: p, method: 'self' as const, feedback: it.feedback || 'Selbstbewertet.' }
  })
  return summarizeGrades(items, { aiGraded: result.aiGraded, aiError: result.aiError })
}

export interface GradeExamOptions {
  router?: ExamAiRouter
  /** KI nicht verwenden (nur Selbstbewertung für freie Antworten) */
  offlineOnly?: boolean
}

/**
 * Gesamtauswertung: deterministisch, wo möglich; freie Antworten in EINEM KI-Aufruf.
 * Ohne KI bleiben diese Aufgaben „offen“ (points = null) bis zur Selbstbewertung.
 */
export async function gradeExam(paper: ExamPaper, answers: ExamAnswers, opts: GradeExamOptions = {}): Promise<ExamGradeResult> {
  const router = opts.router ?? aiRouter
  const items: TaskGrade[] = []
  const free: { task: ExamTask; given: string }[] = []
  for (const task of paper.tasks) {
    const det = gradeDeterministic(task, answers[task.id])
    if (det) items.push(det)
    else {
      free.push({ task, given: (answers[task.id] ?? '').trim() })
      items.push(grade(task, null, (answers[task.id] ?? '').trim(), task.kind === 'free-ko' || task.kind === 'translate' ? task.sample : '', 'Bitte selbst bewerten (Musterlösung vergleichen).', 'pending'))
    }
  }
  if (!free.length) return summarizeGrades(items)

  let aiError: string | undefined
  let aiGraded = false
  if (opts.offlineOnly) aiError = 'KI nicht genutzt – bitte selbst bewerten.'
  else if (!router.hasKey()) aiError = 'Kein Gemini-API-Key hinterlegt – bitte selbst bewerten.'
  else {
    try {
      const maxById = Object.fromEntries(free.map(({ task }) => [task.id, maxPointsOf(task)]))
      const r = await router.json<unknown>(EXAM_AI_PROFILE, [{ text: buildGradePrompt(free) }], GRADE_SCHEMA, {
        timeoutMs: 45_000,
        budgetMs: 75_000,
      })
      const parsed = parseAiGrades(r.data, maxById)
      if (!parsed.size) aiError = 'Die KI-Bewertung konnte nicht gelesen werden – bitte selbst bewerten.'
      for (let i = 0; i < items.length; i++) {
        const g = parsed.get(items[i].taskId)
        if (!g) continue
        const it = items[i]
        items[i] = {
          ...it,
          points: g.points,
          method: 'ai',
          expected: g.sample || it.expected,
          feedback: g.feedback || (g.points === it.max ? 'Richtig!' : ''),
        }
        aiGraded = true
      }
    } catch (e) {
      aiError = e instanceof Error && e.name !== 'AiUnavailableError' ? 'KI-Bewertung fehlgeschlagen – bitte selbst bewerten.' : 'KI nicht erreichbar – bitte selbst bewerten.'
    }
  }
  return summarizeGrades(items, { aiGraded, aiError })
}
