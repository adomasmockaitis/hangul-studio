import { describe, expect, it, vi } from 'vitest'
import { ALL_STORIES } from '../../data/stories'
import { AiAuthError, AiUnavailableError } from '../aiRouter'
import { emptyStories } from '../mergeV3'
import { MAX_AI_STORIES } from '../../types'
import {
  StoryGenerationError,
  buildStoryPrompt,
  deleteAiStoryFromProgress,
  generateAiStory,
  parseAndValidateStory,
  saveAiStoryToProgress,
  type StoryAiClient,
} from './aiGenerator'

const SAMPLE_STORY = ALL_STORIES[0]

describe('buildStoryPrompt', () => {
  it('baut Prompt mit 90-%-Vorgabe, 3–5 neuen Wörtern, Niveau und Thema (ohne API-Key)', () => {
    const { system, user } = buildStoryPrompt({
      words: [
        { korean: '커피', german: 'Kaffee', wordType: 'noun' },
        { korean: '마시다', german: 'trinken', wordType: 'verb' },
      ],
      level: 2,
      topic: 'Im Café in Seoul',
    })

    expect(system).toContain('JSON')
    expect(system).toContain('tokens.map')
    expect(user).toContain('90 %')
    expect(user).toContain('3–5 neue Wörter')
    expect(user).toContain('Stufe 2')
    expect(user).toContain('Im Café in Seoul')
    expect(user).toContain('커피 (Kaffee)')
    expect(user).toContain('마시다 (trinken)')
    expect(user).not.toContain('AIza')
  })

  it('nutzt Grundwörter als Fallback bei leerer Wortliste', () => {
    const { user } = buildStoryPrompt({ words: [], level: 1 })
    expect(user).toContain('Stufe 1')
    expect(user).toContain('안녕하세요')
  })
})

