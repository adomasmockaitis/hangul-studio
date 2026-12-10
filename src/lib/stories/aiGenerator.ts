import type { Story } from '../../data/stories/types'
import { validateStory } from '../../data/stories/validate'
import { MAX_AI_STORIES, type SavedAiStory, type StoryProgress, type WordItem } from '../../types'
import { AiAuthError, AiUnavailableError, aiRouter, stripJsonFence, type GenerateOptions, type GenerateResult, type GeminiPart } from '../aiRouter'
import type { AiProfile } from '../aiModels'
import { stamp } from '../clock'
import { normalizeKorean } from '../hangul'

export interface StoryAiClient {
  json<T>(
    profile: AiProfile,
    parts: GeminiPart[],
    schema: Record<string, unknown>,
    opts?: GenerateOptions & { system?: string },
  ): Promise<GenerateResult<T>>
}

export interface GenerateStoryInput {
  words: Pick<WordItem, 'korean' | 'german' | 'wordType'>[]
  level: 1 | 2 | 3
  topic?: string
}

export class StoryGenerationError extends Error {
  readonly details?: string[]
  constructor(message: string, details?: string[]) {
    super(message)
    this.name = 'StoryGenerationError'
    this.details = details
  }
}

/** Gemini JSON-Schema exakt passend zu `Story` in `src/data/stories/types.ts`. */
export const STORY_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  required: ['id', 'level', 'week', 'title', 'topic', 'sentences', 'vocab', 'grammar', 'quiz', 'translation'],
  properties: {
    id: { type: 'STRING' },
    level: { type: 'INTEGER' },
    week: { type: 'INTEGER' },
    title: {
      type: 'OBJECT',
      required: ['ko', 'de'],
      properties: {
        ko: { type: 'STRING' },
        de: { type: 'STRING' },
      },
    },
    topic: { type: 'STRING' },
    sentences: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['ko', 'de', 'tokens'],
        properties: {
          ko: { type: 'STRING' },
          de: { type: 'STRING' },
          tokens: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['surface', 'lemma', 'de', 'pos', 'parts'],
              properties: {
                surface: { type: 'STRING' },
                punct: { type: 'STRING' },
                lemma: { type: 'STRING' },
                de: { type: 'STRING' },
                pos: { type: 'STRING' },
                pronunciation: { type: 'STRING' },
                parts: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    required: ['text', 'gloss'],
                    properties: {
                      text: { type: 'STRING' },
                      gloss: { type: 'STRING' },
                    },
                  },
                },
                grammarIds: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
              },
            },
          },
        },
      },
    },
    vocab: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['ko', 'de', 'pos', 'lemma'],
        properties: {
          ko: { type: 'STRING' },
          de: { type: 'STRING' },
          pos: { type: 'STRING' },
          lemma: { type: 'STRING' },
        },
      },
    },
    grammar: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['id', 'title', 'formula', 'explanation', 'examples'],
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          formula: { type: 'STRING' },
          explanation: { type: 'STRING' },
          examples: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              required: ['ko', 'de'],
              properties: {
                ko: { type: 'STRING' },
                de: { type: 'STRING' },
              },
            },
          },
        },
      },
    },
    quiz: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['question', 'options', 'answerIndex', 'feedback'],
        properties: {
          question: { type: 'STRING' },
          options: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          answerIndex: { type: 'INTEGER' },
          feedback: { type: 'STRING' },
        },
      },
    },
    translation: { type: 'STRING' },
  },
}

const LEVEL_HINTS: Record<1 | 2 | 3, { range: string; defaultWeek: number; grammar: string }> = {
  1: {
    range: 'Stufe 1 (A1.1, Woche 1–5)',
    defaultWeek: 3,
    grammar: '이에요/예요, 은/는, 이/가, 을/를, 에, -아요/-어요/-해요, 있다/없다',
  },
  2: {
    range: 'Stufe 2 (A1.2, Woche 6–10)',
    defaultWeek: 8,
    grammar: '에서, -(으)세요, -습니다/-ㅂ니다, 안/못, -지 않다, 에게/한테, 도/만, ㅂ/ㄷ/ㅡ-Unregelmäßige',
  },
  3: {
    range: 'Stufe 3 (A1+, Woche 11–14)',
    defaultWeek: 12,
    grammar: 'Vergangenheit (-았어요/-었어요/-했어요), Komparativ (보다/더), Superlativ (제일/가장), Honorativ',
  },
}

