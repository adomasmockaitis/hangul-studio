import { normalizeKorean } from '../hangul'
import { MINIMAL_PAIR_SETS, type MinimalPairItem } from './curriculum'
import { pronounce, type SoundChangeRule } from './soundChanges'

export type MinimalPairFilter = 'all' | 'consonant' | 'vowel'

export interface MinimalPairDrill {
  id: string
  setId: string
  setTitle: string
  kind: 'consonant' | 'vowel'
  contrastNote: string
  target: MinimalPairItem
  options: readonly MinimalPairItem[]
}

export type SoundChangeFilter =
  | 'all'
  | 'liaison'
  | 'aspiration'
  | 'palatalization'
  | 'double_batchim'
  | 'nasal_tense'

export interface SoundChangeItem {
  word: string
  german: string
  category: Exclude<SoundChangeFilter, 'all'>
  primaryRule: SoundChangeRule
  hint?: string
}

export interface SoundChangeDrill extends SoundChangeItem {
  id: string
  expected: string
  rules: SoundChangeRule[]
}

/** Kuratierter A1-Übungspool für den Ausspracheregeln-Trainer (SPEC 1.4 + Erweiterungen). */
export const SOUND_CHANGE_ITEMS: readonly SoundChangeItem[] = [
  // Liaison (연음)
  { word: '한국어', german: 'Koreanisch', category: 'liaison', primaryRule: 'liaison' },
  { word: '독일', german: 'Deutschland', category: 'liaison', primaryRule: 'liaison' },
  { word: '음악', german: 'Musik', category: 'liaison', primaryRule: 'liaison' },
  { word: '일어나요', german: 'aufstehen', category: 'liaison', primaryRule: 'liaison' },
  { word: '먹어요', german: 'essen', category: 'liaison', primaryRule: 'liaison' },
  { word: '꽃이', german: 'Blume (Subjekt)', category: 'liaison', primaryRule: 'liaison' },
  { word: '이름이', german: 'Name (Subjekt)', category: 'liaison', primaryRule: 'liaison' },
  { word: '한국에', german: 'in / nach Korea', category: 'liaison', primaryRule: 'liaison' },

  // Aspiration (ㅎ-Verschmelzung)
  { word: '좋다', german: 'gut sein', category: 'aspiration', primaryRule: 'aspiration' },
  { word: '괜찮다', german: 'in Ordnung sein', category: 'aspiration', primaryRule: 'aspiration' },
  { word: '많다', german: 'viel sein', category: 'aspiration', primaryRule: 'aspiration' },
  { word: '잃다', german: 'verlieren', category: 'aspiration', primaryRule: 'aspiration' },
  { word: '행복하다', german: 'glücklich sein', category: 'aspiration', primaryRule: 'aspiration' },
  { word: '따뜻하다', german: 'warm sein', category: 'aspiration', primaryRule: 'aspiration' },

  // Palatalisierung (ㄷ/ㅌ + 이)
  { word: '같이', german: 'zusammen', category: 'palatalization', primaryRule: 'palatalization' },
  { word: '굳이', german: 'unbedingt', category: 'palatalization', primaryRule: 'palatalization' },

  // Doppel-받침 + Vokal vs. Konsonant
  { word: '읽어요', german: 'lesen (höflich)', category: 'double_batchim', primaryRule: 'liaison' },
  { word: '읽다', german: 'lesen', category: 'double_batchim', primaryRule: 'cluster_simplification' },
  { word: '싫어하다', german: 'nicht mögen', category: 'double_batchim', primaryRule: 'h_deletion' },
  { word: '없어요', german: 'nicht haben (höflich)', category: 'double_batchim', primaryRule: 'liaison' },
  { word: '없다', german: 'nicht haben', category: 'double_batchim', primaryRule: 'cluster_simplification' },
  { word: '앉아요', german: 'sitzen (höflich)', category: 'double_batchim', primaryRule: 'liaison' },
  { word: '앉다', german: 'sitzen', category: 'double_batchim', primaryRule: 'cluster_simplification' },

  // Nasalierung, Tensierung & Standard-Ausnahme
  { word: '합니다', german: 'machen (formell)', category: 'nasal_tense', primaryRule: 'nasalization' },
  { word: '국물', german: 'Brühe', category: 'nasal_tense', primaryRule: 'nasalization' },
  { word: '학교', german: 'Schule', category: 'nasal_tense', primaryRule: 'tensification' },
  { word: '맛없다', german: 'nicht schmecken', category: 'nasal_tense', primaryRule: 'final_neutralization', hint: 'Zusammengesetztes Wort: 맛 + 없다' },
]

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Wählt `count` Elemente gemischt aus dem Pool, ohne dass dasselbe Element direkt
 * hintereinander erscheint. Bevorzugt zudem wechselnde Gruppen (`groupOf`), sofern möglich.
 */
