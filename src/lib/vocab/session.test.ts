import { describe, expect, it, vi } from 'vitest'
import { Rating, schedule } from '../fsrs'
import { SENTENCE_COOLDOWN_MS, type Folder, type SentenceHistory, type WordItem } from '../../types'
import { buildContrastCards, CONFUSABLE_GROUPS, findConfusableGroup } from './confusables'
import {
  buildContextSentencePrompt,
  clozeFromWordExample,
  extractRecentSentences,
  matchesContextAnswer,
  offlineContextSentence,
  RECENT_NEGATIVE_LIMIT,
  recordSentenceHistory,
  resolveContextSentence,
  sentenceHistoryKey,
} from './contextSentence'
import {
  advanceMicroLoop,
  buildGermanChoices,
  buildVocabSession,
  capGradeForInput,
  countSelectionStats,
  createMicroLoop,
  currentMicroLoopStep,
  gradeForIntroducedWord,
  gradeToName,
  gradeVocabAnswer,
  isWordIntroduced,
  isWordNew,
  matchesGerman,
  microLoopProgress,
} from './session'

function makeWord(overrides: Partial<WordItem> = {}): WordItem {
  return {
    id: overrides.id ?? 'w1',
    korean: overrides.korean ?? '커피',
    german: overrides.german ?? 'Kaffee',
    wordType: overrides.wordType ?? 'noun',
    tags: overrides.tags ?? [],
    createdAt: overrides.createdAt ?? 1000,
    stats: overrides.stats ?? {
      correctCount: 0,
      wrongCount: 0,
      lastReviewed: null,
      streak: 0,
      easeFactor: 2.5,
    },
    ...overrides,
  }
}

describe('vocab/session: Bewertungsregel (Grade-Deckelung)', () => {
  it('deckelt Antippen (tap) und Multiple-Choice (choice) streng auf maximal Good (nie Easy)', () => {
    expect(capGradeForInput(Rating.Easy, 'tap')).toBe(Rating.Good)
    expect(capGradeForInput(Rating.Easy, 'choice')).toBe(Rating.Good)
    expect(gradeToName(capGradeForInput(Rating.Easy, 'tap'))).toBe('good')

    expect(
      gradeVocabAnswer({ correct: true, ms: 500, fastMs: 5000, inputKind: 'tap' }),
    ).toBe(Rating.Good)
    expect(
      gradeVocabAnswer({ correct: true, ms: 500, fastMs: 5000, inputKind: 'choice' }),
    ).toBe(Rating.Good)
  })

  it('erlaubt Easy beim aktiven Schreiben (write) und Tippen (type)', () => {
    expect(capGradeForInput(Rating.Easy, 'write')).toBe(Rating.Easy)
    expect(capGradeForInput(Rating.Easy, 'type')).toBe(Rating.Easy)

    expect(
      gradeVocabAnswer({ correct: true, ms: 1000, fastMs: 5000, inputKind: 'write' }),
    ).toBe(Rating.Easy)
    expect(
      gradeVocabAnswer({ correct: true, ms: 1000, fastMs: 5000, inputKind: 'type' }),
    ).toBe(Rating.Easy)
  })

  it('vergibt Hard bei Hilfe und Again bei falscher Antwort', () => {
    expect(gradeVocabAnswer({ correct: true, help: true, inputKind: 'write' })).toBe(Rating.Hard)
    expect(gradeVocabAnswer({ correct: false, inputKind: 'choice' })).toBe(Rating.Again)
    expect(gradeVocabAnswer({ correct: false, uncertain: true, inputKind: 'write' })).toBe(Rating.Hard)
  })
})

