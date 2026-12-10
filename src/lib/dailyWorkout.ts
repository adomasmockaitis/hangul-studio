/**
 * Reine Logik für das Tages-Workout (10–15 Min.), Tages-Ring, Streak,
 * 7-Tage-Aktivität und häufigste Fehler auf der „Heute“-Ansicht.
 * Keine React-Abhängigkeit.
 */
import { CURRICULUM_MODULES } from '../data/curriculumModules'
import { SCENARIOS } from '../data/scenarios'
import { ALL_STORIES } from '../data/stories'
import {
  CONJUGATION_LABELS,
  type Activity,
  type ConjugationKey,
  type CurriculumState,
  type Folder,
  type HangulProgress,
  type SpeakingState,
  type StoryProgress,
  type WordItem,
} from '../types'
import { weakConjKeys, type ConjLogEntry } from './conjWeak'
import { getModuleStatus, getNextRecommendedModule } from './curriculum'
import type { ReviewLogEntry } from './fsrs'
import { dateKey, quizBreakdown } from './srs'
import { buildVocabSession } from './vocab/session'

/** Maximale Anzahl fälliger FSRS-Vokabeln im Tages-Workout (SPEC 6.2). */
export const DAILY_VOCAB_LIMIT = 12

/** Zielwert (geprüfte Karten/Aktivitäten pro Tag) für einen vollen Tages-Ring. */
export const DAILY_RING_TARGET = 15

const WEEKDAYS_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] as const

export type WorkoutStepKind = 'vocab' | 'grammar' | 'impulse'

export interface WorkoutStep {
  id: string
  kind: WorkoutStepKind
  title: string
  subtitle: string
  estimatedMin: number
  route: string
  meta?: string
}

export interface DailyWorkoutInput {
  words: WordItem[]
  folders: Folder[]
  conjLog: ConjLogEntry[]
  curriculum: CurriculumState
  hangul: HangulProgress
  stories: StoryProgress
  speaking: SpeakingState
  now?: number
}

export interface DailyWorkoutPlan {
  steps: WorkoutStep[]
  totalEstimatedMin: number
  dueVocabCount: number
  weakConjCount: number
}

export interface DailyRingProgress {
  todayCount: number
  target: number
  /** Fortschritt 0..1 */
  ratio: number
  /** Fortschritt 0..100 */
  percent: number
  completed: boolean
}

export interface StreakInfo {
  days: number
  doneToday: boolean
}

export interface WeeklyActivityBar {
  dateKey: string
  weekdayShort: string
  count: number
  isToday: boolean
}

export interface MistakeItem {
  id: string
  source: 'vocab' | 'conj'
  label: string
  detail: string
  wrongCount: number
  route: string
}

/** Berechnet den Tages-Ring-Fortschritt aus `activity`. */
export function computeDailyRing(
  activity: Activity,
  target = DAILY_RING_TARGET,
  now = new Date(),
): DailyRingProgress {
  const safeTarget = Math.max(1, target)
  const todayCount = Math.max(0, activity[dateKey(now)] ?? 0)
  const ratio = Math.min(1, todayCount / safeTarget)
  return {
    todayCount,
    target: safeTarget,
    ratio,
    percent: Math.round(ratio * 100),
    completed: todayCount >= safeTarget,
  }
}

/**
 * Berechnet den aktuellen Tages-Streak aus `activity`.
 * Wenn heute noch keine Aktivität vorliegt, bleibt der bis gestern aufgebaute Streak bestehen.
 */
export function computeStreak(activity: Activity, now = new Date()): StreakInfo {
  const doneToday = (activity[dateKey(now)] ?? 0) > 0
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (!doneToday) cursor.setDate(cursor.getDate() - 1)

  let days = 0
  while ((activity[dateKey(cursor)] ?? 0) > 0) {
    days++
    cursor.setDate(cursor.getDate() - 1)
  }
  return { days, doneToday }
}

/** Erstellt die 7-Tage-Aktivitätsliste (ältester Tag zuerst, heute zuletzt). */
export function buildWeeklyActivity(activity: Activity, now = new Date()): WeeklyActivityBar[] {
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const bars: WeeklyActivityBar[] = []
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(todayMidnight)
    d.setDate(todayMidnight.getDate() - offset)
    const key = dateKey(d)
    bars.push({
      dateKey: key,
      weekdayShort: WEEKDAYS_DE[d.getDay()] ?? '',
      count: Math.max(0, activity[key] ?? 0),
      isToday: offset === 0,
    })
  }
  return bars
}

