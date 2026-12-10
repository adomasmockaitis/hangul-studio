import { describe, expect, it } from 'vitest'
import { emptyPayload, mergePayloads, type SyncPayload } from './merge'
import {
  isOnCooldown,
  mergeCurriculum,
  mergeHangul,
  mergeSentenceHistory,
  mergeSpeaking,
  mergeStories,
  sanitizeCurriculum,
  sanitizeHangul,
  sanitizeSentenceHistory,
  sanitizeSpeaking,
  sanitizeStories,
} from './mergeV3'
import { SENTENCE_COOLDOWN_MS, type CurriculumState, type HangulProgress, type SentenceHistory, type SpeakingState, type StoryProgress, type WordItem } from '../types'

const NOW = 1_700_000_000_000
const DAY = 86_400_000

const word = (korean: string, updatedAt: number, german = 'x'): WordItem => ({
  id: `id-${korean}-${updatedAt}`,
  korean,
  german,
  wordType: 'noun',
  tags: [],
  createdAt: 1_000,
  updatedAt,
  stats: { correctCount: 1, wrongCount: 0, lastReviewed: updatedAt, streak: 1, easeFactor: 2.5 },
})

describe('mergeV3', () => {
  it('ist für alle 5 v3-Blöcke kommutativ und idempotent', () => {
    const curA = sanitizeCurriculum({
      modules: {
        m0: { status: 'silver', updatedAt: 100, results: [{ at: 100, score: 4, total: 5, activeOutput: true, kind: 'checkpoint' }] },
        m1: { status: 'bronze', updatedAt: 150, results: [] },
      },
      bosses: { b1: { best: 8, total: 10, at: 100 } },
    })
    const curB = sanitizeCurriculum({
      modules: {
        m0: { status: 'gold', updatedAt: 200, results: [{ at: 200, score: 5, total: 5, activeOutput: true, kind: 'checkpoint' }] },
        m2: { status: 'in_progress', updatedAt: 250, results: [] },
      },
      bosses: { b1: { best: 9, total: 10, at: 200 }, b2: { best: 5, total: 10, at: 210 } },
    })
    expect(mergeCurriculum(curA, curB)).toEqual(mergeCurriculum(curB, curA))
    expect(mergeCurriculum(curA, curA)).toEqual(curA)

    const hanA = sanitizeHangul({
      items: {
        'jamo:ㄱ': { right: 5, wrong: 1, last: 100, level: 2, updatedAt: 100 },
        'jamo:ㄴ': { right: 2, wrong: 0, last: 80, level: 1, updatedAt: 80 },
      },
    })
    const hanB = sanitizeHangul({
      items: {
        'jamo:ㄱ': { right: 3, wrong: 2, last: 200, level: 3, updatedAt: 200 },
        'jamo:ㄷ': { right: 4, wrong: 0, last: 150, level: 2, updatedAt: 150 },
      },
    })
    expect(mergeHangul(hanA, hanB)).toEqual(mergeHangul(hanB, hanA))
    expect(mergeHangul(hanA, hanA)).toEqual(hanA)

    const stoA = sanitizeStories({
      completed: { s1: { at: 100, quizScore: 2, quizTotal: 3 }, s2: { at: 120, quizScore: 3, quizTotal: 3 } },
      aiStories: [{ id: 'a1', createdAt: 10, updatedAt: 100, title: 'A', level: 1, data: { x: 1 } }],
      deletedAiStories: { a2: NOW - 1000 },
      unlocked: { r1: 100, r2: 200 },
    })
    const stoB = sanitizeStories({
      completed: { s1: { at: 200, quizScore: 3, quizTotal: 3 }, s3: { at: 150, quizScore: 2, quizTotal: 3 } },
      aiStories: [
        { id: 'a1', createdAt: 10, updatedAt: 200, title: 'A2', level: 2, data: { x: 2 } },
        { id: 'a3', createdAt: 20, updatedAt: 150, title: 'C', level: 1, data: { x: 3 } },
      ],
      deletedAiStories: { a2: NOW - 500 },
      unlocked: { r1: 50, r3: 300 },
    })
    expect(mergeStories(stoA, stoB, NOW)).toEqual(mergeStories(stoB, stoA, NOW))
    expect(mergeStories(stoA, stoA, NOW)).toEqual(stoA)

    const spkA = sanitizeSpeaking({
      scenarios: { cafe: { count: 2, lastAt: 100 } },
      pronunciation: { p1: { attempts: 3, last: 'almost', lastAt: 100 } },
    })
    const spkB = sanitizeSpeaking({
      scenarios: { cafe: { count: 1, lastAt: 200 }, arzt: { count: 1, lastAt: 150 } },
      pronunciation: { p1: { attempts: 2, last: 'clear', lastAt: 200 }, p2: { attempts: 1, last: 'unclear', lastAt: 120 } },
    })
    expect(mergeSpeaking(spkA, spkB)).toEqual(mergeSpeaking(spkB, spkA))
    expect(mergeSpeaking(spkA, spkA)).toEqual(spkA)

    const senA = sanitizeSentenceHistory({ h1: { seen: 100, correct: 100 }, h2: { seen: 90 } })
    const senB = sanitizeSentenceHistory({ h1: { seen: 200, correct: 150 }, h3: { seen: 250, correct: 250 } })
    expect(mergeSentenceHistory(senA, senB)).toEqual(mergeSentenceHistory(senB, senA))
    expect(mergeSentenceHistory(senA, senA)).toEqual(senA)
  })

  it('verliert ein einmal erreichtes Gold-Abzeichen im Kurs-Pfad nie', () => {
    const goldOlder: CurriculumState = {
      modules: { m0: { status: 'gold', updatedAt: 100, results: [] } },
      bosses: {},
    }
    const bronzeNewer: CurriculumState = {
      modules: { m0: { status: 'bronze', updatedAt: 9_999, results: [] } },
      bosses: {},
    }
    expect(mergeCurriculum(goldOlder, bronzeNewer).modules.m0.status).toBe('gold')
    expect(mergeCurriculum(bronzeNewer, goldOlder).modules.m0.status).toBe('gold')
    expect(mergeCurriculum(goldOlder, bronzeNewer).modules.m0.updatedAt).toBe(9_999)
  })

  it('wendet Löschmarken für KI-Geschichten korrekt an und bereinigt alte Tombstones', () => {
    const withStory: StoryProgress = {
      completed: {},
      aiStories: [
        { id: 'del-me', createdAt: 10, updatedAt: NOW - 5_000, title: 'Alt', level: 1, data: {} },
        { id: 'revived', createdAt: 20, updatedAt: NOW - 1_000, title: 'Neu', level: 1, data: {} },
      ],
      deletedAiStories: {},
      unlocked: {},
    }
    const withTombstones: StoryProgress = {
      completed: {},
      aiStories: [],
      deletedAiStories: {
        'del-me': NOW - 2_000, // neuer als Story -> löschen
        revived: NOW - 3_000, // älter als Story -> Story überlebt, Tombstone verschwindet
        expired: NOW - 91 * DAY, // älter als 90 Tage -> bereinigt
      },
      unlocked: {},
    }

    const merged = mergeStories(withStory, withTombstones, NOW)
    expect(merged.aiStories.map((s) => s.id)).toEqual(['revived'])
    expect(merged.deletedAiStories).toEqual({ 'del-me': NOW - 2_000 })
  })

  it('begrenzt sentenceHistory deterministisch und prüft den 48h-Cooldown exakt', () => {
    const a: SentenceHistory = { s1: { seen: 100, correct: 100 }, s2: { seen: 300 } }
    const b: SentenceHistory = { s3: { seen: 400, correct: 400 }, s4: { seen: 200, correct: 200 } }
    const capped = mergeSentenceHistory(a, b, 3)
    expect(Object.keys(capped).sort()).toEqual(['s2', 's3', 's4'])

    const h: SentenceHistory = {
      fresh: { seen: NOW - 1_000, correct: NOW - 1_000 },
      edge: { seen: NOW - SENTENCE_COOLDOWN_MS, correct: NOW - SENTENCE_COOLDOWN_MS },
      seenOnly: { seen: NOW - 1_000 },
    }
    expect(isOnCooldown(h, 'fresh', NOW, SENTENCE_COOLDOWN_MS)).toBe(true)
    expect(isOnCooldown(h, 'edge', NOW, SENTENCE_COOLDOWN_MS)).toBe(false)
    expect(isOnCooldown(h, 'seenOnly', NOW, SENTENCE_COOLDOWN_MS)).toBe(false)
    expect(isOnCooldown(h, 'missing', NOW, SENTENCE_COOLDOWN_MS)).toBe(false)
  })

  it('behält bei mergePayloads zwischen v2-Konto (ohne v3-Blöcke) und lokalem v3-Stand alle v3-Blöcke und Wörter ohne Duplikate', () => {
    const v2Remote: SyncPayload = {
      app: 'hangul-studio',
      kind: 'sync',
      version: 2,
      updatedAt: NOW - 10_000,
      words: [word('학교', 1_000, 'Schule alt'), word('물', 2_000, 'Wasser')],
      deleted: {},
      activity: { '2026-12-01': 4 },
      settings: { theme: 'light' },
      settingsUpdatedAt: 1_000,
    }
    const v3Local: SyncPayload = {
      ...emptyPayload(),
      updatedAt: NOW,
      words: [word('학교', 5_000, 'Schule neu'), word('책', 3_000, 'Buch')],
      curriculum: { modules: { m0: { status: 'gold', updatedAt: 5_000, results: [] } }, bosses: {} },
      hangul: { items: { 'jamo:ㅏ': { right: 4, wrong: 0, last: 5_000, level: 2, updatedAt: 5_000 } } } satisfies HangulProgress,
      stories: { completed: { s1: { at: 5_000, quizScore: 3, quizTotal: 3 } }, aiStories: [], deletedAiStories: {}, unlocked: {} },
      speaking: { scenarios: { cafe: { count: 1, lastAt: 5_000 } }, pronunciation: {} } satisfies SpeakingState,
      sentenceHistory: { h1: { seen: 5_000, correct: 5_000 } },
    }

    const mergedAB = mergePayloads(v3Local, v2Remote, NOW)
    const mergedBA = mergePayloads(v2Remote, v3Local, NOW)

    for (const m of [mergedAB, mergedBA]) {
      expect(m.version).toBe(3)
      expect(m.words.map((w) => w.korean)).toEqual(['물', '책', '학교'])
      expect(m.words.find((w) => w.korean === '학교')?.german).toBe('Schule neu')
      expect(m.curriculum?.modules.m0.status).toBe('gold')
      expect(m.hangul?.items['jamo:ㅏ'].level).toBe(2)
      expect(m.stories?.completed.s1.quizScore).toBe(3)
      expect(m.speaking?.scenarios.cafe.count).toBe(1)
      expect(m.sentenceHistory?.h1.correct).toBe(5_000)
    }
  })
})

