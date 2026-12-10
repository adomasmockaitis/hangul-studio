import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryBackend, initStorage, resetStorageForTests } from '../storage'
import { hasBatchim } from '../grammar/particles'
import {
  buildGenerationPrompt,
  buildOfflineExam,
  generateExam,
  generateExamForProfile,
  mergeAiContent,
  sanitizeAiContent,
  type ExamAiRouter,
} from './generate'
import {
  applySelfGrades,
  emptyAnswers,
  gradeDeterministic,
  gradeExam,
  parseAiGrades,
  percentToNote,
} from './grade'
import {
  REQUIRED_PARTICLE_FORMS,
  buildConjugationTasks,
  buildCopulaTasks,
  buildErrorTasks,
  buildNegationTasks,
  buildParticleTasks,
  buildPronunciationTasks,
} from './pool'
import { CUSTOM_DURATIONS, EXAM_PROFILES, FINAL_TOPICS, MIDTERM_TOPICS, customCounts, resolveExamConfig } from './profiles'
import {
  deleteExamAttempt,
  formatExamTimer,
  loadActiveExam,
  loadExamHistory,
  loadExamInputMode,
  saveActiveExam,
  saveExamAttempt,
  saveExamInputMode,
  updateExamAttempt,
} from './storage'
import { MAX_EXAM_HISTORY, type ExamAttempt, type ExamPaper, type ExamTask } from './types'

function seeded(seed = 12345) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('Klausur-Profile (profiles.ts)', () => {
  it('konfiguriert Zwischenklausur (Woche 1–7) mit 60 Min. und 20 Partikeln', () => {
    const cfg = resolveExamConfig('midterm')
    expect(cfg.profile).toBe('midterm')
    expect(cfg.durationMin).toBe(60)
    expect(cfg.topics).toEqual(MIDTERM_TOPICS)
    expect(cfg.counts.particles).toBe(20)
    expect(cfg.counts.intro).toBeGreaterThan(0)
    expect(cfg.counts.copula).toBeGreaterThan(0)
    expect(cfg.counts.translation).toBeGreaterThan(0)
  })

  it('konfiguriert Abschlussklausur (Woche 1–14) mit 90 Min. und allen Aufbauthemen', () => {
    const cfg = resolveExamConfig('final')
    expect(cfg.profile).toBe('final')
    expect(cfg.durationMin).toBe(90)
    expect(cfg.topics).toEqual(FINAL_TOPICS)
    expect(cfg.topics).toContain('conjugation')
    expect(cfg.topics).toContain('negation')
    expect(cfg.topics).toContain('comparison')
    expect(cfg.topics).toContain('questionWords')
    expect(cfg.topics).toContain('pronunciation')
  })

  it('konfiguriert Custom-Klausur mit gewählten Themen, 30/60/90 Min. und gerader Übersetzungszahl', () => {
    for (const d of CUSTOM_DURATIONS) {
      const cfg = resolveExamConfig('custom', {
        topics: ['pronunciation', 'translation', 'particles'],
        durationMin: d,
      })
      expect(cfg.durationMin).toBe(d)
      expect(cfg.topics).toEqual(['particles', 'translation', 'pronunciation'])
      expect((cfg.counts.translation ?? 0) % 2).toBe(0)
    }
    const fallback = resolveExamConfig('custom', { topics: ['copula'], durationMin: 45 })
    expect(fallback.durationMin).toBe(EXAM_PROFILES.custom.durationMin)
    expect(customCounts(['particles'], 30).particles).toBeGreaterThanOrEqual(2)
  })
})