describe('vocab/session: 3-Stufen-Mikroschleife (Progressive Retrieval)', () => {
  it('durchläuft streng intro → recall → context; erst nach Stufe 3 gilt das Wort als eingeführt', () => {
    const w1 = makeWord({ id: 'w1', korean: '물', german: 'Wasser' })
    const w2 = makeWord({ id: 'w2', korean: '빵', german: 'Brot' })

    let loop = createMicroLoop([w1, w2])
    expect(currentMicroLoopStep(loop)?.stage).toBe('intro')
    expect(currentMicroLoopStep(loop)?.stageNumber).toBe(1)
    expect(loop.states.w1.introduced).toBe(false)

    // Fehler in Stufe 1 hält auf Stufe 1 und erhöht mistakes
    const fail1 = advanceMicroLoop(loop, false)
    loop = fail1.session
    expect(fail1.wordIntroduced).toBe(false)
    expect(fail1.nextStage).toBe('intro')
    expect(loop.states.w1.mistakes).toBe(1)
    expect(loop.states.w1.introduced).toBe(false)

    // Stufe 1 bestanden → Stufe 2 (recall)
    const ok1 = advanceMicroLoop(loop, true)
    loop = ok1.session
    expect(ok1.wordIntroduced).toBe(false)
    expect(ok1.nextStage).toBe('recall')
    expect(currentMicroLoopStep(loop)?.stageNumber).toBe(2)
    expect(loop.states.w1.introduced).toBe(false)

    // Stufe 2 bestanden → Stufe 3 (context), noch nicht eingeführt!
    const ok2 = advanceMicroLoop(loop, true)
    loop = ok2.session
    expect(ok2.wordIntroduced).toBe(false)
    expect(ok2.nextStage).toBe('context')
    expect(currentMicroLoopStep(loop)?.stageNumber).toBe(3)
    expect(loop.states.w1.introduced).toBe(false)

    // Fehler in Stufe 3 verhindert Einführung
    const fail3 = advanceMicroLoop(loop, false)
    loop = fail3.session
    expect(fail3.wordIntroduced).toBe(false)
    expect(loop.states.w1.introduced).toBe(false)
    expect(loop.states.w1.mistakes).toBe(2)

    // Stufe 3 bestanden → Wort ist eingeführt, Weiter zu w2 (Stufe 1)
    const ok3 = advanceMicroLoop(loop, true)
    loop = ok3.session
    expect(ok3.wordIntroduced).toBe(true)
    expect(ok3.completedWordId).toBe('w1')
    expect(ok3.nextStage).toBe('intro')
    expect(loop.states.w1.introduced).toBe(true)
    expect(currentMicroLoopStep(loop)?.word.id).toBe('w2')

    const prog = microLoopProgress(loop)
    expect(prog.introducedCount).toBe(1)
    expect(prog.completedSteps).toBe(3)
    expect(prog.totalSteps).toBe(6)

    expect(gradeForIntroducedWord(0)).toBe(Rating.Good)
    expect(gradeForIntroducedWord(2)).toBe(Rating.Hard)
  })
})

describe('vocab/session: Sitzungsaufbau & aktive Ordner', () => {
  const now = 1_700_000_000_000
  const folders: Folder[] = [
    { id: 'f-active', name: 'Aktiv', parentId: null, createdAt: 1, updatedAt: 1 },
    { id: 'f-paused', name: 'Pausiert', parentId: null, paused: true, createdAt: 1, updatedAt: 1 },
  ]

  const dueCard = schedule(undefined, Rating.Good, now - 10 * 86_400_000)
  const futureCard = schedule(undefined, Rating.Easy, now)

  const wDue = makeWord({
    id: 'due',
    korean: '학교',
    german: 'Schule',
    folderId: 'f-active',
    srs: { deko: dueCard, kode: futureCard },
    stats: { correctCount: 1, wrongCount: 0, lastReviewed: now - 10 * 86_400_000, streak: 1, easeFactor: 2.5 },
  })
  const wFresh = makeWord({ id: 'fresh', korean: '도서관', german: 'Bibliothek', folderId: 'f-active', createdAt: 500 })
  const wPaused = makeWord({ id: 'paused', korean: '병원', german: 'Krankenhaus', folderId: 'f-paused' })
  const wNotDue = makeWord({
    id: 'notdue',
    korean: '집',
    german: 'Haus',
    folderId: 'f-active',
    srs: { deko: futureCard, kode: futureCard },
    stats: { correctCount: 1, wrongCount: 0, lastReviewed: now, streak: 1, easeFactor: 2.5 },
  })

  it('schließt pausierte Ordner im Smart-Modus aus und trennt fällige und neue Wörter', () => {
    expect(isWordNew(wFresh)).toBe(true)
    expect(isWordIntroduced(wDue)).toBe(true)

    const dueSession = buildVocabSession([wDue, wFresh, wPaused, wNotDue], folders, {
      mode: 'due',
      now,
    })
    expect(dueSession.picks.map((p) => p.word.id)).toEqual(['due'])
    expect(dueSession.dueCount).toBe(1)
    expect(dueSession.newCount).toBe(1)

    const newSession = buildVocabSession([wDue, wFresh, wPaused, wNotDue], folders, {
      mode: 'new',
      now,
    })
    expect(newSession.picks.map((p) => p.word.id)).toEqual(['fresh'])

    const stats = countSelectionStats([wDue, wFresh, wPaused, wNotDue], folders, undefined, undefined, now)
    expect(stats).toEqual({ total: 3, due: 1, fresh: 1 })
  })

  it('kann einen gezielten Ordner inklusive pausierter Wörter auswählen, wenn explizit gewählt', () => {
    const folderSession = buildVocabSession([wDue, wFresh, wPaused], folders, {
      selection: { mode: 'folders', ids: ['f-paused'] },
      mode: 'new',
      now,
    })
    expect(folderSession.picks.map((p) => p.word.id)).toEqual(['paused'])
  })
})