/** Erstellt System- und Nutzer-Prompt für den KI-Geschichten-Generator (ca. 90 % bekannte Wörter + 3–5 neue). */
export function buildStoryPrompt(input: GenerateStoryInput): { system: string; user: string } {
  const hint = LEVEL_HINTS[input.level]
  const cleanWords = input.words
    .filter((w) => w.korean.trim() && w.german.trim())
    .slice(0, 60)
  const wordList = cleanWords.length
    ? cleanWords.map((w) => `${w.korean.trim()} (${w.german.trim()})`).join(', ')
    : '안녕하세요 (Hallo), 저 (ich), 집 (Haus), 학교 (Schule), 먹다 (essen), 마시다 (trinken), 커피 (Kaffee), 좋다 (gut sein)'

  const topicLine = input.topic?.trim()
    ? `Gewünschtes Thema: ${input.topic.trim()}.`
    : 'Thema: Alltagssituation passend zum Wortschatz (frei gewählt).'

  const system = [
    'Du bist ein präziser Koreanisch-Didaktiker (A1, Niveau Deutschsprachige).',
    'Du erzeugst ausschließlich valides JSON exakt nach dem geforderten Story-Schema.',
    'Alle Erklärungen, Bedeutungen, Glossen, Quizfragen, Feedback-Texte und Übersetzungen sind auf natürlichem Deutsch.',
    'Strenge Token-Regel: Für jeden Satz muss `tokens.map(t => t.surface + (t.punct ?? "")).join(" ")` zeichengenau gleich `sentence.ko` sein.',
    'Token-`surface` enthält NIEMALS Leerzeichen und NIEMALS abschließende Satzzeichen (.,!?…) – Satzzeichen stehen ausschließlich im optionalen Feld `punct`.',
    '`pronunciation` wird nur angegeben, wenn die echte Aussprache von der Schreibung abweicht, und steht immer in eckigen Klammern in Hangul, z. B. "[도서과네서]".',
  ].join(' ')

  const user = [
    `Erstelle eine kurze koreanische i+1-Lerngeschichte für ${hint.range}.`,
    topicLine,
    `Grammatik-Fokus passend zum Niveau: ${hint.grammar}.`,
    `Verwende fast ausschließlich die folgenden gelieferten Wörter des Nutzers (ca. 90 % bekannte Wörter) plus elementare Grundwörter (Partikeln, 이다, 있다/없다, 하다) und führe gezielt 3–5 neue Wörter ein:`,
    wordList,
    '',
    'Strukturvorgaben (zwingend einhalten):',
    `- "level": ${input.level}, "week": ganze Zahl 1..14 (Standard ${hint.defaultWeek})`,
    '- "sentences": 6 bis 8 natürliche koreanische Sätze mit deutscher Übersetzung ("de") und vollständiger Token-Liste ("tokens").',
    '- Jeder Token hat "surface", "lemma", "de", "pos" (z. B. Nomen, Verb, Adjektiv, Pronomen, Adverb, Konjunktion, Ausdruck) und mindestens ein Element in "parts" ({ "text": "...", "gloss": "..." }).',
    '- "grammar": 2 bis 3 relevante Grammatikregeln mit eindeutiger "id" (z. B. "g-1"), "title", "formula", "explanation" und GENAU 2 Beispielsätzen ("examples"). Verweise in Tokens ("grammarIds") nur auf IDs, die auch in "grammar" definiert sind.',
    '- "vocab": genau die 3–5 neu eingeführten Wörter aus der Geschichte (im Vokabel-Feld als neu markiert) mit "ko", "de", "pos", "lemma".',
    '- "quiz": GENAU 3 Verständnisfragen auf Deutsch mit je 3 Antwortoptionen ("options"), gültigem "answerIndex" (0..2) und kurzem erklärendem "feedback".',
    '- "translation": vollständige flüssige deutsche Übersetzung der gesamten Geschichte.',
  ].join('\n')

  return { system, user }
}