describe('mergeV3 – Gleichstände sind kommutativ', () => {
  it('Boss, Geschichten-Abschluss, Aussprache und KI-Geschichte bei gleichen Zeitstempeln', async () => {
    const m = await import('./mergeV3')
    const c1 = { modules: {}, bosses: { b: { best: 2, total: 4, at: 5 } } }
    const c2 = { modules: {}, bosses: { b: { best: 3, total: 6, at: 5 } } }
    expect(m.mergeCurriculum(c1, c2)).toEqual(m.mergeCurriculum(c2, c1))
    const s1 = { ...m.emptyStories(), completed: { s: { at: 1, quizScore: 1, quizTotal: 2 } }, aiStories: [{ id: 'x', createdAt: 1, updatedAt: 2, title: 'A', level: 1 as const, data: 1 }] }
    const s2 = { ...m.emptyStories(), completed: { s: { at: 1, quizScore: 2, quizTotal: 4 } }, aiStories: [{ id: 'x', createdAt: 1, updatedAt: 2, title: 'B', level: 1 as const, data: 2 }] }
    expect(m.mergeStories(s1, s2, 10)).toEqual(m.mergeStories(s2, s1, 10))
    const p1 = { scenarios: {}, pronunciation: { k: { attempts: 1, last: 'clear' as const, lastAt: 3 } } }
    const p2 = { scenarios: {}, pronunciation: { k: { attempts: 2, last: 'unclear' as const, lastAt: 3 } } }
    expect(m.mergeSpeaking(p1, p2)).toEqual(m.mergeSpeaking(p2, p1))
  })
})