/**
 * Stellt das 10–15-Minuten-Tages-Workout aus 3 Schritten zusammen:
 * 1) Fällige FSRS-Vokabeln (max. 12)
 * 2) Schwächste Grammatik / Beugung (conjWeak & Modulstatus)
 * 3) Ein Kurz-Impuls (Hangul-Drill ODER nächste ungelesene Geschichte ODER Sprechen-Szenario)
 */
export function buildDailyWorkout(input: DailyWorkoutInput): DailyWorkoutPlan {
  const now = input.now ?? Date.now()

  // Schritt 1: Fällige FSRS-Vokabeln (max. DAILY_VOCAB_LIMIT)
  const vocabSession = buildVocabSession(input.words, input.folders, {
    mode: 'mixed',
    limit: DAILY_VOCAB_LIMIT,
    maxNew: 3,
    now,
  })
  const cappedPicks = Math.min(DAILY_VOCAB_LIMIT, vocabSession.picks.length)

  const vocabStep: WorkoutStep =
    input.words.length === 0
      ? {
          id: 'workout-vocab',
          kind: 'vocab',
          title: 'Starter-Paket hinzufügen',
          subtitle: 'Lege erste Vokabeln an, um dein FSRS-Training zu starten.',
          estimatedMin: 3,
          route: '/woerter',
          meta: '0 Wörter',
        }
      : cappedPicks > 0
        ? {
            id: 'workout-vocab',
            kind: 'vocab',
            title: 'Fällige Vokabeln',
            subtitle:
              vocabSession.dueCount > 0
                ? `${Math.min(DAILY_VOCAB_LIMIT, vocabSession.dueCount)} fällige Karten im aktiven Abruf üben`
                : `${cappedPicks} gelernte Wörter wiederholen`,
            estimatedMin: 5,
            route: '/lernen/frei/vokabeln',
            meta: `${cappedPicks} Karten`,
          }
        : vocabSession.newCount > 0
          ? {
              // Gesehen-Regel: nichts Gelerntes fällig → neue Wörter über „Neue Wörter lernen“ einführen
              id: 'workout-vocab',
              kind: 'vocab',
              title: 'Neue Wörter lernen',
              subtitle: `${Math.min(3, vocabSession.newCount)} neue Wörter in 3 Stufen kennenlernen`,
              estimatedMin: 5,
              route: '/lernen/frei/vokabeln',
              meta: `${vocabSession.newCount} noch nicht gelernt`,
            }
          : {
            id: 'workout-vocab',
            kind: 'vocab',
            title: 'Vokabel-Auffrischung',
            subtitle: 'Alle fälligen Wörter erledigt – kurze Extra-Runde möglich.',
            estimatedMin: 4,
            route: '/lernen/frei/vokabeln',
            meta: 'Alles aktuell',
          }

  // Schritt 2: Schwächste Grammatik / Beugung
  const weakConj = weakConjKeys(input.conjLog, input.words)
  const weakestGrammarMod = CURRICULUM_MODULES.find(
    (m) => m.linkedContent.contrastSets.length > 0 && getModuleStatus(input.curriculum, m.id) !== 'gold',
  )

  let grammarStep: WorkoutStep
  if (weakConj.size > 0) {
    grammarStep = {
      id: 'workout-grammar',
      kind: 'grammar',
      title: 'Beugung & Zeiten festigen',
      subtitle: `${weakConj.size} unsichere ${weakConj.size === 1 ? 'Beugungsform' : 'Beugungsformen'} gezielt trainieren`,
      estimatedMin: 4,
      route: '/lernen/frei/grammatik/set-F',
      meta: `${weakConj.size} unsicher`,
    }
  } else if (weakestGrammarMod) {
    const targetSet = weakestGrammarMod.linkedContent.contrastSets[0]!
    grammarStep = {
      id: 'workout-grammar',
      kind: 'grammar',
      title: `Kontrast-Grammatik · Set ${targetSet}`,
      subtitle: `Passend zu ${weakestGrammarMod.title}`,
      estimatedMin: 4,
      route: `/lernen/frei/grammatik/set-${targetSet}`,
      meta: `Set ${targetSet}`,
    }
  } else {
    grammarStep = {
      id: 'workout-grammar',
      kind: 'grammar',
      title: 'Kontrast-Grammatik · Set G',
      subtitle: 'Generalprobe: alle A1-Strukturen gemischt wiederholen',
      estimatedMin: 4,
      route: '/lernen/frei/grammatik/set-G',
      meta: 'Mix',
    }
  }

  // Schritt 3: Kurz-Impuls (Hangul ODER ungelesene Geschichte ODER Szenario)
  const m0Status = getModuleStatus(input.curriculum, 'm0')
  const masteredHangulCount = Object.values(input.hangul.items).filter((item) => item.level >= 2).length
  const recommendedMod = getNextRecommendedModule(input.curriculum)
  const targetStoryLevel = recommendedMod?.linkedContent.storyLevel ?? 1

  const unreadStories = ALL_STORIES.filter((s) => !(s.id in input.stories.completed))
  const nextStory =
    unreadStories.find((s) => s.level <= targetStoryLevel) ?? unreadStories[0] ?? null

  let impulseStep: WorkoutStep
  if (m0Status !== 'gold' && masteredHangulCount < 10) {
    impulseStep = {
      id: 'workout-impulse',
      kind: 'impulse',
      title: 'Hangul- & Aussprache-Drill',
      subtitle: 'Buchstaben, Silbenblöcke und Ausspracheregeln kurz auffrischen',
      estimatedMin: 4,
      route: '/lernen/frei/hangul',
      meta: 'Hangul',
    }
  } else if (nextStory) {
    impulseStep = {
      id: 'workout-impulse',
      kind: 'impulse',
      title: 'Kurz-Geschichte lesen',
      subtitle: `${nextStory.title.ko} · ${nextStory.title.de}`,
      estimatedMin: 4,
      route: `/geschichten/${nextStory.id}`,
      meta: `Stufe ${nextStory.level}`,
    }
  } else {
    const nextScenario =
      [...SCENARIOS].sort(
        (a, b) => (input.speaking.scenarios[a.id]?.count ?? 0) - (input.speaking.scenarios[b.id]?.count ?? 0),
      )[0] ?? SCENARIOS[0]
    impulseStep = {
      id: 'workout-impulse',
      kind: 'impulse',
      title: 'Sprechen-Impuls',
      subtitle: nextScenario ? `Szenario: ${nextScenario.title}` : 'Kurzes Gespräch im Sprechen-Studio',
      estimatedMin: 4,
      route: nextScenario ? `/sprechen/call/${nextScenario.id}` : '/sprechen',
      meta: 'Call',
    }
  }

  const steps = [vocabStep, grammarStep, impulseStep]
  const totalEstimatedMin = steps.reduce((sum, step) => sum + step.estimatedMin, 0)

  return {
    steps,
    totalEstimatedMin,
    dueVocabCount: vocabSession.dueCount,
    weakConjCount: weakConj.size,
  }
}

