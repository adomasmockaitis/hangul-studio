import { seenOnly } from '../seen'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CURRICULUM_MODULES } from '../../data/curriculumModules'
import type { CurriculumState, Folder, StoryProgress } from '../../types'
import { getModuleStatus, getNextRecommendedModule } from '../curriculum'
import { activeOnly } from '../folders'
import { playSound } from '../sounds'
import {
  StoryGenerationError,
  generateAiStory,
  saveAiStoryToProgress,
  type GenerateStoryInput,
} from './aiGenerator'

/** Mindestanzahl aktiver Wörter für Stufe 2 oder 3. */
export const MIN_WORDS_FOR_HIGHER_LEVEL = 120

/**
 * Wählt die bekannten Wörter des Nutzers für eine Geschichte aus: aktive Ordner (pausierte inkl.
 * Unterordner fallen weg) und nur gesehene Wörter (Gesehen-Regel, lib/seen.ts). Es gibt keine
 * Mindestanzahl – bei wenigen Wörtern ergänzt die KI Grundwörter, unbekannte Wörter sind im Reader markiert.
 */
export function pickStoryVocabulary<T extends { folderId?: string } & Parameters<typeof seenOnly>[0][number]>(
  words: T[],
  folders: Folder[],
): T[] {
  return seenOnly(activeOnly(words, folders))
}

function parseModuleNumber(moduleRef: string | number | null | undefined): number | null {
  if (typeof moduleRef === 'number') {
    return Number.isFinite(moduleRef) && moduleRef >= 0 ? Math.floor(moduleRef) : null
  }
  if (typeof moduleRef === 'string') {
    const match = /^m(\d+)$/i.exec(moduleRef.trim())
    if (!match) return null
    return Number.parseInt(match[1], 10)
  }
  return null
}

/**
 * Ermittelt die höchste begonnene bzw. nächste freigeschaltete Modul-ID (z. B. 'm0'..'m9')
 * aus dem Kursfortschritt.
 */
export function resolveCurrentModuleId(curriculum: CurriculumState | null | undefined): string | null {
  if (!curriculum || CURRICULUM_MODULES.length === 0) return null

  let highestTouched = -1
  for (const mod of CURRICULUM_MODULES) {
    if (getModuleStatus(curriculum, mod.id) !== 'new') {
      highestTouched = Math.max(highestTouched, mod.number)
    }
  }

  const nextRecommended = getNextRecommendedModule(curriculum, CURRICULUM_MODULES)
  const resolvedNumber = Math.max(highestTouched, nextRecommended?.number ?? -1)
  if (resolvedNumber < 0) return null
  return `m${resolvedNumber}`
}

/**
 * Leitet die passende Geschichten-Stufe (1, 2 oder 3) aus Modulstand und aktiver Wortanzahl ab:
 * - Module bis m3 (oder unklar) → Stufe 1
 * - Module m4 bis m6 → Stufe 2
 * - Module ab m7 → Stufe 3
 * - Weniger als 120 aktive Wörter → maximal Stufe 1
 */
export function suggestStoryLevel(
  moduleRef: string | number | null | undefined,
  activeWordCount: number,
): 1 | 2 | 3 {
  if (!Number.isFinite(activeWordCount) || activeWordCount < MIN_WORDS_FOR_HIGHER_LEVEL) {
    return 1
  }
  const modNum = parseModuleNumber(moduleRef)
  if (modNum === null || modNum <= 3) return 1
  if (modNum <= 6) return 2
  return 3
}

export type StoryGenerationPhase = 'idle' | 'generating' | 'repairing'

export interface StoryGenerationErrorState {
  message: string
  details?: string[]
}

export interface UseStoryGenerationOptions {
  updateStories: (fn: (prev: StoryProgress) => StoryProgress) => void
  onCreated: (storyId: string) => void
  onError?: (err: StoryGenerationErrorState) => void
}

/**
 * Gemeinsamer Ablauf für StoryHub und StoryGenerator:
 * Geschichte über `generateAiStory` erzeugen, per `saveAiStoryToProgress` speichern,
 * Abbruch per AbortController ermöglichen und danach in den Reader navigieren.
 */
export function useStoryGeneration({
  updateStories,
  onCreated,
  onError,
}: UseStoryGenerationOptions) {
  const [phase, setPhase] = useState<StoryGenerationPhase>('idle')
  const [error, setError] = useState<StoryGenerationErrorState | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const onCreatedRef = useRef(onCreated)
  onCreatedRef.current = onCreated
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [])

  const generate = useCallback(
    async (input: GenerateStoryInput): Promise<string | null> => {
      if (abortRef.current) return null
      setError(null)
      const ctrl = new AbortController()
      abortRef.current = ctrl

      try {
        const result = await generateAiStory(input, {
          signal: ctrl.signal,
          onPhase: (p) => setPhase(p),
        })

        updateStories((prev) => saveAiStoryToProgress(prev, result.story))
        playSound('complete')
        setPhase('idle')
        onCreatedRef.current(result.story.id)
        return result.story.id
      } catch (e) {
        if (ctrl.signal.aborted) {
          setPhase('idle')
          return null
        }
        playSound('error')
        setPhase('idle')
        const errState: StoryGenerationErrorState =
          e instanceof StoryGenerationError
            ? { message: e.message, details: e.details }
            : {
                message:
                  e instanceof Error && e.message
                    ? e.message
                    : 'Unbekannter Fehler bei der Generierung.',
              }
        setError(errState)
        onErrorRef.current?.(errState)
        return null
      } finally {
        if (abortRef.current === ctrl) {
          abortRef.current = null
        }
      }
    },
    [updateStories],
  )

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setPhase('idle')
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return {
    phase,
    busy: phase !== 'idle',
    error,
    clearError,
    generate,
    cancel,
  }
}
