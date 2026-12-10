import { ALL_STORIES } from '../../data/stories'
import type { Story } from '../../data/stories/types'
import { validateStory } from '../../data/stories/validate'
import type { SavedAiStory, StoryCompletion, StoryProgress, WordItem, WordType } from '../../types'
import { stamp } from '../clock'
import { normalizeKorean } from '../hangul'

/** Ab mindestens 2/3 richtiger Antworten gilt das Verständnisquiz als bestanden. */
export function isQuizPassed(completion: StoryCompletion | undefined): boolean {
  if (!completion || completion.quizTotal <= 0) return false
  return completion.quizScore >= Math.ceil((completion.quizTotal * 2) / 3)
}

/** Ordnet deutsche Wortarten aus Geschichten den Wörterbuch-Typen zu. */
export function mapPosToWordType(pos?: string): WordType {
  const p = (pos ?? '').trim().toLowerCase()
  if (p === 'verb' || p === 'hilfsverb' || p === 'kopula') return 'verb'
  if (p === 'adjektiv') return 'adjective'
  if (p === 'nomen' || p === 'eigenname' || p === 'pronomen') return 'noun'
  return 'other'
}

/** Erzeugt eine normalisierte Menge aller bekannten koreanischen Grundformen im Wörterbuch. */
export function buildKnownWordSet(words: Pick<WordItem, 'korean'>[]): Set<string> {
  const set = new Set<string>()
  for (const w of words) {
    const norm = normalizeKorean(w.korean)
    if (norm) set.add(norm)
  }
  return set
}

/** Prüft, ob eine Grundform bereits im Wörterbuch des Nutzers liegt. */
export function isKnownLemma(lemma: string, knownSet: Set<string>): boolean {
  const norm = normalizeKorean(lemma)
  return !!norm && knownSet.has(norm)
}

export interface CreateWordFromStoryInput {
  korean: string
  german: string
  pos?: string
  pronunciation?: string
  example?: { ko: string; de: string }
  tag?: string
}

/** Erstellt einen neuen WordItem-Eintrag, der über addWords direkt in FSRS startet. */
export function createWordItemFromStory(input: CreateWordFromStoryInput): WordItem {
  const now = stamp()
  const cleanPron = input.pronunciation?.replace(/[[\]]/g, '').trim()
  const tag = input.tag?.trim()
  const normalizedTag = tag ? (tag.startsWith('#') ? tag : `#${tag}`) : '#Geschichte'

  return {
    id: crypto.randomUUID(),
    korean: input.korean.trim(),
    german: input.german.trim(),
    ...(cleanPron ? { pronunciation: cleanPron } : {}),
    wordType: mapPosToWordType(input.pos),
    tags: [normalizedTag],
    createdAt: now,
    updatedAt: now,
    stats: {
      correctCount: 0,
      wrongCount: 0,
      lastReviewed: null,
      streak: 0,
      easeFactor: 2.5,
    },
    ...(input.example && input.example.ko.trim() && input.example.de.trim()
      ? { examples: [{ ko: input.example.ko.trim(), de: input.example.de.trim(), source: 'pool' as const }] }
      : {}),
  }
}

/** Liest eine gespeicherte KI-Geschichte sicher aus `SavedAiStory.data` aus. */
export function extractSavedAiStory(saved: SavedAiStory): Story | null {
  if (!saved || !saved.data || typeof saved.data !== 'object') return null
  const candidate = saved.data as Story
  if (validateStory(candidate).length === 0) return candidate
  // Fallback bei leicht gelockerten älteren Einträgen mit vollständigen Kernfeldern
  if (
    typeof candidate.id === 'string' &&
    candidate.title &&
    Array.isArray(candidate.sentences) &&
    candidate.sentences.length > 0 &&
    Array.isArray(candidate.vocab) &&
    Array.isArray(candidate.grammar) &&
    Array.isArray(candidate.quiz) &&
    typeof candidate.translation === 'string'
  ) {
    return candidate
  }
  return null
}

/** Liefert alle gültigen KI-Geschichten (neueste zuerst). */
export function getValidAiStories(progress: StoryProgress): Array<{ saved: SavedAiStory; story: Story }> {
  const items: Array<{ saved: SavedAiStory; story: Story }> = []
  for (const saved of progress.aiStories) {
    const story = extractSavedAiStory(saved)
    if (story) items.push({ saved, story })
  }
  return items.sort((a, b) => b.saved.createdAt - a.saved.createdAt)
}

/** Sucht eine Geschichte anhand ihrer ID (kuratiert oder KI-generiert). */
export function findStoryById(
  id: string,
  progress: StoryProgress,
): { story: Story; isAi: boolean; saved?: SavedAiStory } | null {
  const curated = ALL_STORIES.find((s) => s.id === id)
  if (curated) return { story: curated, isAi: false }

  for (const saved of progress.aiStories) {
    if (saved.id === id || (saved.data as { id?: string } | null)?.id === id) {
      const story = extractSavedAiStory(saved)
      if (story) return { story, isAi: true, saved }
    }
  }
  return null
}

/** Zählt eindeutige neue Vokabeln einer Geschichte, die noch nicht in `words` stehen. */
export function countUnknownVocab(story: Story, knownSet: Set<string>): number {
  const seen = new Set<string>()
  let count = 0
  for (const v of story.vocab) {
    const norm = normalizeKorean(v.lemma || v.ko)
    if (!norm || seen.has(norm)) continue
    seen.add(norm)
    if (!knownSet.has(norm)) count++
  }
  return count
}