/**
 * Ermittelt die häufigsten Fehler aus Vokabel- (`reviewLog`) und Beugungs-Protokoll (`conjLog`).
 */
export function computeTopMistakes(
  words: WordItem[],
  reviewLog: ReviewLogEntry[],
  conjLog: ConjLogEntry[],
  limit = 5,
): MistakeItem[] {
  const byId = new Map(words.map((w) => [w.id, w]))
  const items: MistakeItem[] = []

  // Vokabel-Fehler aus reviewLog
  for (const stat of quizBreakdown(reviewLog, words)) {
    if (stat.wrong <= 0) continue
    items.push({
      id: `vocab:${stat.word.id}`,
      source: 'vocab',
      label: stat.word.korean,
      detail: stat.word.german,
      wrongCount: stat.wrong,
      route: '/lernen/frei/vokabeln',
    })
  }

  // Beugungs-Fehler aus conjLog
  const conjCounts = new Map<string, { word: WordItem; form: ConjugationKey; wrong: number }>()
  for (const entry of conjLog) {
    if (entry.ok) continue
    const word = byId.get(entry.w)
    if (!word) continue
    const key = `${entry.w}|${entry.f}`
    const prev = conjCounts.get(key)
    if (prev) prev.wrong++
    else conjCounts.set(key, { word, form: entry.f, wrong: 1 })
  }

  for (const [key, entry] of conjCounts) {
    items.push({
      id: `conj:${key}`,
      source: 'conj',
      label: entry.word.korean,
      detail: `Beugung · ${CONJUGATION_LABELS[entry.form].label}`,
      wrongCount: entry.wrong,
      route: '/lernen/frei/grammatik/set-F',
    })
  }

  return items
    .sort((a, b) => b.wrongCount - a.wrongCount || a.label.localeCompare(b.label))
    .slice(0, Math.max(0, limit))
}