/** Mindestzahl neu eingeführter Wörter (nicht in der gelieferten, gelernten Wortliste) pro Geschichte. */
export const MIN_NEW_WORDS = 3

/** Zählt die Einträge in `vocab`, die NICHT in der Liste der gelernten Wörter stehen (i+1-Anteil). */
export function countNewVocab(story: Pick<Story, 'vocab'>, knownWords: readonly Pick<WordItem, 'korean'>[]): number {
  const known = new Set(knownWords.map((w) => normalizeKorean(w.korean)).filter(Boolean))
  const seen = new Set<string>()
  let n = 0
  for (const v of story.vocab) {
    const key = normalizeKorean(v.lemma || v.ko)
    if (!key || seen.has(key)) continue
    seen.add(key)
    if (!known.has(key)) n++
  }
  return n
}

function newWordsError(n: number): string {
  return `Die Geschichte führt nur ${n} neue Wörter ein. Führe 3–5 Wörter ein, die NICHT in der gelieferten Wortliste stehen, verwende sie im Text und nimm GENAU diese neuen Wörter in "vocab" auf (bekannte Wörter nicht in "vocab").`
}

/** Erstellt den genau einmaligen Reparatur-Prompt anhand konkreter Schema-/Validierungsfehler. */
export function buildRepairPrompt(rawJson: string, errors: string[]): string {
  const snippet = rawJson.length > 6000 ? `${rawJson.slice(0, 6000)}…` : rawJson
  return [
    'Das erzeugte Story-JSON enthält noch Validierungsfehler. Korrigiere ALLE aufgeführten Fehler und gib wieder das vollständige, gültige Story-JSON zurück.',
    '',
    'Fehlerliste:',
    ...errors.slice(0, 12).map((e) => `- ${e}`),
    '',
    'Bisheriges JSON:',
    snippet,
  ].join('\n')
}

function normalizeCandidate(raw: Record<string, unknown>, fallbackMeta: { id: string; level: 1 | 2 | 3; topic?: string }): Story {
  const copy = structuredClone(raw) as Record<string, unknown>
  copy.id = fallbackMeta.id
  copy.level = fallbackMeta.level

  const rawWeek = typeof copy.week === 'number' ? Math.round(copy.week) : LEVEL_HINTS[fallbackMeta.level].defaultWeek
  copy.week = rawWeek >= 1 && rawWeek <= 14 ? rawWeek : LEVEL_HINTS[fallbackMeta.level].defaultWeek

  if (typeof copy.topic !== 'string' || !copy.topic.trim()) {
    copy.topic = fallbackMeta.topic?.trim() || 'Alltag'
  }

  if (Array.isArray(copy.sentences)) {
    for (const s of copy.sentences) {
      if (!s || typeof s !== 'object') continue
      const sentence = s as Record<string, unknown>
      if (Array.isArray(sentence.tokens)) {
        for (const t of sentence.tokens) {
          if (!t || typeof t !== 'object') continue
          const tok = t as Record<string, unknown>

          if (typeof tok.surface === 'string') {
            const m = tok.surface.trim().match(/^(.*?)([.,!?…]+)$/)
            if (m && m[1]) {
              tok.surface = m[1]
              if (typeof tok.punct !== 'string' || !tok.punct.trim()) {
                tok.punct = m[2]
              }
            } else {
              tok.surface = tok.surface.trim()
            }
          }

          if (typeof tok.punct === 'string' && tok.punct.trim() === '') {
            delete tok.punct
          }
          if (typeof tok.pronunciation === 'string') {
            const p = tok.pronunciation.trim()
            if (!p) delete tok.pronunciation
            else tok.pronunciation = p.startsWith('[') && p.endsWith(']') ? p : `[${p.replace(/[[\]]/g, '')}]`
          }
          if (Array.isArray(tok.grammarIds) && tok.grammarIds.length === 0) {
            delete tok.grammarIds
          }
        }
        // Satz-Text konsistent lassen, falls nur Whitespace abwich
        if (typeof sentence.ko === 'string') {
          sentence.ko = sentence.ko.trim().replace(/\s+/g, ' ')
        }
      }
    }
  }

  return copy as unknown as Story
}