describe('Deterministische Aufgaben-Pools (pool.ts)', () => {
  it('erzeugt 20 gemischte Partikel-Lückensätze mit allen 17 Pflichtformen plus 3× Ø', () => {
    const tasks = buildParticleTasks(20, seeded(42))
    expect(tasks).toHaveLength(20)
    const answers = tasks.map((t) => t.answer)
    for (const form of REQUIRED_PARTICLE_FORMS) {
      expect(answers, `Pflichtform "${form}" fehlt`).toContain(form)
    }
    expect(answers.filter((a) => a === 'Ø')).toHaveLength(3)
  })

  it('erzeugt 이에요/예요 exakt nach 받침-Regel', () => {
    const tasks = buildCopulaTasks(8, seeded(7))
    expect(tasks).toHaveLength(8)
    for (const t of tasks) {
      const expected = hasBatchim(t.stem) ? '이에요' : '예요'
      expect(t.answer).toBe(expected)
    }
  })

  it('erzeugt Konjugation (4 Formen), Verneinung (안/못), Aussprache und Fehlersuche deterministisch', () => {
    const conj = buildConjugationTasks(8, seeded(1))
    expect(new Set(conj.map((c) => c.form))).toEqual(new Set(['present', 'formal', 'honorific', 'past']))

    const neg = buildNegationTasks(4, seeded(2))
    expect(neg.some((n) => n.neg === 'an')).toBe(true)
    expect(neg.some((n) => n.neg === 'mot')).toBe(true)
    expect(neg.every((n) => n.accepted.length > 0)).toBe(true)

    const pron = buildPronunciationTasks(5, seeded(3))
    expect(pron).toHaveLength(5)
    expect(pron.every((p) => p.answer.length > 0)).toBe(true)

    const errs = buildErrorTasks(4, seeded(4))
    expect(errs).toHaveLength(4)
    expect(errs.every((e) => e.errorIndex >= 0 && e.errorIndex < e.tokens.length)).toBe(true)
  })
})

describe('Hybride Generierung (generate.ts)', () => {
  it('baut KI-Prompt mit aktivem Wortschatz und bereinigt KI-Antworten', () => {
    const prompt = buildGenerationPrompt({ intro: 3, koDe: 3, deKo: 3 }, [
      { korean: '학교', german: 'Schule' },
      { korean: '마시다', german: 'trinken' },
    ])
    expect(prompt).toContain('학교=Schule')
    expect(prompt).toContain('마시다=trinken')

    const clean = sanitizeAiContent({
      intro: [
        { q: '이름이 뭐예요?', sample: '저는 민수예요.' },
        { q: 'Not Korean', sample: 'x' },
      ],
      koDe: [
        { ko: '저는 커피를 마셔요.', de: 'Ich trinke Kaffee.' },
        { ko: 'abc', de: '한국어' },
      ],
      deKo: [
        { de: 'Ich esse Brot.', ko: '저는 빵을 먹어요.', alternatives: ['빵을 먹어요.', 'invalid'] },
      ],
    })
    expect(clean.intro).toHaveLength(1)
    expect(clean.koDe).toHaveLength(1)
    expect(clean.deKo).toHaveLength(1)
    expect(clean.deKo[0].alternatives).toEqual(['빵을 먹어요.'])
  })

  it('fällt ohne API-Key sauber auf den Offline-Reserve-Pool zurück', async () => {
    const router: ExamAiRouter = {
      hasKey: () => false,
      json: vi.fn(),
    }
    const paper = await generateExamForProfile('midterm', undefined, {
      router,
      rnd: seeded(99),
      now: () => 1700000000000,
    })
    expect(paper.aiUsed).toBe(false)
    expect(paper.aiNote).toBeTruthy()
    expect(paper.tasks.filter((t) => t.kind === 'particle')).toHaveLength(20)
    expect(paper.tasks.filter((t) => t.kind === 'free-ko')).toHaveLength(3)
    expect(paper.tasks.filter((t) => t.kind === 'translate')).toHaveLength(6)
    expect(router.json).not.toHaveBeenCalled()
  })

  it('merged KI-Aufgaben in freie Slots, während deterministische Aufgaben offline bleiben', async () => {
    const router: ExamAiRouter = {
      hasKey: () => true,
      json: vi.fn().mockResolvedValue({
        model: 'mock',
        ms: 120,
        data: {
          intro: [{ q: '어디에 살아요?', sample: '저는 베를린에 살아요.' }],
          koDe: [{ ko: '오늘 날씨가 좋아요.', de: 'Heute ist das Wetter gut.' }],
          deKo: [{ de: 'Ich lerne Koreanisch.', ko: '저는 한국어를 공부해요.', alternatives: ['한국어를 공부해요.'] }],
        },
      }),
    }
    const cfg = resolveExamConfig('custom', { topics: ['intro', 'copula', 'translation'], durationMin: 30 })
    const paper = await generateExam(cfg, { router, rnd: seeded(5) })
    expect(paper.aiUsed).toBe(true)
    expect(paper.tasks.some((t) => t.kind === 'free-ko' && t.source === 'ai' && t.q === '어디에 살아요?')).toBe(true)
    expect(paper.tasks.some((t) => t.kind === 'translate' && t.dir === 'ko-de' && t.source === 'ai')).toBe(true)
    expect(paper.tasks.every((t) => (t.kind === 'copula' ? t.source === 'offline' : true))).toBe(true)

    const offline = buildOfflineExam(cfg, { rnd: seeded(5) })
    const merged = mergeAiContent(offline, { intro: [], koDe: [], deKo: [] })
    expect(merged.aiUsed).toBe(false)
  })
})