describe('vocab/contextSentence: Beispielsatz, Schablone, KI & 10er-Negativliste', () => {
  it('bevorzugt den eigenen Beispielsatz des Wortes vor Schablone und KI', async () => {
    const word = makeWord({
      korean: '마시다',
      german: 'trinken',
      wordType: 'verb',
      conjugations: { presentPolite: '마셔요' },
      examples: [
        { ko: '저는 아침에 커피를 마셔요.', de: 'Ich trinke morgens Kaffee.', source: 'user' },
      ],
    })
    const aiSpy = vi.fn()
    const ctx = await resolveContextSentence(word, { useAi: true, aiGenerate: aiSpy })

    expect(aiSpy).not.toHaveBeenCalled()
    expect(ctx.source).toBe('word')
    expect(ctx.clozeKo).toBe('저는 아침에 커피를 ___.')
    expect(ctx.answer).toBe('마셔요')
    expect(matchesContextAnswer('마셔요', ctx, word)).toBe(true)
    expect(matchesContextAnswer('마시다', ctx, word)).toBe(true)
  })

  it('überspringt im Cooldown befindliche Beispielsätze zugunsten eines frischen Beispiels', () => {
    const now = 1_700_000_000_000
    const word = makeWord({
      korean: '책',
      german: 'Buch',
      examples: [
        { ko: '책을 읽어요.', de: 'Ich lese ein Buch.', source: 'user' },
        { ko: '도서관에서 책을 빌려요.', de: 'Ich leihe ein Buch in der Bibliothek aus.', source: 'pool' },
      ],
    })
    const history: SentenceHistory = {
      [sentenceHistoryKey('책을 읽어요.')]: { seen: now - 1000, correct: now - 1000 },
    }
    const ctx = clozeFromWordExample(word, history, now)
    expect(ctx?.ko).toBe('도서관에서 책을 빌려요.')
  })

  it('erzeugt grammatisch korrekte Offline-Schablonen mit 받침-Partikeln', () => {
    const withBatchim = makeWord({ korean: '물', german: 'Wasser', wordType: 'noun' })
    const withoutBatchim = makeWord({ korean: '우유', german: 'Milch', wordType: 'noun' })

    const c1 = offlineContextSentence(withBatchim)
    const c2 = offlineContextSentence(withoutBatchim)
    expect(c1.source).toBe('template')
    expect(c1.ko).toContain('물이에요')
    expect(c2.ko).toContain('우유예요')
  })

  it('übergibt der KI exakt die letzten 10 Sätze als Negativliste und fällt bei Fehler auf Offline zurück', async () => {
    let history: SentenceHistory = {}
    for (let i = 1; i <= 14; i++) {
      history = recordSentenceHistory(history, sentenceHistoryKey(`문장 ${i}번이에요.`), {
        now: 1000 + i * 10,
        correct: i % 2 === 0,
      })
    }

    const recent = extractRecentSentences(history)
    expect(recent).toHaveLength(RECENT_NEGATIVE_LIMIT)
    expect(recent[0]).toBe('문장 14번이에요.')
    expect(recent[9]).toBe('문장 5번이에요.')
    expect(recent).not.toContain('문장 4번이에요.')

    const word = makeWord({ korean: '공부하다', german: 'lernen', wordType: 'verb' })
    const prompt = buildContextSentencePrompt(word, recent)
    expect(prompt).toContain('문장 14번이에요.')
    expect(prompt).toContain('문장 5번이에요.')
    expect(prompt).not.toContain('문장 4번이에요.')

    const aiMock = vi.fn().mockResolvedValue({
      ko: '매일 밤에 한국어를 공부해요.',
      clozeKo: '매일 밤에 한국어를 ___.',
      answer: '공부해요',
      de: 'Jeden Abend lerne ich Koreanisch.',
    })

    const aiCtx = await resolveContextSentence(word, { history, useAi: true, aiGenerate: aiMock })
    expect(aiMock).toHaveBeenCalledWith(word, recent)
    expect(aiCtx.source).toBe('ai')
    expect(aiCtx.answer).toBe('공부해요')

    const failingAi = vi.fn().mockRejectedValue(new Error('503'))
    const fallbackCtx = await resolveContextSentence(word, { history, useAi: true, aiGenerate: failingAi })
    expect(fallbackCtx.source).toBe('template')
    expect(fallbackCtx.clozeKo).toContain('___')

    expect(SENTENCE_COOLDOWN_MS).toBe(48 * 3_600_000)
  })
})

