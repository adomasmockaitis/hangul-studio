/**
 * Deterministische Satz-Schablonen-Engine mit Nutzer-Lexikon-Bevorzugung
 * und hartem 48-h-Cooldown über `sentenceHistory`.
 */
import { isOnCooldown, mergeSentenceHistory } from '../mergeV3'
import { SENTENCE_COOLDOWN_MS, SENTENCE_HISTORY_MAX, type Folder, type SentenceHistory, type WordItem } from '../../types'
import {
  buildLexicon,
  isPlaceCompatibleWithActivity,
  PLACE_ACTIVITY_COMPAT,
  type LexEntry,
  type Lexicon,
  type SemanticCategory,
} from './lexicon'
import {
  TEMPLATES,
  type GrammarSetId,
  type GrammarTopicId,
  type SentenceTemplate,
  type SlotSpec,
  type TaskFormat,
  type TemplateBlank,
} from './templates'

export interface GeneratedSlotInfo {
  key: string
  ko: string
  categories: readonly SemanticCategory[]
  source: 'core' | 'user'
}

export interface GeneratedTask {
  /** Stabiler deterministischer Hash über Schablone, Satz und Lösung */
  id: string
  templateId: string
  ko: string
  koMasked: string
  de: string
  deHint?: string
  blanks: readonly TemplateBlank[]
  /** Hauptlösung (erste Lücke bzw. vollständige Übersetzung) */
  answer: string
  targetKey: string
  set: GrammarSetId
  topic: GrammarTopicId
  format: TaskFormat
  usesUserWord: boolean
  slots: readonly GeneratedSlotInfo[]
  verbs: readonly string[]
  explanation: string
}

export interface GenerateTasksOptions {
  set?: GrammarSetId
  topics?: readonly GrammarTopicId[]
  formats?: readonly TaskFormat[]
  excludeFormats?: readonly TaskFormat[]
  targetKeys?: readonly string[]
  count: number
  seed?: number
  words?: readonly WordItem[]
  folders?: readonly Folder[]
  lexicon?: Lexicon
  sentenceHistory?: SentenceHistory
  now?: number
  cooldownMs?: number
}

