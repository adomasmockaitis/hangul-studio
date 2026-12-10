import type { HangulItemProgress, HangulProgress } from '../../types'
import {
  ALL_JAMO,
  COMPOUND_BATCHIM,
  MINIMAL_PAIR_SETS,
  REAL_BATCHIM_SOUNDS,
  SYLLABLE_BLOCKS,
} from './curriculum'
import type { SoundChangeRule } from './soundChanges'

export type HangulKeyKind = 'jamo' | 'block' | 'batchim' | 'pair' | 'rule'

export const TRAINED_SOUND_CHANGE_RULES: readonly SoundChangeRule[] = [
  'liaison',
  'aspiration',
  'h_deletion',
  'palatalization',
  'tensification',
  'nasalization',
  'cluster_simplification',
  'final_neutralization',
]

const EMPTY_ITEM: HangulItemProgress = {
  right: 0,
  wrong: 0,
  last: 0,
  level: 0,
  updatedAt: 0,
}

/** Bildet einen eindeutigen Schlüssel für HangulProgress.items, z. B. 'jamo:ㄱ', 'block:KVK', 'batchim:ㄺ', 'rule:liaison'. */
export function hangulKey(kind: HangulKeyKind, id: string): string {
  return `${kind}:${id}`
}

/** Liefert den gespeicherten Stand eines Elements oder einen leeren Initialstand. */
export function getItemProgress(progress: HangulProgress, key: string): HangulItemProgress {
  return progress.items[key] ?? { ...EMPTY_ITEM }
}

/** Berechnet das Beherrschungslevel (0 = neu, 1 = gesehen, 2 = geübt, 3 = sicher). */
export function computeItemLevel(
  right: number,
  wrong: number,
  prevLevel: HangulItemProgress['level'] = 0,
  correct?: boolean,
): HangulItemProgress['level'] {
  const total = right + wrong
  if (total === 0) return prevLevel
  const accuracy = right / total
  if (correct === true) {
    if (right >= 3 && accuracy >= 0.75) return 3
    return Math.max(prevLevel, 2) as HangulItemProgress['level']
  }
  if (correct === false) {
    if (prevLevel === 3 && accuracy < 0.75) return 2
    return Math.max(prevLevel, 1) as HangulItemProgress['level']
  }
  if (right >= 3 && accuracy >= 0.75) return 3
  if (right >= 1) return Math.max(prevLevel, 2) as HangulItemProgress['level']
  return Math.max(prevLevel, 1) as HangulItemProgress['level']
}

/** Markiert ein Element als mindestens „gesehen“ (Level >= 1), ohne höhere Level abzuwerten. */
export function markHangulSeen(
  progress: HangulProgress,
  key: string,
  now = Date.now(),
): HangulProgress {
  const prev = getItemProgress(progress, key)
  const nextLevel = (prev.level >= 1 ? prev.level : 1) as HangulItemProgress['level']
  const nextItem: HangulItemProgress = {
    ...prev,
    last: Math.max(prev.last, now),
    level: nextLevel,
    updatedAt: Math.max(prev.updatedAt, now),
  }
  return {
    items: {
      ...progress.items,
      [key]: nextItem,
    },
  }
}

/** Verbucht einen Übungsversuch (richtig oder falsch) für genau einen Schlüssel. */
export function recordHangulAttempt(
  progress: HangulProgress,
  key: string,
  correct: boolean,
  now = Date.now(),
): HangulProgress {
  const prev = getItemProgress(progress, key)
  const right = prev.right + (correct ? 1 : 0)
  const wrong = prev.wrong + (correct ? 0 : 1)
  const level = computeItemLevel(right, wrong, prev.level, correct)
  const nextItem: HangulItemProgress = {
    right,
    wrong,
    last: Math.max(prev.last, now),
    level,
    updatedAt: Math.max(prev.updatedAt, now),
  }
  return {
    items: {
      ...progress.items,
      [key]: nextItem,
    },
  }
}