/** Parst (falls String) und validiert eine KI-Geschichte gegen `validateStory`. */
export function parseAndValidateStory(
  raw: unknown,
  fallbackMeta: { id: string; level: 1 | 2 | 3; topic?: string },
): { ok: true; story: Story } | { ok: false; errors: string[]; rawText: string } {
  let obj: unknown = raw
  let rawText = ''

  if (typeof raw === 'string') {
    rawText = raw
    try {
      obj = JSON.parse(stripJsonFence(raw))
    } catch (e) {
      return {
        ok: false,
        errors: [`Antwort ist kein gültiges JSON (${e instanceof Error ? e.message : 'Syntaxfehler'}).`],
        rawText,
      }
    }
  } else {
    try {
      rawText = JSON.stringify(raw)
    } catch {
      rawText = String(raw)
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, errors: ['Antwort ist kein JSON-Objekt.'], rawText }
  }

  const candidate = normalizeCandidate(obj as Record<string, unknown>, fallbackMeta)
  const errors = validateStory(candidate)
  if (errors.length === 0) {
    return { ok: true, story: candidate }
  }
  return { ok: false, errors, rawText }
}

/**
 * Generiert eine neue Geschichte über `aiRouter` (`heavyReasoning`, JSON-Schema)
 * mit genau einem automatischen Reparaturversuch bei Validierungs- oder JSON-Fehlern.
 */