describe('vocab/confusables: SPEC-4.2 Verwechslungs-Paare', () => {
  it('enthält alle Pflichtpaare aus SPEC 4.2 mit gültigen Lückensätzen', () => {
    const required = ['좋다', '좋아하다', '오빠', '형', '언니', '누나', '있다', '없다', '싸다', '비싸다', '크다', '작다', '공부하다', '배우다']
    for (const ko of required) {
      expect(findConfusableGroup(ko), `Gruppe für ${ko} fehlt`).toBeDefined()
    }

    for (const group of CONFUSABLE_GROUPS) {
      expect(group.entries.length).toBeGreaterThanOrEqual(2)
      for (const e of group.entries) {
        expect(e.clozeKo).toContain('___')
        expect(e.exampleKo.trim().length).toBeGreaterThan(0)
        expect(e.exampleDe.trim().length).toBeGreaterThan(0)
        expect(e.answerKo.trim().length).toBeGreaterThan(0)
      }
    }

    const cards = buildContrastCards()
    expect(cards.length).toBeGreaterThanOrEqual(required.length)
  })
})

describe('vocab/session: matchesGerman & buildGermanChoices', () => {
  it('vergleicht deutsche Bedeutungen tolerant bei Artikeln, Klammern und Tippfehlern', () => {
    expect(matchesGerman('Kaffee', 'der Kaffee')).toBe(true)
    expect(matchesGerman('kaffee', 'Kaffee')).toBe(true)
    expect(matchesGerman('Kaffeemaschine', 'Kaffeemaschiene')).toBe(true)
    expect(matchesGerman('lernen', 'lernen, studieren (Fach)')).toBe(true)
    expect(matchesGerman('Tee', 'Kaffee')).toBe(false)
  })

  it('erstellt eindeutige Auswahloptionen inklusive Zielwort', () => {
    const target = makeWord({ id: '1', korean: '물', german: 'Wasser' })
    const pool = [
      target,
      makeWord({ id: '2', korean: '우유', german: 'Milch' }),
      makeWord({ id: '3', korean: '차', german: 'Tee' }),
      makeWord({ id: '4', korean: '주스', german: 'Saft' }),
      makeWord({ id: '5', korean: '빵', german: 'Brot' }),
    ]
    const choices = buildGermanChoices(target, pool, 4)
    expect(choices).toHaveLength(4)
    expect(choices).toContain('Wasser')
    expect(new Set(choices).size).toBe(4)
  })
})