export function pickMixedWithoutRepeat<T>(
  pool: readonly T[],
  count: number,
  keyOf: (item: T) => string,
  groupOf: (item: T) => string,
  rng: () => number = Math.random,
): T[] {
  if (pool.length === 0 || count <= 0) return []
  const result: T[] = []
  let bag = shuffle(pool, rng)

  while (result.length < count) {
    if (bag.length === 0) {
      bag = shuffle(pool, rng)
    }
    const prev = result[result.length - 1]
    const prevKey = prev ? keyOf(prev) : null
    const prevGroup = prev ? groupOf(prev) : null

    // 1. Ideal: weder gleicher Schlüssel noch gleiche Gruppe
    let idx = bag.findIndex((it) => keyOf(it) !== prevKey && groupOf(it) !== prevGroup)
    // 2. Sonst zumindest kein direkt wiederholter Schlüssel
    if (idx === -1) {
      idx = bag.findIndex((it) => keyOf(it) !== prevKey)
    }
    // 3. Falls der gesamte Rest-Bag nur noch das vorherige Element enthält, neuen Bag ziehen
    if (idx === -1 && pool.some((it) => keyOf(it) !== prevKey)) {
      bag = shuffle(pool, rng)
      idx = bag.findIndex((it) => keyOf(it) !== prevKey && groupOf(it) !== prevGroup)
      if (idx === -1) idx = bag.findIndex((it) => keyOf(it) !== prevKey)
    }
    if (idx === -1) idx = 0

    const [picked] = bag.splice(idx, 1)
    result.push(picked)
  }

  return result
}

/** Erzeugt eine gemischte Runde Hör-Kontrast-Drills (Minimalpaare aus curriculum.ts) ohne direkte Wiederholung. */
export function createMinimalPairDrills(opts?: {
  filter?: MinimalPairFilter
  count?: number
  rng?: () => number
}): MinimalPairDrill[] {
  const filter = opts?.filter ?? 'all'
  const count = opts?.count ?? 10
  const rng = opts?.rng ?? Math.random

  const sets = MINIMAL_PAIR_SETS.filter((s) => filter === 'all' || s.kind === filter)
  const candidates = sets.flatMap((set) =>
    set.items.map((target) => ({
      set,
      target,
    })),
  )

  const picked = pickMixedWithoutRepeat(
    candidates,
    count,
    (c) => `${c.set.id}:${c.target.korean}`,
    (c) => c.set.id,
    rng,
  )

  return picked.map(({ set, target }, index) => ({
    id: `mp-${index}-${set.id}-${target.korean}`,
    setId: set.id,
    setTitle: set.title,
    kind: set.kind,
    contrastNote: set.contrastNote,
    target,
    options: shuffle(set.items, rng),
  }))
}

/** Erzeugt eine gemischte Runde Ausspracheregeln-Drills ohne direkte Wiederholung. */
export function createSoundChangeDrills(opts?: {
  filter?: SoundChangeFilter
  count?: number
  rng?: () => number
}): SoundChangeDrill[] {
  const filter = opts?.filter ?? 'all'
  const count = opts?.count ?? 10
  const rng = opts?.rng ?? Math.random

  const pool = SOUND_CHANGE_ITEMS.filter((item) => filter === 'all' || item.category === filter)
  const picked = pickMixedWithoutRepeat(
    pool,
    count,
    (item) => item.word,
    (item) => item.primaryRule,
    rng,
  )

  return picked.map((item, index) => {
    const res = pronounce(item.word)
    return {
      ...item,
      id: `sc-${index}-${item.word}`,
      expected: res.result,
      rules: res.rules,
    }
  })
}

export interface SoundChangeCheckResult {
  correct: boolean
  expected: string
  normalizedInput: string
  rules: SoundChangeRule[]
}

/** Prüft eine Nutzereingabe im Ausspracheregeln-Trainer gegen soundChanges.pronounce(). */
export function checkSoundChangeAnswer(word: string, userInput: string): SoundChangeCheckResult {
  const res = pronounce(word)
  const expectedNorm = normalizeKorean(res.result)
  const inputNorm = normalizeKorean(userInput)
  return {
    correct: Boolean(inputNorm) && inputNorm === expectedNorm,
    expected: res.result,
    normalizedInput: inputNorm,
    rules: res.rules,
  }
}
