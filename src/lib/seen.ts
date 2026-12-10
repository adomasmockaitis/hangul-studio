/**
 * „Gesehen“-Regel (04.12./10.12.2026, mit dem Nutzer festgelegt):
 * Ein Wort gilt als gesehen, sobald es mindestens einmal beim Lernen, im Quiz oder in einer
 * Wiederholung beantwortet wurde (dann hat es eine Wiederholungskarte oder alte v1-Statistik)
 * oder von Hand als gesehen markiert wurde (`seenAt`). Lesen/Antippen in Geschichten zählt nicht.
 *
 * Abfragen (Quiz, Diktat, Wiederholung, Tages-Workout, Klausur, Beugung), KI-Geschichten und der
 * Szenario-Call nehmen nur gesehene Wörter. Einzige Ausnahme: „Neue Wörter lernen“.
 */
import { cardOf } from './fsrs'
import type { WordItem } from '../types'

export function isSeen(w: Pick<WordItem, 'seenAt' | 'srs' | 'stats'>): boolean {
  if (w.seenAt) return true
  const word = w as WordItem
  return !!(cardOf(word, 'deko') || cardOf(word, 'kode'))
}

export function seenOnly<T extends Pick<WordItem, 'seenAt' | 'srs' | 'stats'>>(words: readonly T[]): T[] {
  return words.filter(isSeen)
}