export async function generateAiStory(
  input: GenerateStoryInput,
  opts: {
    router?: StoryAiClient
    signal?: AbortSignal
    onPhase?: (phase: 'generating' | 'repairing') => void
  } = {},
): Promise<{ story: Story; model: string; repaired: boolean }> {
  const router = opts.router ?? aiRouter
  const storyId = `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const fallbackMeta = { id: storyId, level: input.level, topic: input.topic }
  const { system, user } = buildStoryPrompt(input)

  opts.onPhase?.('generating')

  let firstRaw: unknown
  let firstModel = ''
  let firstErrors: string[] = []
  let firstRawText = ''
  // Strukturell gültige erste Fassung, falls nur neue Wörter fehlten (Rückfall, wenn die Nachbesserung scheitert)
  let firstStory: Story | null = null

  try {
    const res = await router.json<unknown>('heavyReasoning', [{ text: user }], STORY_RESPONSE_SCHEMA, {
      system,
      timeoutMs: 45_000,
      budgetMs: 90_000,
      signal: opts.signal,
    })
    firstRaw = res.data
    firstModel = res.model
    const parsed = parseAndValidateStory(firstRaw, fallbackMeta)
    if (parsed.ok) {
      // i+1 erzwingen: zu wenige neue Wörter → einmal nachbessern lassen
      const newCount = countNewVocab(parsed.story, input.words)
      if (newCount >= MIN_NEW_WORDS) return { story: parsed.story, model: res.model, repaired: false }
      firstErrors = [newWordsError(newCount)]
      firstRawText = JSON.stringify(parsed.story)
      firstStory = parsed.story
    } else {
      firstErrors = parsed.errors
      firstRawText = parsed.rawText
    }
  } catch (e) {
    if (opts.signal?.aborted) throw e
    if (e instanceof AiAuthError) {
      throw new StoryGenerationError('Kein gültiger Gemini-API-Key hinterlegt. Bitte prüfe deinen Key unter Einstellungen → KI & Modelle.')
    }
    if (e instanceof AiUnavailableError) {
      throw new StoryGenerationError('Der KI-Dienst ist gerade nicht erreichbar oder überlastet. Bitte versuche es gleich noch einmal.')
    }
    if (e instanceof SyntaxError) {
      firstErrors = [`Die KI-Antwort war kein gültiges JSON (${e.message}).`]
      firstRawText = '{}'
    } else {
      throw new StoryGenerationError(
        e instanceof Error && e.message
          ? `Die Geschichte konnte nicht erzeugt werden: ${e.message}`
          : 'Unbekannter Fehler bei der KI-Generierung.',
      )
    }
  }

  // Genau 1 Reparaturversuch
  opts.onPhase?.('repairing')
  const repairUser = buildRepairPrompt(firstRawText || JSON.stringify(firstRaw ?? {}), firstErrors)

  try {
    const repairedRes = await router.json<unknown>('heavyReasoning', [{ text: repairUser }], STORY_RESPONSE_SCHEMA, {
      system,
      timeoutMs: 45_000,
      budgetMs: 90_000,
      signal: opts.signal,
    })
    const reparsed = parseAndValidateStory(repairedRes.data, fallbackMeta)
    if (reparsed.ok) {
      // Auch wenn die Nachbesserung wieder zu wenige neue Wörter bringt: lieber lesen als scheitern
      return { story: reparsed.story, model: repairedRes.model || firstModel, repaired: true }
    }
    if (firstStory) return { story: firstStory, model: firstModel, repaired: false }
    throw new StoryGenerationError(
      'Die KI-Antwort entsprach auch nach einem Korrekturversuch nicht dem Geschichten-Format. Bitte versuche es erneut.',
      reparsed.errors,
    )
  } catch (e) {
    if (opts.signal?.aborted) throw e
    if (firstStory) return { story: firstStory, model: firstModel, repaired: false }
    if (e instanceof StoryGenerationError) throw e
    if (e instanceof AiAuthError) {
      throw new StoryGenerationError('Kein gültiger Gemini-API-Key hinterlegt. Bitte prüfe deinen Key unter Einstellungen → KI & Modelle.')
    }
    if (e instanceof AiUnavailableError) {
      throw new StoryGenerationError('Der KI-Dienst ist beim Korrekturversuch nicht erreichbar gewesen. Bitte versuche es später erneut.')
    }
    throw new StoryGenerationError(
      'Die KI-Antwort konnte auch nach einem Korrekturversuch nicht gelesen werden. Bitte versuche es erneut.',
      firstErrors,
    )
  }
}

/** Speichert eine generierte Geschichte in `StoryProgress` (max. 50 KI-Geschichten). */
export function saveAiStoryToProgress(prev: StoryProgress, story: Story, now = stamp()): StoryProgress {
  const entry: SavedAiStory = {
    id: story.id,
    createdAt: now,
    updatedAt: now,
    title: story.title.de || story.title.ko,
    level: story.level,
    data: story,
  }
  const filtered = prev.aiStories.filter((s) => s.id !== story.id)
  const nextStories = [...filtered, entry].slice(-MAX_AI_STORIES)

  const nextDeleted = { ...prev.deletedAiStories }
  delete nextDeleted[story.id]

  return {
    ...prev,
    aiStories: nextStories,
    deletedAiStories: nextDeleted,
  }
}

/** Entfernt eine gespeicherte KI-Geschichte und setzt einen Sync-Tombstone. */
export function deleteAiStoryFromProgress(prev: StoryProgress, storyId: string, now = stamp()): StoryProgress {
  const nextCompleted = { ...prev.completed }
  delete nextCompleted[storyId]
  return {
    ...prev,
    completed: nextCompleted,
    aiStories: prev.aiStories.filter((s) => s.id !== storyId),
    deletedAiStories: { ...prev.deletedAiStories, [storyId]: now },
  }
}
