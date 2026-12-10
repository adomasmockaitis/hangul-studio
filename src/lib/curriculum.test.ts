import { describe, expect, it } from 'vitest'
import { CURRICULUM_MODULES, type QuickTestQuestion } from '../data/curriculumModules'
import type { CurriculumState } from '../types'
import {
  advanceModuleStatus,
  computeStatusFromResult,
  evaluateQuickTest,
  getModuleStatus,
  getNextRecommendedModule,
  higherStatus,
  isWriteAnswerCorrect,
  MAX_MODULE_RESULTS,
  recordBossDuelResult,
  recordModuleResult,
  recordQuickTestResult,
  statusLabel,
  statusToProgress,
  summarizeMastery,
  type QuickTestAnswer,
} from './curriculum'

const emptyState = (): CurriculumState => ({ modules: {}, bosses: {} })

describe('curriculum: Modulstatus & Nicht-Zurückstufen', () => {
  it('behält bei higherStatus stets den höheren Status', () => {
    expect(higherStatus('new', 'bronze')).toBe('bronze')
    expect(higherStatus('gold', 'silver')).toBe('gold')
    expect(higherStatus('silver', 'in_progress')).toBe('silver')
    expect(higherStatus('bronze', 'new')).toBe('bronze')
  })

  it('durchläuft new -> bronze -> silver -> gold und stuft niemals zurück', () => {
    const s0 = emptyState()
    expect(getModuleStatus(s0, 'm0')).toBe('new')

    const s1 = advanceModuleStatus(s0, 'm0', 'bronze', 100)
    expect(getModuleStatus(s1, 'm0')).toBe('bronze')
    // Immutability
    expect(getModuleStatus(s0, 'm0')).toBe('new')

    const s2 = advanceModuleStatus(s1, 'm0', 'silver', 200)
    expect(getModuleStatus(s2, 'm0')).toBe('silver')

    const s3 = advanceModuleStatus(s2, 'm0', 'gold', 300)
    expect(getModuleStatus(s3, 'm0')).toBe('gold')

    // Versuch zurückzustufen wird ignoriert
    const s4 = advanceModuleStatus(s3, 'm0', 'bronze', 400)
    expect(getModuleStatus(s4, 'm0')).toBe('gold')
    expect(s4).toBe(s3)
  })

  it('liefert sinnvolle Ring-Prozente und deutsche Labels', () => {
    expect(statusToProgress('new')).toBe(0)
    expect(statusToProgress('in_progress')).toBe(20)
    expect(statusToProgress('bronze')).toBe(40)
    expect(statusToProgress('silver')).toBe(75)
    expect(statusToProgress('gold')).toBe(100)
    expect(statusLabel('gold')).toBe('Gold')
    expect(statusLabel('new')).toBe('Neu')
  })
})

