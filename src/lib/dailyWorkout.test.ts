import { describe, expect, it } from 'vitest'
import { ALL_STORIES } from '../data/stories'
import type {
  Activity,
  CurriculumState,
  HangulProgress,
  SpeakingState,
  StoryProgress,
  WordItem,
} from '../types'
import { advanceModuleStatus } from './curriculum'
import {
  buildDailyWorkout,
  buildWeeklyActivity,
  computeDailyRing,
  computeStreak,
  computeTopMistakes,
  DAILY_RING_TARGET,
  DAILY_VOCAB_LIMIT,
} from './dailyWorkout'
import type { ConjLogEntry } from './conjWeak'
import type { ReviewLogEntry } from './fsrs'

const makeWord = (id: string, korean: string, german: string, dueOffsetMs?: number): WordItem => {
  const now = 1_700_000_000_000
  return {
    id,
    korean,
    german,
    wordType: 'verb',
    tags: [],
    createdAt: now - 10_000,
    stats: { correctCount: 0, wrongCount: 0, lastReviewed: null, streak: 0, easeFactor: 2.5 },
    ...(dueOffsetMs !== undefined
      ? {
          srs: {
            deko: {
              due: now + dueOffsetMs,
              stability: 3,
              difficulty: 5,
              scheduled_days: 3,
              learning_steps: 0,
              reps: 2,
              lapses: 0,
              state: 2,
              last: now - 86_400_000,
            },
          },
        }
      : {}),
  }
}

const emptyCurriculum = (): CurriculumState => ({ modules: {}, bosses: {} })
const emptyHangul = (): HangulProgress => ({ items: {} })
const emptyStories = (): StoryProgress => ({ completed: {}, aiStories: [], deletedAiStories: {}, unlocked: {} })
const emptySpeaking = (): SpeakingState => ({ scenarios: {}, pronunciation: {} })

describe('dailyWorkout: Tages-Ring, Streak & 7-Tage-Aktivität', () => {
  it('berechnet Tages-Ring-Fortschritt korrekt und kappt bei 100 %', () => {
    const now = new Date(2026, 11, 4, 10, 0, 0) // 2026-12-04
    const activity: Activity = { '2026-12-04': 9 }
    const ring = computeDailyRing(activity, DAILY_RING_TARGET, now)
    expect(ring.todayCount).toBe(9)
    expect(ring.target).toBe(DAILY_RING_TARGET)
    expect(ring.percent).toBe(60)
    expect(ring.completed).toBe(false)

    const full = computeDailyRing({ '2026-12-04': 25 }, DAILY_RING_TARGET, now)
    expect(full.ratio).toBe(1)
    expect(full.percent).toBe(100)
    expect(full.completed).toBe(true)
  })

  it('berechnet den Streak mit und ohne heutige Aktivität', () => {
    const now = new Date(2026, 11, 4, 10, 0, 0) // 2026-12-04
    const activeToday: Activity = {
      '2026-12-04': 5,
      '2026-12-03': 8,
      '2026-12-02': 3,
      '2026-11-30': 10, // Lücke am 01.12.
    }
    expect(computeStreak(activeToday, now)).toEqual({ days: 3, doneToday: true })

    // Heute noch nichts gemacht, aber gestern und vorgestern aktiv
    const activeUntilYesterday: Activity = {
      '2026-12-03': 8,
      '2026-12-02': 3,
    }
    expect(computeStreak(activeUntilYesterday, now)).toEqual({ days: 2, doneToday: false })

    // Gar keine Aktivität
    expect(computeStreak({}, now)).toEqual({ days: 0, doneToday: false })
  })

  it('erzeugt genau 7 Balken bis einschließlich heute', () => {
    const now = new Date(2026, 11, 4, 10, 0, 0) // Freitag 2026-12-04
    const bars = buildWeeklyActivity({ '2026-12-04': 12, '2026-12-01': 4 }, now)
    expect(bars).toHaveLength(7)
    expect(bars[0]?.dateKey).toBe('2026-11-28')
    expect(bars[0]?.isToday).toBe(false)
    expect(bars[6]?.dateKey).toBe('2026-12-04')
    expect(bars[6]?.isToday).toBe(true)
    expect(bars[6]?.count).toBe(12)
    expect(bars[6]?.weekdayShort).toBe('Fr')
  })
})