describe('Notenschlüssel (percentToNote)', () => {
  it('berechnet alle deutschen Hochschulnoten (1,0–5,0) und Bestehensstatus exakt wie in v1', () => {
    expect(percentToNote(100)).toEqual({ note: '1,0', grade: 1.0, passed: true })
    expect(percentToNote(95)).toEqual({ note: '1,0', grade: 1.0, passed: true })
    expect(percentToNote(94.9)).toEqual({ note: '1,3', grade: 1.3, passed: true })
    expect(percentToNote(90)).toEqual({ note: '1,3', grade: 1.3, passed: true })
    expect(percentToNote(89.9)).toEqual({ note: '1,7', grade: 1.7, passed: true })
    expect(percentToNote(85)).toEqual({ note: '1,7', grade: 1.7, passed: true })
    expect(percentToNote(80)).toEqual({ note: '2,0', grade: 2.0, passed: true })
    expect(percentToNote(75)).toEqual({ note: '2,3', grade: 2.3, passed: true })
    expect(percentToNote(70)).toEqual({ note: '2,7', grade: 2.7, passed: true })
    expect(percentToNote(65)).toEqual({ note: '3,0', grade: 3.0, passed: true })
    expect(percentToNote(60)).toEqual({ note: '3,3', grade: 3.3, passed: true })
    expect(percentToNote(55)).toEqual({ note: '3,7', grade: 3.7, passed: true })
    expect(percentToNote(50)).toEqual({ note: '4,0', grade: 4.0, passed: true })
    expect(percentToNote(49.9)).toEqual({ note: '5,0', grade: 5.0, passed: false })
    expect(percentToNote(0)).toEqual({ note: '5,0', grade: 5.0, passed: false })
  })
})