describe('curriculum: Checkpoint- & Schnelltest-Regeln (SPEC 3.4 & 6.2)', () => {
  it('vergibt bei Checkpoint >= 75 % mit aktivem Output Gold', () => {
    const status = computeStatusFromResult('silver', {
      at: 1000,
      score: 3,
      total: 4,
      activeOutput: true,
      kind: 'checkpoint',
    })
    expect(status).toBe('gold')
  })

  it('vergibt bei Checkpoint >= 75 % OHNE aktiven Output (nur Antippen) KEIN Gold, höchstens Silber', () => {
    const fromBronze = computeStatusFromResult('bronze', {
      at: 1000,
      score: 4,
      total: 4,
      activeOutput: false,
      kind: 'checkpoint',
    })
    expect(fromBronze).toBe('silver')

    // Bestehendes Gold geht aber nie verloren
    const fromGold = computeStatusFromResult('gold', {
      at: 2000,
      score: 4,
      total: 4,
      activeOutput: false,
      kind: 'checkpoint',
    })
    expect(fromGold).toBe('gold')
  })

  it('vergibt bei Checkpoint < 75 % kein Gold und stuft bestehende Abzeichen nicht zurück', () => {
    expect(
      computeStatusFromResult('new', {
        at: 1000,
        score: 2,
        total: 4,
        activeOutput: true,
        kind: 'checkpoint',
      }),
    ).toBe('in_progress')

    expect(
      computeStatusFromResult('silver', {
        at: 1000,
        score: 1,
        total: 4,
        activeOutput: true,
        kind: 'checkpoint',
      }),
    ).toBe('silver')
  })

  it('vergibt beim Schnelltest ab 80 % direkt Gold (SPEC 6.2), darunter kein Gold', () => {
    // 5/6 = 83.3 % -> Gold
    expect(
      computeStatusFromResult('new', {
        at: 1000,
        score: 5,
        total: 6,
        activeOutput: true,
        kind: 'quicktest',
      }),
    ).toBe('gold')

    // Auch wenn activeOutput false wäre: Schnelltest-Gold laut SPEC 6.2 greift ab 80 %
    expect(
      computeStatusFromResult('new', {
        at: 1000,
        score: 4,
        total: 5,
        activeOutput: false,
        kind: 'quicktest',
      }),
    ).toBe('gold')

    // 4/6 = 66.7 % -> in_progress (kein Gold)
    expect(
      computeStatusFromResult('new', {
        at: 1000,
        score: 4,
        total: 6,
        activeOutput: true,
        kind: 'quicktest',
      }),
    ).toBe('in_progress')

    // Bestehendes Silber bleibt bei nicht bestandenem Schnelltest erhalten
    expect(
      computeStatusFromResult('silver', {
        at: 1000,
        score: 2,
        total: 6,
        activeOutput: true,
        kind: 'quicktest',
      }),
    ).toBe('silver')
  })

  it('wertet evaluateQuickTest korrekt aus: choice zählt nie als activeOutput, write schon', () => {
    const m0 = CURRICULUM_MODULES[0]!
    // Nur choice-Fragen richtig, write-Fragen leer gelassen
    const choiceOnlyAnswers: QuickTestAnswer[] = m0.quickTest.map((q) =>
      q.type === 'choice'
        ? { questionId: q.id, type: 'choice', selectedIndex: q.correctIndex }
        : { questionId: q.id, type: 'write', text: '   ' },
    )
    const evalChoiceOnly = evaluateQuickTest(m0.quickTest, choiceOnlyAnswers)
    expect(evalChoiceOnly.score).toBe(4)
    expect(evalChoiceOnly.total).toBe(6)
    expect(evalChoiceOnly.activeOutput).toBe(false)
    expect(evalChoiceOnly.passedGold).toBe(false)

    // 4 choice + 1 write richtig = 5/6 (83.3 %) -> passedGold & activeOutput true
    const mixedAnswers: QuickTestAnswer[] = m0.quickTest.map((q) => {
      if (q.type === 'choice') {
        return { questionId: q.id, type: 'choice', selectedIndex: q.correctIndex }
      }
      if (q.id === 'm0-q3') {
        return { questionId: q.id, type: 'write', text: ' 논 ' }
      }
      return { questionId: q.id, type: 'write', text: 'falsch' }
    })
    const evalMixed = evaluateQuickTest(m0.quickTest, mixedAnswers)
    expect(evalMixed.score).toBe(5)
    expect(evalMixed.activeOutput).toBe(true)
    expect(evalMixed.passedGold).toBe(true)
  })

  it('setzt bei reinen choice-Fragen activeOutput auf false, erlaubt aber Schnelltest-Gold >= 80 %', () => {
    const pureChoice: QuickTestQuestion[] = [
      { id: 'c1', type: 'choice', prompt: { de: 'a', ko: 'a' }, options: ['x', 'y'], correctIndex: 0, explanation: '' },
      { id: 'c2', type: 'choice', prompt: { de: 'b', ko: 'b' }, options: ['x', 'y'], correctIndex: 1, explanation: '' },
    ]
    const ev = evaluateQuickTest(pureChoice, [
      { questionId: 'c1', type: 'choice', selectedIndex: 0 },
      { questionId: 'c2', type: 'choice', selectedIndex: 1 },
    ])
    expect(ev.activeOutput).toBe(false)
    expect(ev.passedGold).toBe(true)

    const next = recordQuickTestResult(emptyState(), 'm1', ev, 500)
    expect(getModuleStatus(next, 'm1')).toBe('gold')
    expect(next.modules['m1']?.results[0]?.activeOutput).toBe(false)
  })

  it('vergleicht schriftliche Antworten tolerant (Whitespace & NFC)', () => {
    expect(isWriteAnswerCorrect('  먹었어요  ', ['먹었어요'])).toBe(true)
    expect(isWriteAnswerCorrect('', ['먹었어요'])).toBe(false)
    expect(isWriteAnswerCorrect('[궁물]', ['궁물', '[궁물]'])).toBe(true)
  })

  it('begrenzt gespeicherte Ergebnisse pro Modul auf MAX_MODULE_RESULTS', () => {
    let s = emptyState()
    for (let i = 0; i < MAX_MODULE_RESULTS + 4; i++) {
      s = recordModuleResult(s, 'm2', {
        at: i + 1,
        score: 3,
        total: 6,
        activeOutput: true,
        kind: 'checkpoint',
      })
    }
    expect(s.modules['m2']?.results).toHaveLength(MAX_MODULE_RESULTS)
    expect(s.modules['m2']?.results[0]?.at).toBe(5)
    expect(s.modules['m2']?.results[MAX_MODULE_RESULTS - 1]?.at).toBe(MAX_MODULE_RESULTS + 4)
  })
})

describe('curriculum: Boss-Duelle & Zusammenfassung', () => {
  it('speichert Boss-Duell-Ergebnisse unveränderlich und behält das beste Ergebnis', () => {
    const s0 = emptyState()
    const s1 = recordBossDuelResult(s0, 'b1', 12, 15, 1000)
    expect(s0.bosses['b1']).toBeUndefined()
    expect(s1.bosses['b1']).toEqual({ best: 12, total: 15, at: 1000 })

    // Schlechteres Ergebnis überschreibt das beste nicht
    const s2 = recordBossDuelResult(s1, 'b1', 9, 15, 2000)
    expect(s2.bosses['b1']).toEqual({ best: 12, total: 15, at: 1000 })

    // Besseres Ergebnis aktualisiert
    const s3 = recordBossDuelResult(s2, 'b1', 14, 15, 3000)
    expect(s3.bosses['b1']).toEqual({ best: 14, total: 15, at: 3000 })
  })

  it('berechnet summarizeMastery und getNextRecommendedModule korrekt', () => {
    let s = emptyState()
    s = advanceModuleStatus(s, 'm0', 'gold', 1)
    s = advanceModuleStatus(s, 'm1', 'silver', 2)
    s = advanceModuleStatus(s, 'm2', 'bronze', 3)

    const summary = summarizeMastery(s)
    expect(summary.total).toBe(CURRICULUM_MODULES.length)
    expect(summary.gold).toBe(1)
    expect(summary.silver).toBe(1)
    expect(summary.bronze).toBe(1)
    expect(summary.newCount).toBe(CURRICULUM_MODULES.length - 3)
    expect(summary.progressRatio).toBeGreaterThan(0)

    expect(getNextRecommendedModule(s)?.id).toBe('m1')
  })
})