/** Deterministischer PRNG (Mulberry32) */
export function createRng(seed: number): () => number {
  let state = seed >>> 0
  if (state === 0) state = 0x6d2b79f5
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function fnv1a32(str: string, init = 0x811c9dc5): number {
  let h = init >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/** Stabiler 64-bit FNV-1a-Hash als kompakter Hex-Schlüssel für `sentenceHistory`. */
export function stableTaskId(templateId: string, ko: string, answers: readonly string[]): string {
  const payload = `${templateId}|${ko.normalize('NFC')}|${answers.join(',')}`
  const h1 = fnv1a32(payload, 0x811c9dc5).toString(16).padStart(8, '0')
  const h2 = fnv1a32(`${payload}#v2`, 0x811c9dc5 ^ 0x9e3779b9).toString(16).padStart(8, '0')
  return `g-${h1}${h2}`
}

function shuffleWith<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function candidatesForSlot(
  lexicon: Lexicon,
  spec: SlotSpec,
  chosen: Readonly<Record<string, LexEntry>>,
  tpl?: SentenceTemplate,
): LexEntry[] {
  const base = lexicon.byCategory[spec.category] ?? []
  const excluded = new Set<string>()
  if (spec.distinctFrom) {
    for (const k of spec.distinctFrom) {
      const prev = chosen[k]
      if (prev) excluded.add(prev.ko)
    }
  }
  const requiredActivities: string[] = []
  if (spec.activity) {
    requiredActivities.push(spec.activity)
  } else if (spec.category === 'place_action' && tpl) {
    for (const verb of tpl.verbs) {
      if (verb in PLACE_ACTIVITY_COMPAT) {
        requiredActivities.push(verb)
      }
    }
  }
  return base.filter((entry) => {
    if (excluded.has(entry.ko)) return false
    if (spec.trait && !entry.traits?.includes(spec.trait)) return false
    if (requiredActivities.length > 0) {
      for (const act of requiredActivities) {
        if (!isPlaceCompatibleWithActivity(entry.ko, act)) return false
      }
    }
    return true
  })
}

function pickWeightedEntry(cands: readonly LexEntry[], rng: () => number): LexEntry | null {
  if (!cands.length) return null
  // Nutzer-Wörter aus aktiven Ordnern deutlich bevorzugen (Gewicht 3 vs. 1)
  let total = 0
  for (const c of cands) total += c.source === 'user' ? 3 : 1
  let r = rng() * total
  for (const c of cands) {
    r -= c.source === 'user' ? 3 : 1
    if (r <= 0) return c
  }
  return cands[cands.length - 1]
}

function buildTaskFromSlots(tpl: SentenceTemplate, slotMap: Record<string, LexEntry>): GeneratedTask {
  const rendered = tpl.render({ slots: slotMap })
  const answers = rendered.blanks.map((b) => b.answer)
  const id = stableTaskId(tpl.id, rendered.ko, answers)
  const slotsInfo: GeneratedSlotInfo[] = tpl.slots.map((s) => {
    const entry = slotMap[s.key]
    return {
      key: s.key,
      ko: entry.ko,
      categories: entry.categories,
      source: entry.source,
    }
  })

  return {
    id,
    templateId: tpl.id,
    ko: rendered.ko,
    koMasked: rendered.koMasked,
    de: rendered.de,
    ...(rendered.deHint ? { deHint: rendered.deHint } : {}),
    blanks: rendered.blanks,
    answer: answers[0] ?? '',
    targetKey: tpl.targetKey,
    set: tpl.set,
    topic: tpl.topic,
    format: tpl.format,
    usesUserWord: slotsInfo.some((s) => s.source === 'user'),
    slots: slotsInfo,
    verbs: rendered.verbs,
    explanation: rendered.explanation,
  }
}

function sampleRandomTask(tpl: SentenceTemplate, lexicon: Lexicon, rng: () => number): GeneratedTask | null {
  const slotMap: Record<string, LexEntry> = {}
  for (const spec of tpl.slots) {
    const cands = candidatesForSlot(lexicon, spec, slotMap, tpl)
    const picked = pickWeightedEntry(cands, rng)
    if (!picked) return null
    slotMap[spec.key] = picked
  }
  return buildTaskFromSlots(tpl, slotMap)
}

function* enumerateTemplateTasks(
  tpl: SentenceTemplate,
  lexicon: Lexicon,
  rng: () => number,
  maxYield = 240,
): Generator<GeneratedTask> {
  const specs = tpl.slots
  if (!specs.length) {
    yield buildTaskFromSlots(tpl, {})
    return
  }

  let yielded = 0
  const slotMap: Record<string, LexEntry> = {}

  function* walk(idx: number): Generator<GeneratedTask> {
    if (yielded >= maxYield) return
    if (idx >= specs.length) {
      yielded++
      yield buildTaskFromSlots(tpl, { ...slotMap })
      return
    }
    const spec = specs[idx]
    const rawCands = candidatesForSlot(lexicon, spec, slotMap, tpl)
    // Nutzer-Wörter nach vorn sortieren, innerhalb der Gruppen deterministisch mischen
    const userCands = shuffleWith(rawCands.filter((c) => c.source === 'user'), rng)
    const coreCands = shuffleWith(rawCands.filter((c) => c.source === 'core'), rng)
    for (const entry of [...userCands, ...coreCands]) {
      if (yielded >= maxYield) return
      slotMap[spec.key] = entry
      yield* walk(idx + 1)
    }
    delete slotMap[spec.key]
  }

  yield* walk(0)
}

export function filterTemplates(options: {
  set?: GrammarSetId
  topics?: readonly GrammarTopicId[]
  formats?: readonly TaskFormat[]
  excludeFormats?: readonly TaskFormat[]
  targetKeys?: readonly string[]
}): SentenceTemplate[] {
  return TEMPLATES.filter((t) => {
    if (options.set && options.set !== 'G' && t.set !== options.set) return false
    if (options.topics?.length && !options.topics.includes(t.topic)) return false
    if (options.formats?.length && !options.formats.includes(t.format)) return false
    if (options.excludeFormats?.length && options.excludeFormats.includes(t.format)) return false
    if (options.targetKeys?.length && !options.targetKeys.includes(t.targetKey)) return false
    return true
  })
}

/**
 * Erzeugt eindeutige, grammatisch und semantisch gültige Aufgaben deterministisch
 * mit Seed und hartem 48-h-Cooldown.
 */
export function generateTasks(options: GenerateTasksOptions): GeneratedTask[] {
  const count = Math.max(0, options.count)
  if (count === 0) return []

  const seed = options.seed ?? 1337
  const rng = createRng(seed)
  const now = options.now ?? Date.now()
  const cooldownMs = options.cooldownMs ?? SENTENCE_COOLDOWN_MS
  const history = options.sentenceHistory ?? {}
  const lexicon = options.lexicon ?? buildLexicon(options.words ?? [], options.folders ?? [])

  const templates = shuffleWith(filterTemplates(options), rng)
  if (!templates.length) return []

  const selected: GeneratedTask[] = []
  const seenIds = new Set<string>()
  const seenKo = new Set<string>()
  const cooldownPool: GeneratedTask[] = []
  const cooldownSeenIds = new Set<string>()

  const acceptFresh = (task: GeneratedTask): boolean => {
    if (seenIds.has(task.id) || seenKo.has(task.ko)) return false
    if (isOnCooldown(history, task.id, now, cooldownMs)) {
      if (!cooldownSeenIds.has(task.id)) {
        cooldownSeenIds.add(task.id)
        cooldownPool.push(task)
      }
      return false
    }
    seenIds.add(task.id)
    seenKo.add(task.ko)
    selected.push(task)
    return true
  }

  // Phase A: gewichteter Round-Robin über alle Schablonen (bevorzugt Nutzer-Wörter)
  let staleRounds = 0
  let cursor = 0
  const maxStale = templates.length * 4

  while (selected.length < count && staleRounds < maxStale) {
    const tpl = templates[cursor % templates.length]
    cursor++
    let added = false
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = sampleRandomTask(tpl, lexicon, rng)
      if (!candidate) break
      if (acceptFresh(candidate)) {
        added = true
        break
      }
    }
    staleRounds = added ? 0 : staleRounds + 1
  }

  // Phase B: systematische Enumeration falls noch freie Nicht-Cooldown-Sätze fehlen
  if (selected.length < count) {
    const iterators = templates.map((t) => enumerateTemplateTasks(t, lexicon, rng, 260))
    let active = iterators.length
    while (selected.length < count && active > 0) {
      active = 0
      for (const it of iterators) {
        if (selected.length >= count) break
        let next = it.next()
        while (!next.done) {
          active++
          if (acceptFresh(next.value)) break
          next = it.next()
        }
      }
    }
  }

  // Phase C: Cooldown-Fallback, erst wenn alle freien Sätze aufgebraucht sind (älteste gelöste zuerst)
  if (selected.length < count && cooldownPool.length > 0) {
    const sorted = [...cooldownPool].sort(
      (a, b) => (history[a.id]?.correct ?? 0) - (history[b.id]?.correct ?? 0),
    )
    for (const task of sorted) {
      if (selected.length >= count) break
      if (seenIds.has(task.id) || seenKo.has(task.ko)) continue
      seenIds.add(task.id)
      seenKo.add(task.ko)
      selected.push(task)
    }
  }

  return selected
}

/**
 * Aktualisiert `sentenceHistory` nach einer Aufgabe (richtig gelöste Aufgaben erhalten
 * den 48-h-Cooldown über `correct`-Zeitstempel).
 */
export function recordSentenceOutcome(
  history: SentenceHistory,
  taskId: string,
  correct: boolean,
  now = Date.now(),
): SentenceHistory {
  const prev = history[taskId]
  const entry = correct
    ? { seen: Math.max(prev?.seen ?? 0, now), correct: Math.max(prev?.correct ?? 0, now) }
    : { seen: Math.max(prev?.seen ?? 0, now), ...(prev?.correct ? { correct: prev.correct } : {}) }
  return mergeSentenceHistory(history, { [taskId]: entry }, SENTENCE_HISTORY_MAX)
}