describe('Bewertung (grade.ts)', () => {
  it('bewertet deterministische Aufgabentypen inkl. Ø, Alternativen, Fehlersuche und DE→KO-Treffer', () => {
    const copula: ExamTask = { id: 'c1', topic: 'copula', source: 'offline', kind: 'copula', stem: '이것은 바나나', answer: '예요' }
    expect(gradeDeterministic(copula, ' 예요. ')?.points).toBe(1)
    expect(gradeDeterministic(copula, '바나나예요')?.points).toBe(1)
    expect(gradeDeterministic(copula, '이에요')?.points).toBe(0)

    const nullParticle: ExamTask = {
      id: 'p0',
      topic: 'particles',
      source: 'offline',
      kind: 'particle',
      before: '저는 ',
      noun: '오늘',
      after: ' 학교에 가요.',
      particle: '∅',
      answer: 'Ø',
      accepted: [],
      explain: 'Ohne Partikel.',
    }
    expect(gradeDeterministic(nullParticle, 'Ø')?.points).toBe(1)
    expect(gradeDeterministic(nullParticle, '-')?.points).toBe(1)
    expect(gradeDeterministic(nullParticle, 'keine')?.points).toBe(1)
    expect(gradeDeterministic(nullParticle, '에')?.points).toBe(0)

    const altParticle: ExamTask = {
      id: 'p1',
      topic: 'particles',
      source: 'offline',
      kind: 'particle',
      before: '저는 ',
      noun: '친구',
      after: ' 같이 영화를 봐요.',
      particle: '과/와',
      answer: '와',
      accepted: ['하고'],
      explain: '와 nach Vokal.',
    }
    expect(gradeDeterministic(altParticle, '하고')?.points).toBe(1)
    expect(gradeDeterministic(altParticle, '친구와')?.points).toBe(1)
    expect(gradeDeterministic(altParticle, '과')?.points).toBe(0)

    const errTask: ExamTask = {
      id: 'e1',
      topic: 'errorSpotting',
      source: 'offline',
      kind: 'error',
      tokens: ['저는', '돈을', '없어요'],
      errorIndex: 1,
      correction: '돈이',
      corrected: '저는 돈이 없어요',
      de: 'Ich habe kein Geld.',
      explanation: ['없어요 verlangt 이/가.'],
    }
    expect(gradeDeterministic(errTask, '1|돈이')?.points).toBe(2)
    expect(gradeDeterministic(errTask, '1|돈은')?.points).toBe(1)
    expect(gradeDeterministic(errTask, '0|돈은')?.points).toBe(0)

    const deKo: ExamTask = {
      id: 'tr1',
      topic: 'translation',
      source: 'offline',
      kind: 'translate',
      dir: 'de-ko',
      prompt: 'Ich trinke Kaffee.',
      sample: '저는 커피를 마셔요.',
      alternatives: ['커피를 마셔요.'],
    }
    expect(gradeDeterministic(deKo, '커피를 마셔요')?.points).toBe(2)
    expect(gradeDeterministic(deKo, '저는 커피 마셔요')).toBeNull()
    expect(gradeDeterministic(deKo, '')?.points).toBe(0)
  })

  it('parst KI-Bewertungen robust und klemmt Punktzahlen auf 0..max', () => {
    const parsed = parseAiGrades(
      {
        items: [
          { id: 't1', points: 5, feedback: 'Super', sample: '저는 민수예요.' },
          { id: 't2', points: -2, feedback: 'Falsch', sample: 'Ich trinke Kaffee.' },
          { id: 'unknown', points: 2, feedback: 'Ignorieren' },
        ],
      },
      { t1: 2, t2: 2 },
    )
    expect(parsed.size).toBe(2)
    expect(parsed.get('t1')?.points).toBe(2)
    expect(parsed.get('t2')?.points).toBe(0)
  })

  it('bewertet offline mit Selbstbewertung (applySelfGrades) und online mit KI', async () => {
    const paper: ExamPaper = {
      id: 'p-test',
      createdAt: 1,
      profile: 'custom',
      title: 'Test',
      topics: ['intro', 'copula', 'translation'],
      durationMs: 30 * 60_000,
      aiUsed: false,
      tasks: [
        { id: 't1', topic: 'intro', source: 'offline', kind: 'free-ko', q: '이름이 뭐예요?', sample: '저는 민수예요.' },
        { id: 't2', topic: 'copula', source: 'offline', kind: 'copula', stem: '이것은 책', answer: '이에요' },
        {
          id: 't3',
          topic: 'translation',
          source: 'offline',
          kind: 'translate',
          dir: 'ko-de',
          prompt: '저는 커피만 마셔요.',
          sample: 'Ich trinke nur Kaffee.',
          alternatives: [],
        },
      ],
    }
    const answers = emptyAnswers(paper)
    answers.t1 = '저는 레나예요.'
    answers.t2 = '이에요'
    answers.t3 = 'Ich trinke nur Kaffee.'

    const offlineRouter: ExamAiRouter = { hasKey: () => false, json: vi.fn() }
    const offlineRes = await gradeExam(paper, answers, { router: offlineRouter })
    expect(offlineRes.aiGraded).toBe(false)
    expect(offlineRes.complete).toBe(false)
    expect(offlineRes.pending).toBe(2)
    expect(offlineRes.totalPoints).toBe(1)
    expect(offlineRes.maxPoints).toBe(5)

    const afterSelf = applySelfGrades(offlineRes, { t1: 2, t3: 2 })
    expect(afterSelf.complete).toBe(true)
    expect(afterSelf.pending).toBe(0)
    expect(afterSelf.totalPoints).toBe(5)
    expect(afterSelf.note).toBe('1,0')

    // Selbstbewertung nachträglich korrigierbar
    const revised = applySelfGrades(afterSelf, { t3: 1 })
    expect(revised.totalPoints).toBe(4)
    expect(revised.note).toBe('2,0')

    const onlineRouter: ExamAiRouter = {
      hasKey: () => true,
      json: vi.fn().mockResolvedValue({
        model: 'mock',
        ms: 80,
        data: {
          items: [
            { id: 't1', points: 2, feedback: 'Sehr gut.', sample: '저는 레나예요.' },
            { id: 't3', points: 2, feedback: 'Richtig.', sample: 'Ich trinke nur Kaffee.' },
          ],
        },
      }),
    }
    const aiRes = await gradeExam(paper, answers, { router: onlineRouter })
    expect(aiRes.aiGraded).toBe(true)
    expect(aiRes.complete).toBe(true)
    expect(aiRes.totalPoints).toBe(5)
    expect(aiRes.note).toBe('1,0')
  })
})