describe('dailyWorkout: Tages-Workout-Zusammenstellung (10–15 Min.)', () => {
  it('begrenzt fällige Vokabeln auf max. 12, priorisiert schwache Beugung und wählt Hangul-Impuls bei neuem Modul 0', () => {
    const now = 1_700_000_000_000
    const words = Array.from({ length: 18 }, (_, i) => makeWord(`w${i}`, `단어${i}`, `Wort ${i}`, -3_600_000))
    const conjLog: ConjLogEntry[] = [
      { w: 'w0', f: 'presentPolite', t: now - 1000, ok: false },
      { w: 'w1', f: 'pastPolite', t: now - 500, ok: false },
    ]

    const plan = buildDailyWorkout({
      words,
      folders: [],
      conjLog,
      curriculum: emptyCurriculum(),
      hangul: emptyHangul(),
      stories: emptyStories(),
      speaking: emptySpeaking(),
      now,
    })

    expect(plan.steps).toHaveLength(3)
    expect(plan.dueVocabCount).toBe(18)
    expect(plan.steps[0]?.route).toBe('/lernen/frei/vokabeln')
    expect(plan.steps[0]?.meta).toBe(`${DAILY_VOCAB_LIMIT} Karten`)
    expect(plan.steps[1]?.kind).toBe('grammar')
    expect(plan.steps[1]?.route).toBe('/lernen/frei/grammatik/set-F')
    expect(plan.weakConjCount).toBe(2)
    expect(plan.steps[2]?.kind).toBe('impulse')
    expect(plan.steps[2]?.route).toBe('/lernen/frei/hangul')
    expect(plan.totalEstimatedMin).toBeGreaterThanOrEqual(10)
    expect(plan.totalEstimatedMin).toBeLessThanOrEqual(15)
  })

  it('wählt als Kurz-Impuls die nächste ungelesene Geschichte, wenn Modul 0 Gold ist, und sonst ein Szenario', () => {
    const now = 1_700_000_000_000
    const words = [makeWord('w1', '먹다', 'essen', -1000)]
    const curr = advanceModuleStatus(emptyCurriculum(), 'm0', 'gold', now)

    const planWithStory = buildDailyWorkout({
      words,
      folders: [],
      conjLog: [],
      curriculum: curr,
      hangul: emptyHangul(),
      stories: emptyStories(),
      speaking: emptySpeaking(),
      now,
    })
    expect(planWithStory.steps[1]?.route).toBe('/lernen/frei/grammatik/set-A')
    expect(planWithStory.steps[2]?.route).toMatch(/^\/geschichten\//)

    // Alle Geschichten abgeschlossen -> Sprechen-Szenario als Impuls
    const allCompleted: StoryProgress = {
      completed: Object.fromEntries(ALL_STORIES.map((s) => [s.id, { at: now, quizScore: 3, quizTotal: 3 }])),
      aiStories: [],
      deletedAiStories: {},
      unlocked: {},
    }
    const planWithScenario = buildDailyWorkout({
      words,
      folders: [],
      conjLog: [],
      curriculum: curr,
      hangul: emptyHangul(),
      stories: allCompleted,
      speaking: emptySpeaking(),
      now,
    })
    expect(planWithScenario.steps[2]?.route).toMatch(/^\/sprechen\/call\//)
  })

  it('verweist bei leerem Wortschatz auf das Starter-Paket (/woerter)', () => {
    const plan = buildDailyWorkout({
      words: [],
      folders: [],
      conjLog: [],
      curriculum: emptyCurriculum(),
      hangul: emptyHangul(),
      stories: emptyStories(),
      speaking: emptySpeaking(),
    })
    expect(plan.steps[0]?.route).toBe('/woerter')
  })
})

describe('dailyWorkout: Häufigste Fehler', () => {
  it('fasst Vokabel- und Beugungsfehler sortiert nach Häufigkeit zusammen', () => {
    const words = [makeWord('w1', '먹다', 'essen'), makeWord('w2', '듣다', 'hören')]
    const reviewLog: ReviewLogEntry[] = [
      { w: 'w1', d: 'deko', t: 1, g: 1, r: 0.5 },
      { w: 'w1', d: 'deko', t: 2, g: 1, r: 0.5 },
      { w: 'w1', d: 'deko', t: 3, g: 3, r: 0.5 },
      { w: 'w2', d: 'kode', t: 4, g: 1, r: 0.5 },
    ]
    const conjLog: ConjLogEntry[] = [
      { w: 'w2', f: 'presentPolite', t: 10, ok: false },
      { w: 'w2', f: 'presentPolite', t: 11, ok: false },
      { w: 'w2', f: 'presentPolite', t: 12, ok: false },
      { w: 'w2', f: 'presentPolite', t: 13, ok: true },
    ]

    const mistakes = computeTopMistakes(words, reviewLog, conjLog, 5)
    expect(mistakes).toHaveLength(3)
    expect(mistakes[0]?.source).toBe('conj')
    expect(mistakes[0]?.label).toBe('듣다')
    expect(mistakes[0]?.wrongCount).toBe(3)
    expect(mistakes[1]?.source).toBe('vocab')
    expect(mistakes[1]?.label).toBe('먹다')
    expect(mistakes[1]?.wrongCount).toBe(2)
  })
})
