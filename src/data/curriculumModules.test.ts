import { describe, expect, it } from 'vitest'
import {
  CURRICULUM_MODULES,
  MASTERY_RULES,
  VALID_CONTRAST_SETS,
} from './curriculumModules'
import { SCENARIOS } from './scenarios'

describe('CURRICULUM_MODULES (Säule 6.1 & 6.2)', () => {
  it('enthält exakt 10 Module (Modul 0 bis Modul 9)', () => {
    expect(CURRICULUM_MODULES).toHaveLength(10)
    expect(CURRICULUM_MODULES.map((m) => m.id)).toEqual([
      'm0',
      'm1',
      'm2',
      'm3',
      'm4',
      'm5',
      'm6',
      'm7',
      'm8',
      'm9',
    ])
    expect(CURRICULUM_MODULES.map((m) => m.number)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ])
  })

  it('deckt Woche 1 bis 14 ab und enthält alle Pflichtmetadaten', () => {
    expect(CURRICULUM_MODULES[0].weekRange.start).toBe(1)
    expect(CURRICULUM_MODULES[9].weekRange.end).toBe(14)

    for (const mod of CURRICULUM_MODULES) {
      expect(mod.title.trim().length).toBeGreaterThan(0)
      expect(mod.subtitle.trim().length).toBeGreaterThan(0)
      expect(mod.weekRange.start).toBeGreaterThanOrEqual(1)
      expect(mod.weekRange.end).toBeLessThanOrEqual(14)
      expect(mod.weekRange.start).toBeLessThanOrEqual(mod.weekRange.end)
      expect(mod.learningGoals.length).toBeGreaterThan(0)
      expect(mod.grammarTopicIds.length).toBeGreaterThan(0)
      expect([1, 2, 3]).toContain(mod.linkedContent.storyLevel)
    }
  })

  it('hat Boss-Duelle exakt in Modul 4 und Modul 8', () => {
    const withBoss = CURRICULUM_MODULES.filter((m) => m.bossDuel !== undefined)
    expect(withBoss.map((m) => m.id)).toEqual(['m4', 'm8'])
    expect(withBoss[0].bossDuel?.id).toBe('b1')
    expect(withBoss[1].bossDuel?.id).toBe('b2')
    for (const mod of withBoss) {
      expect(mod.bossDuel?.questionCount).toBeGreaterThanOrEqual(12)
      expect(mod.bossDuel?.questionCount).toBeLessThanOrEqual(15)
    }
  })

  it('hat exakt 6 Schnelltest-Fragen je Modul mit gültigen Antworten', () => {
    for (const mod of CURRICULUM_MODULES) {
      expect(mod.quickTest).toHaveLength(6)
      const qIds = new Set<string>()
      for (const q of mod.quickTest) {
        expect(qIds.has(q.id)).toBe(false)
        qIds.add(q.id)
        expect(q.prompt.de.trim().length).toBeGreaterThan(0)
        expect(q.prompt.ko.trim().length).toBeGreaterThan(0)
        expect(q.explanation.trim().length).toBeGreaterThan(0)

        if (q.type === 'choice') {
          expect(q.options.length).toBeGreaterThanOrEqual(2)
          expect(Number.isInteger(q.correctIndex)).toBe(true)
          expect(q.correctIndex).toBeGreaterThanOrEqual(0)
          expect(q.correctIndex).toBeLessThan(q.options.length)
          for (const opt of q.options) {
            expect(opt.trim().length).toBeGreaterThan(0)
          }
        } else {
          expect(q.acceptedAnswers.length).toBeGreaterThan(0)
          for (const ans of q.acceptedAnswers) {
            expect(ans.trim().length).toBeGreaterThan(0)
          }
        }
      }
    }
  })

  it('referenziert ausschließlich gültige Scenario-IDs aus scenarios.ts', () => {
    const validScenarioIds = new Set(SCENARIOS.map((s) => s.id))
    for (const mod of CURRICULUM_MODULES) {
      for (const sid of mod.linkedContent.scenarioIds) {
        expect(validScenarioIds.has(sid)).toBe(true)
      }
    }
  })

  it('verwendet nur gültige Kontrast-Sets (A–G)', () => {
    const validSets = new Set<string>(VALID_CONTRAST_SETS)
    const usedSets = new Set<string>()
    for (const mod of CURRICULUM_MODULES) {
      for (const cs of mod.linkedContent.contrastSets) {
        expect(validSets.has(cs)).toBe(true)
        usedSets.add(cs)
      }
      if (mod.bossDuel) {
        for (const cs of mod.bossDuel.contrastSets) {
          expect(validSets.has(cs)).toBe(true)
          usedSets.add(cs)
        }
      }
    }
    for (const cs of VALID_CONTRAST_SETS) {
      expect(usedSets.has(cs)).toBe(true)
    }
  })

  it('definiert die Mastery-Regeln mit Bronze/Silber/Gold und Schwellenwerten 75 % / 80 %', () => {
    expect(MASTERY_RULES.rings.map((r) => r.status)).toEqual([
      'bronze',
      'silver',
      'gold',
    ])
    expect(MASTERY_RULES.goldCheckpointThreshold).toBe(0.75)
    expect(MASTERY_RULES.goldQuickTestThreshold).toBe(0.8)
    expect(MASTERY_RULES.checkpointRequiresActiveOutput).toBe(true)
  })
})
