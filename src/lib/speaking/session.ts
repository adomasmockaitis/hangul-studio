/**
 * Szenario-Helfer für das Sprechen-Studio: Prompt-Aufbereitung, freie Szenarien, Untertitel-Tokens.
 * Der Basis-Systemprompt kommt unverändert aus src/data/scenarios.ts (buildLiveSystemPrompt) und
 * wird hier nur um aktive Vokabeln und das Tempo ergänzt.
 */
import { seenOnly } from '../seen'
import { SCENARIOS, buildCustomScenario, type PolitenessLevel, type Scenario } from '../../data/scenarios'
import type { Folder, WordItem } from '../../types'
import { activeOnly } from '../folders'
import { stamp } from '../clock'

export const ACTIVE_WORDS_PLACEHOLDER = '{{activeWords}}'
export const MAX_ACTIVE_WORDS = 60

export const SLOW_SUFFIX =
  'Tempo request: speak noticeably slower than a native speaker would, about half the normal speed, with a clear pause between words groups and after each sentence. Use only very common A1 words. Never use more than 1-2 short sentences.'

/** Ersetzt den Platzhalter {{activeWords}} im Szenario-Prompt. */
export function fillActiveWords(prompt: string, words: readonly string[]): string {
  const list = words
    .map((w) => w.trim())
    .filter(Boolean)
    .slice(0, MAX_ACTIVE_WORDS)
  return prompt.split(ACTIVE_WORDS_PLACEHOLDER).join(list.length ? list.join(', ') : 'none yet (use very common A1 words)')
}

/** Fertiger Systemprompt für einen Call. */
export function buildCallInstruction(scenario: Scenario, opts: { activeWords?: readonly string[]; slow?: boolean } = {}): string {
  const base = fillActiveWords(scenario.systemPrompt, opts.activeWords ?? [])
  return opts.slow ? `${base}\n${SLOW_SUFFIX}` : base
}

/** Nachricht, die das Modell das Gespräch eröffnen lässt (Szenario-Eröffnungssatz). */
export function openingInstruction(scenario: Scenario): string {
  return `The call has just started. Greet the learner now by saying, in your role, something like: "${scenario.openingLine.ko}". Then wait for the learner to answer.`
}

/**
 * Bis zu MAX_ACTIVE_WORDS koreanische Wörter aus den aktiv gelernten Ordnern („Aktiv lernen“ an;
 * pausierte Ordner inkl. Unterordner fallen weg), neueste zuerst, nur kurze Einträge, ohne Dubletten.
 */
export function pickActiveWords(words: readonly WordLike[], folders: readonly Folder[] = []): string[] {
  const seen = new Set<string>()
  return seenOnly(activeOnly([...words], [...folders]))
    .filter((w) => w.korean.trim() && w.korean.trim().length <= 8 && !/[A-Za-z]/.test(w.korean))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((w) => w.korean.trim())
    .filter((k) => !seen.has(k) && (seen.add(k), true))
    .slice(0, MAX_ACTIVE_WORDS)
}

type WordLike = { korean: string; createdAt: number; folderId?: string } & Parameters<typeof seenOnly>[0][number]

// ---------- freie Szenarien ----------

const CUSTOM_KEY = 'hangul-studio-v2:speaking-custom'
const customMemory = new Map<string, Scenario>()

function readStore(): Record<string, { description: string; politeness: PolitenessLevel }> {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(CUSTOM_KEY) : null
    return raw ? (JSON.parse(raw) as Record<string, { description: string; politeness: PolitenessLevel }>) : {}
  } catch {
    return {}
  }
}

/** Legt ein freies Szenario an und merkt es sich für die Dauer der Sitzung (die Route enthält nur die ID). */
export function createCustomScenario(description: string, politeness: PolitenessLevel): Scenario {
  const scenario = buildCustomScenario(description, politeness)
  customMemory.set(scenario.id, scenario)
  try {
    if (typeof sessionStorage !== 'undefined') {
      const store = readStore()
      store[scenario.id] = { description: scenario.title, politeness }
      sessionStorage.setItem(CUSTOM_KEY, JSON.stringify(store))
    }
  } catch {
    /* Speicher gesperrt – dann gilt nur der Arbeitsspeicher */
  }
  return scenario
}

/** Findet ein kuratiertes oder zuvor angelegtes freies Szenario. */
export function findScenario(id: string): Scenario | null {
  const curated = SCENARIOS.find((s) => s.id === id)
  if (curated) return curated
  const mem = customMemory.get(id)
  if (mem) return mem
  const saved = readStore()[id]
  if (saved) {
    const rebuilt = buildCustomScenario(saved.description, saved.politeness)
    customMemory.set(rebuilt.id, rebuilt)
    return rebuilt.id === id ? rebuilt : null
  }
  return null
}

// ---------- Untertitel ----------

export interface SubtitleToken {
  /** Anzeige (mit Satzzeichen) */
  text: string
  /** Wort ohne Satzzeichen für die Suche */
  word: string
}

/** Einfache Token-Zerlegung nach Leerzeichen; Satzzeichen bleiben sichtbar, werden aber nicht mitgesucht. */
export function tokenizeSubtitle(text: string): SubtitleToken[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => ({ text: t, word: t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') }))
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Erzeugt einen vollständigen WordItem-Eintrag für Wörter aus dem Sprechen-Studio. */
export function makeSpeakingWordItem(ko: string, de: string, tag = '#Sprechen'): WordItem {
  const now = stamp()
  const korean = ko.trim()
  const german = de.trim()
  return {
    id: crypto.randomUUID(),
    korean,
    german,
    wordType: korean.endsWith('다') ? 'verb' : 'noun',
    tags: [tag],
    createdAt: now,
    updatedAt: now,
    stats: {
      correctCount: 0,
      wrongCount: 0,
      lastReviewed: null,
      streak: 0,
      easeFactor: 2.5,
    },
  }
}
