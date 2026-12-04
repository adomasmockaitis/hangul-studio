/** Klausur-Profile (SPEC-v3 6.3): Zwischenklausur, Abschlussklausur, Custom. */
import type { ExamProfileId, ExamTopic } from './types'
import { EXAM_TOPICS } from './types'

export const CUSTOM_DURATIONS = [30, 60, 90] as const
export type CustomDuration = (typeof CUSTOM_DURATIONS)[number]

export interface ExamProfile {
  id: ExamProfileId
  label: string
  weeks: string
  description: string
  durationMin: number
  topics: ExamTopic[]
}

/** Aufgabenanzahl je Thema in der vollen 90-Minuten-Klausur */
export const FULL_COUNTS: Record<ExamTopic, number> = {
  intro: 3,
  copula: 4,
  particles: 20,
  translation: 6,
  conjugation: 8,
  negation: 4,
  comparison: 4,
  questionWords: 4,
  pronunciation: 5,
  errorSpotting: 4,
}

export const MIDTERM_TOPICS: ExamTopic[] = ['intro', 'copula', 'particles', 'translation']

export const FINAL_TOPICS: ExamTopic[] = [
  ...MIDTERM_TOPICS,
  'conjugation',
  'negation',
  'comparison',
  'questionWords',
  'pronunciation',
]

export const EXAM_PROFILES: Record<ExamProfileId, ExamProfile> = {
  midterm: {
    id: 'midterm',
    label: 'Zwischenklausur',
    weeks: 'Woche 1–7',
    description:
      'Vorstellung, 이에요/예요, 20 gemischte Partikel-Lückensätze (alle 17 Formen plus Ø) und Übersetzung KO→DE sowie DE→KO.',
    durationMin: 60,
    topics: MIDTERM_TOPICS,
  },
  final: {
    id: 'final',
    label: 'Abschlussklausur',
    weeks: 'Woche 1–14',
    description:
      'Alles aus Woche 1–7 plus Verbkonjugation (Präsens, Formell, Honorativ, Vergangenheit), Verneinung 안/못, Komparativ/Superlativ, Fragewörter und Ausspracheregeln.',
    durationMin: 90,
    topics: FINAL_TOPICS,
  },
  custom: {
    id: 'custom',
    label: 'Custom-Klausur',
    weeks: 'Eigene Auswahl',
    description: 'Wähle Themen und Zeitlimit (30, 60 oder 90 Minuten) selbst.',
    durationMin: 60,
    topics: [],
  },
}

export interface ExamConfig {
  profile: ExamProfileId
  title: string
  topics: ExamTopic[]
  durationMin: number
  counts: Partial<Record<ExamTopic, number>>
}

export interface ExamConfigOptions {
  topics?: ExamTopic[]
  durationMin?: number
}

/** Aufgabenanzahl für eine Custom-Klausur: proportional zur Dauer (90 Min. = volle Anzahl), mind. 2 je Thema */
export function customCounts(topics: ExamTopic[], durationMin: number): Partial<Record<ExamTopic, number>> {
  const factor = durationMin / 90
  const out: Partial<Record<ExamTopic, number>> = {}
  for (const t of topics) {
    let n = Math.max(2, Math.round(FULL_COUNTS[t] * factor))
    if (t === 'translation' && n % 2 === 1) n += 1 // je Richtung gleich viele
    out[t] = n
  }
  return out
}

/** Wandelt Profil-Auswahl in eine konkrete Konfiguration (Themen, Dauer, Aufgabenanzahl) */
export function resolveExamConfig(profile: ExamProfileId, opts: ExamConfigOptions = {}): ExamConfig {
  const p = EXAM_PROFILES[profile]
  if (profile === 'custom') {
    const wanted = new Set(opts.topics ?? [])
    const topics = EXAM_TOPICS.filter((t) => wanted.has(t))
    const durationMin = (CUSTOM_DURATIONS as readonly number[]).includes(opts.durationMin ?? 0)
      ? (opts.durationMin as number)
      : p.durationMin
    return { profile, title: p.label, topics, durationMin, counts: customCounts(topics, durationMin) }
  }
  const counts: Partial<Record<ExamTopic, number>> = {}
  for (const t of p.topics) counts[t] = FULL_COUNTS[t]
  return { profile, title: `${p.label} (${p.weeks})`, topics: [...p.topics], durationMin: p.durationMin, counts }
}

/** Maximalpunkte pro Thema: Aufgabenanzahl × Punkte je Aufgabe (Übersetzung/Vorstellung/Fehlersuche = 2) */
export function pointsPerTask(topic: ExamTopic): number {
  return topic === 'intro' || topic === 'translation' || topic === 'errorSpotting' ? 2 : 1
}