describe('parseAndValidateStory', () => {
  it('akzeptiert gültiges Beispiel-JSON als Objekt und als gefencedten JSON-String', () => {
    const resObj = parseAndValidateStory(SAMPLE_STORY, { id: 'ai-test-1', level: 1 })
    expect(resObj.ok).toBe(true)
    if (resObj.ok) {
      expect(resObj.story.id).toBe('ai-test-1')
      expect(resObj.story.sentences.length).toBeGreaterThanOrEqual(5)
    }

    const fenced = '```json\n' + JSON.stringify(SAMPLE_STORY) + '\n```'
    const resStr = parseAndValidateStory(fenced, { id: 'ai-test-2', level: 1 })
    expect(resStr.ok).toBe(true)
  })

  it('normalisiert leere punct-/pronunciation-Felder und trennt angehängte Satzzeichen', () => {
    const tweaked = structuredClone(SAMPLE_STORY)
    tweaked.sentences[0].tokens[0].surface = `${tweaked.sentences[0].tokens[0].surface}${tweaked.sentences[0].tokens[0].punct ?? ''}`
    tweaked.sentences[0].tokens[0].punct = ''
    tweaked.sentences[1].tokens[1].pronunciation = '이르믄'

    const res = parseAndValidateStory(tweaked, { id: 'ai-norm', level: 1 })
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.story.sentences[1].tokens[1].pronunciation).toBe('[이르믄]')
    }
  })

  it('lehnt ungültiges JSON und fehlerhafte Token-Rekonstruktion ab', () => {
    const badJson = parseAndValidateStory('{ kaputt', { id: 'ai-bad', level: 1 })
    expect(badJson.ok).toBe(false)

    const broken = structuredClone(SAMPLE_STORY)
    broken.sentences[0].ko = 'Völlig anderer Satz.'
    broken.quiz = broken.quiz.slice(0, 1)
    const badSchema = parseAndValidateStory(broken, { id: 'ai-bad2', level: 1 })
    expect(badSchema.ok).toBe(false)
    if (!badSchema.ok) {
      expect(badSchema.errors.length).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('generateAiStory (gemockter aiRouter)', () => {
  it('nutzt Profil heavyReasoning und liefert beim ersten gültigen JSON direkt zurück', async () => {
    const jsonMock = vi.fn().mockResolvedValue({
      model: 'gemini-3-flash-preview',
      ms: 320,
      data: SAMPLE_STORY,
    })
    const router: StoryAiClient = { json: jsonMock }

    const res = await generateAiStory(
      { words: [{ korean: '학교', german: 'Schule', wordType: 'noun' }], level: 1, topic: 'Uni' },
      { router },
    )

    expect(jsonMock).toHaveBeenCalledTimes(1)
    expect(jsonMock.mock.calls[0][0]).toBe('heavyReasoning')
    expect(res.repaired).toBe(false)
    expect(res.model).toBe('gemini-3-flash-preview')
    expect(res.story.id).toMatch(/^ai-/)
  })

  it('führt bei Validierungsfehlern genau 1 Reparaturversuch aus und übernimmt korrigiertes JSON', async () => {
    const broken = structuredClone(SAMPLE_STORY)
    broken.quiz = []

    const jsonMock = vi
      .fn()
      .mockResolvedValueOnce({ model: 'gemini-3-flash-preview', ms: 300, data: broken })
      .mockResolvedValueOnce({ model: 'gemini-3-flash-preview', ms: 280, data: SAMPLE_STORY })

    const phases: string[] = []
    const res = await generateAiStory(
      { words: [], level: 1 },
      { router: { json: jsonMock }, onPhase: (p) => phases.push(p) },
    )

    expect(jsonMock).toHaveBeenCalledTimes(2)
    expect(phases).toEqual(['generating', 'repairing'])
    expect(res.repaired).toBe(true)
    expect(res.story.quiz).toHaveLength(3)
  })

  it('bricht nach dem ersten fehlgeschlagenen Reparaturversuch mit deutscher Fehlermeldung ab', async () => {
    const broken = structuredClone(SAMPLE_STORY)
    broken.sentences = []

    const jsonMock = vi.fn().mockResolvedValue({
      model: 'gemini-3-flash-preview',
      ms: 250,
      data: broken,
    })

    await expect(
      generateAiStory({ words: [], level: 2 }, { router: { json: jsonMock } }),
    ).rejects.toThrow(StoryGenerationError)
    expect(jsonMock).toHaveBeenCalledTimes(2)
  })

  it('wandelt AiAuthError und AiUnavailableError ohne Reparaturversuch in deutsche Meldungen um', async () => {
    const authMock = vi.fn().mockRejectedValue(new AiAuthError('missing'))
    await expect(
      generateAiStory({ words: [], level: 1 }, { router: { json: authMock } }),
    ).rejects.toThrow(/API-Key/i)
    expect(authMock).toHaveBeenCalledTimes(1)

    const unavailMock = vi.fn().mockRejectedValue(new AiUnavailableError('heavyReasoning', []))
    await expect(
      generateAiStory({ words: [], level: 1 }, { router: { json: unavailMock } }),
    ).rejects.toThrow(/nicht erreichbar/i)
    expect(unavailMock).toHaveBeenCalledTimes(1)
  })
})

describe('saveAiStoryToProgress & deleteAiStoryFromProgress', () => {
  it('begrenzt gespeicherte KI-Geschichten auf maximal 50 Einträge und setzt Tombstones beim Löschen', () => {
    let prog = emptyStories()
    for (let i = 0; i < MAX_AI_STORIES + 5; i++) {
      const s = { ...SAMPLE_STORY, id: `ai-${i}`, title: { ko: '테스트', de: `Story ${i}` } }
      prog = saveAiStoryToProgress(prog, s, 1000 + i)
    }

    expect(prog.aiStories).toHaveLength(MAX_AI_STORIES)
    expect(prog.aiStories[0].id).toBe('ai-5')
    expect(prog.aiStories[MAX_AI_STORIES - 1].id).toBe(`ai-${MAX_AI_STORIES + 4}`)

    prog = deleteAiStoryFromProgress(prog, 'ai-10', 9999)
    expect(prog.aiStories.some((s) => s.id === 'ai-10')).toBe(false)
    expect(prog.deletedAiStories['ai-10']).toBe(9999)
  })
})

describe('i+1: mindestens 3 neue Wörter (Gesehen-Regel)', () => {
  const allVocabKnown = () => SAMPLE_STORY.vocab.map((v) => ({ korean: v.lemma || v.ko, german: 'x', wordType: 'noun' as const }))

  it('zählt nur vocab-Einträge, die nicht in der gelernten Liste stehen', async () => {
    const { countNewVocab } = await import('./aiGenerator')
    expect(countNewVocab(SAMPLE_STORY, [])).toBe(new Set(SAMPLE_STORY.vocab.map((v) => v.lemma || v.ko)).size)
    expect(countNewVocab(SAMPLE_STORY, allVocabKnown())).toBe(0)
  })

  it('lässt bei zu wenigen neuen Wörtern einmal nachbessern', async () => {
    const jsonMock = vi
      .fn()
      .mockResolvedValueOnce({ model: 'm', ms: 1, data: SAMPLE_STORY })
      .mockResolvedValueOnce({ model: 'm', ms: 1, data: SAMPLE_STORY })
    const res = await generateAiStory({ words: allVocabKnown(), level: 1 }, { router: { json: jsonMock } })
    expect(jsonMock).toHaveBeenCalledTimes(2)
    expect(String(jsonMock.mock.calls[1][1][0].text)).toContain('neue Wörter')
    // Nachbesserung bringt wieder keine neuen Wörter → Geschichte wird trotzdem geliefert statt Fehler
    expect(res.story.sentences.length).toBeGreaterThan(0)
  })

  it('liefert die erste Fassung, wenn die Nachbesserung fehlschlägt', async () => {
    const jsonMock = vi
      .fn()
      .mockResolvedValueOnce({ model: 'm', ms: 1, data: SAMPLE_STORY })
      .mockRejectedValueOnce(new AiUnavailableError('heavyReasoning', []))
    const res = await generateAiStory({ words: allVocabKnown(), level: 1 }, { router: { json: jsonMock } })
    expect(res.repaired).toBe(false)
    expect(res.story.vocab).toEqual(SAMPLE_STORY.vocab)
  })
})