export interface HangulProgressUpdate {
  key: string
  correct?: boolean
  seenOnly?: boolean
}

/** Wendet mehrere Fortschritts-Updates in einem Schritt unveränderlich an. */
export function recordHangulBatch(
  progress: HangulProgress,
  updates: readonly HangulProgressUpdate[],
  now = Date.now(),
): HangulProgress {
  let next = progress
  for (const u of updates) {
    if (u.seenOnly || u.correct === undefined) {
      next = markHangulSeen(next, u.key, now)
    } else {
      next = recordHangulAttempt(next, u.key, u.correct, now)
    }
  }
  return next
}

export interface CategoryStats {
  total: number
  seen: number
  practiced: number
  mastered: number
  /** Gewichteter Fortschritt 0–100 (Level 0..3 pro Element). */
  percent: number
}

/** Fasst den Fortschritt für eine Liste von Schlüsseln zusammen. */
export function summarizeKeys(
  progress: HangulProgress,
  keys: readonly string[],
): CategoryStats {
  const total = keys.length
  if (total === 0) {
    return { total: 0, seen: 0, practiced: 0, mastered: 0, percent: 0 }
  }
  let seen = 0
  let practiced = 0
  let mastered = 0
  let points = 0
  for (const key of keys) {
    const level = progress.items[key]?.level ?? 0
    if (level >= 1) seen++
    if (level >= 2) practiced++
    if (level >= 3) mastered++
    points += level
  }
  return {
    total,
    seen,
    practiced,
    mastered,
    percent: Math.round((points / (total * 3)) * 100),
  }
}

export interface HangulOverviewStats {
  jamo: CategoryStats
  blocks: CategoryStats
  batchim: CategoryStats
  pairs: CategoryStats
  rules: CategoryStats
  overall: CategoryStats
}

export const ALL_JAMO_KEYS: readonly string[] = ALL_JAMO.map((j) => hangulKey('jamo', j.jamo))
export const ALL_BLOCK_KEYS: readonly string[] = SYLLABLE_BLOCKS.map((b) => hangulKey('block', b.kind))
export const ALL_BATCHIM_KEYS: readonly string[] = [
  ...REAL_BATCHIM_SOUNDS.map((r) => hangulKey('batchim', r.sound)),
  ...COMPOUND_BATCHIM.map((c) => hangulKey('batchim', c.jamo)),
]
export const ALL_PAIR_KEYS: readonly string[] = MINIMAL_PAIR_SETS.map((s) => hangulKey('pair', s.id))
export const ALL_RULE_KEYS: readonly string[] = TRAINED_SOUND_CHANGE_RULES.map((r) => hangulKey('rule', r))

/** Berechnet alle Übersichts-Kennzahlen für die Fortschrittsringe der Hangul-Werkstatt. */
export function getHangulOverviewStats(progress: HangulProgress): HangulOverviewStats {
  const jamo = summarizeKeys(progress, ALL_JAMO_KEYS)
  const blocks = summarizeKeys(progress, ALL_BLOCK_KEYS)
  const batchim = summarizeKeys(progress, ALL_BATCHIM_KEYS)
  const pairs = summarizeKeys(progress, ALL_PAIR_KEYS)
  const rules = summarizeKeys(progress, ALL_RULE_KEYS)
  const overall = summarizeKeys(progress, [
    ...ALL_JAMO_KEYS,
    ...ALL_BLOCK_KEYS,
    ...ALL_BATCHIM_KEYS,
    ...ALL_PAIR_KEYS,
    ...ALL_RULE_KEYS,
  ])
  return { jamo, blocks, batchim, pairs, rules, overall }
}

export const LEVEL_LABELS: Record<HangulItemProgress['level'], string> = {
  0: 'Neu',
  1: 'Gesehen',
  2: 'Geübt',
  3: 'Sicher',
}