describe('Speicherung & Verlauf (storage.ts)', () => {
  beforeEach(async () => {
    resetStorageForTests()
    await initStorage(createMemoryBackend(), null)
  })

  afterEach(() => {
    resetStorageForTests()
  })

  it('speichert laufende Klausur, Eingabemodus und begrenzt den Verlauf auf 20 Versuche', () => {
    const paper = buildOfflineExam(resolveExamConfig('custom', { topics: ['copula'], durationMin: 30 }), { rnd: seeded(1) })
    saveActiveExam({
      paper,
      answers: emptyAnswers(paper),
      flags: ['t1'],
      startedAt: 1000,
      durationMs: paper.durationMs,
      currentIndex: 0,
    })
    expect(loadActiveExam()?.paper.id).toBe(paper.id)
    saveActiveExam(null)
    expect(loadActiveExam()).toBeNull()

    expect(loadExamInputMode()).toBe('keyboard')
    saveExamInputMode('write')
    expect(loadExamInputMode()).toBe('write')

    for (let i = 1; i <= 25; i++) {
      const attempt: ExamAttempt = {
        id: `att-${i}`,
        profile: 'custom',
        title: `Versuch ${i}`,
        startedAt: i * 1000,
        finishedAt: i * 1000 + 500,
        paper,
        answers: {},
        result: {
          note: '2,0',
          grade: 2.0,
          passed: true,
          items: [],
          totalPoints: 4,
          maxPoints: 5,
          percent: 80,
          pending: 0,
          complete: true,
          aiGraded: false,
          byTopic: [],
        },
      }
      saveExamAttempt(attempt)
    }

    const hist = loadExamHistory()
    expect(hist).toHaveLength(MAX_EXAM_HISTORY)
    expect(hist[0].id).toBe('att-25')

    updateExamAttempt({ ...hist[0], title: 'Aktualisiert' })
    expect(loadExamHistory()[0].title).toBe('Aktualisiert')

    deleteExamAttempt('att-25')
    expect(loadExamHistory()[0].id).toBe('att-24')
  })

  it('formatiert den Rückwärts-Timer als mm:ss', () => {
    expect(formatExamTimer(0)).toBe('00:00')
    expect(formatExamTimer(65_000)).toBe('01:05')
    expect(formatExamTimer(89 * 60_000 + 42_000)).toBe('89:42')
  })
})
