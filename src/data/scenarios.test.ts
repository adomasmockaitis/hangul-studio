import { describe, expect, it } from 'vitest'
import {
  buildCustomScenario,
  CURATED_SCENARIO_CATEGORIES,
  SCENARIOS,
} from './scenarios'

describe('SCENARIOS (Säule 5.2)', () => {
  it('enthält exakt 14 kuratierte Szenarien', () => {
    expect(SCENARIOS).toHaveLength(14)
  })

  it('deckt alle drei kuratierten Kategorien vollständig ab', () => {
    const counts = new Map<string, number>()
    for (const s of SCENARIOS) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1)
    }

    for (const cat of CURATED_SCENARIO_CATEGORIES) {
      expect(counts.get(cat)).toBeGreaterThan(0)
    }
    expect(counts.get('Alltag & Essen')).toBe(4)
    expect(counts.get('Uni & Soziales')).toBe(4)
    expect(counts.get('Unterwegs & Spezial')).toBe(6)
  })

  it('hat eindeutige Szenario-IDs', () => {
    const ids = SCENARIOS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('enthält in jedem systemPrompt den Platzhalter {{activeWords}} und alle Pflichtfelder', () => {
    for (const s of SCENARIOS) {
      expect(s.title.trim().length).toBeGreaterThan(0)
      expect(['A1.1', 'A1.2', 'A2']).toContain(s.level)
      expect(['haeyo', 'hamnida']).toContain(s.politeness)
      expect(s.aiRole.trim().length).toBeGreaterThan(0)
      expect(s.userGoal.trim().length).toBeGreaterThan(0)
      expect(s.systemPrompt).toContain('{{activeWords}}')
      expect(s.openingLine.ko.trim().length).toBeGreaterThan(0)
      expect(s.openingLine.de.trim().length).toBeGreaterThan(0)
      expect(s.usefulPhrases.length).toBeGreaterThanOrEqual(4)
      expect(s.usefulPhrases.length).toBeLessThanOrEqual(6)
      for (const phrase of s.usefulPhrases) {
        expect(phrase.ko.trim().length).toBeGreaterThan(0)
        expect(phrase.de.trim().length).toBeGreaterThan(0)
      }
      expect(s.hints.length).toBeGreaterThanOrEqual(2)
      for (const hintPhase of s.hints) {
        expect(hintPhase.phase.trim().length).toBeGreaterThan(0)
        expect(hintPhase.ideas).toHaveLength(2)
        for (const idea of hintPhase.ideas) {
          expect(idea.ko.trim().length).toBeGreaterThan(0)
          expect(idea.de.trim().length).toBeGreaterThan(0)
        }
      }
      expect(s.keyVocab.length).toBeGreaterThan(0)
      for (const vocab of s.keyVocab) {
        expect(vocab.ko.trim().length).toBeGreaterThan(0)
        expect(vocab.de.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('verwendet für das Professor-Szenario formelle Höflichkeit (hamnida, A2)', () => {
    const prof = SCENARIOS.find((s) => s.id === 'professor')
    expect(prof).toBeDefined()
    expect(prof?.politeness).toBe('hamnida')
    expect(prof?.level).toBe('A2')
  })
})

describe('buildCustomScenario', () => {
  it('liefert ein gültiges Szenario-Objekt für haeyo und hamnida mit {{activeWords}}', () => {
    const casual = buildCustomScenario('Über meinen Urlaub in Busan erzählen', 'haeyo')
    const formal = buildCustomScenario('Vorstellungsgespräch in Seoul', 'hamnida')

    const curatedIds = new Set(SCENARIOS.map((s) => s.id))

    for (const [custom, expectedPoliteness] of [
      [casual, 'haeyo'] as const,
      [formal, 'hamnida'] as const,
    ]) {
      expect(curatedIds.has(custom.id)).toBe(false)
      expect(custom.id.length).toBeGreaterThan(0)
      expect(custom.politeness).toBe(expectedPoliteness)
      expect(custom.systemPrompt).toContain('{{activeWords}}')
      expect(custom.openingLine.ko.length).toBeGreaterThan(0)
      expect(custom.openingLine.de.length).toBeGreaterThan(0)
      expect(custom.usefulPhrases.length).toBeGreaterThanOrEqual(4)
      expect(custom.usefulPhrases.length).toBeLessThanOrEqual(6)
      expect(custom.hints.length).toBeGreaterThanOrEqual(2)
      for (const h of custom.hints) {
        expect(h.ideas).toHaveLength(2)
      }
      expect(custom.keyVocab.length).toBeGreaterThan(0)
    }

    expect(casual.id).not.toBe(formal.id)
    expect(casual.systemPrompt).toContain('Busan')
  })

  it('behandelt leere Beschreibung robust', () => {
    const fallback = buildCustomScenario('   ', 'haeyo')
    expect(fallback.id.length).toBeGreaterThan(0)
    expect(fallback.title.length).toBeGreaterThan(0)
    expect(fallback.systemPrompt).toContain('{{activeWords}}')
  })
})
