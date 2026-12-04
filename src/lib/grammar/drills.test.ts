import { describe, expect, it } from 'vitest'
import {
  CONTRAST_SETS,
  buildContrastDrill,
  checkBlankAnswer,
  checkTranslationAnswer,
  interleaveTasks,
  rankWeakSets,
} from './drills'
import type { GrammarSetId } from './templates'

describe('drills – Kontrast-Drills & Interleaving', () => {
  it('verhindert mit interleaveTasks zwei gleiche Zielpartikeln hintereinander, wenn mathematisch möglich', () => {
    const input = [
      { id: '1', targetKey: '이/가' },
      { id: '2', targetKey: '이/가' },
      { id: '3', targetKey: '이/가' },
      { id: '4', targetKey: '은/는' },
      { id: '5', targetKey: '은/는' },
      { id: '6', targetKey: '을/를' },
      { id: '7', targetKey: '을/를' },
    ]
    const out = interleaveTasks(input)
    expect(out).toHaveLength(input.length)
    for (let i = 1; i < out.length; i++) {
      expect(out[i].targetKey).not.toBe(out[i - 1].targetKey)
    }
  })

  it('erzeugt für alle Sets A–G kontrastive Runden ohne direkt wiederholten targetKey', () => {
    for (const meta of CONTRAST_SETS) {
      const round = buildContrastDrill({
        set: meta.id as GrammarSetId,
        mode: 'contrast',
        count: 10,
        seed: 2026 + meta.id.charCodeAt(0),
      })
      expect(round).toHaveLength(10)
      for (let i = 1; i < round.length; i++) {
        expect(round[i].targetKey).not.toBe(round[i - 1].targetKey)
      }
    }
  })

  it('liefert im Blitz-Modus für jede Lücke 3–4 eindeutige Optionen inklusive der richtigen Antwort', () => {
    for (const setId of ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as GrammarSetId[]) {
      const round = buildContrastDrill({ set: setId, mode: 'blitz', count: 8, seed: 55 })
      expect(round.length).toBeGreaterThan(0)
      for (const task of round) {
        expect(task.options).toHaveLength(task.blanks.length)
        task.blanks.forEach((blank, idx) => {
          const opts = task.options[idx]
          expect(opts.length).toBeGreaterThanOrEqual(3)
          expect(opts.length).toBeLessThanOrEqual(4)
          expect(new Set(opts).size).toBe(opts.length)
          expect(opts).toContain(blank.answer)
        })
      }
    }
  })

  it('unterstützt Satzpaare, Mini-Dialoge und DE->KO-Übersetzungen', () => {
    const pairs = buildContrastDrill({ set: 'D', mode: 'pairs', count: 6, seed: 11 })
    expect(pairs.length).toBeGreaterThan(0)
    expect(pairs.every((t) => t.format === 'pair')).toBe(true)

    const dialogues = buildContrastDrill({ set: 'G', mode: 'dialogues', count: 8, seed: 22 })
    expect(dialogues.length).toBeGreaterThan(0)
    expect(dialogues.every((t) => t.format === 'dialogue')).toBe(true)

    const translations = buildContrastDrill({ set: 'G', mode: 'translate', count: 6, seed: 33 })
    expect(translations.length).toBeGreaterThan(0)
    expect(translations.every((t) => t.format === 'translate')).toBe(true)
  })

  it('prüft Lücken-Antworten inkl. Null-Partikel und Alternativen', () => {
    expect(
      checkBlankAnswer({ noun: '내일', particle: '∅', answer: '∅', accepted: ['Ø', 'ø', '-'] }, 'Ø').ok,
    ).toBe(true)
    expect(
      checkBlankAnswer({ noun: '내일', particle: '∅', answer: '∅', accepted: ['Ø', 'ø', '-'] }, 'keine').ok,
    ).toBe(true)
    expect(
      checkBlankAnswer({ noun: '빵', particle: '과/와', answer: '과', accepted: ['하고'] }, '하고'),
    ).toEqual({ ok: true, usedAlternative: true, normalizedInput: '하고' })
    expect(
      checkBlankAnswer({ noun: '커피', particle: '을/를', answer: '를' }, '커피를').ok,
    ).toBe(true)
    expect(
      checkBlankAnswer({ noun: '커피', particle: '을/를', answer: '를' }, '을').ok,
    ).toBe(false)
  })

  it('prüft Übersetzungen und sortiert schwache Sets korrekt', () => {
    expect(checkTranslationAnswer('저는 사과를 먹어요.', '저는 사과를 먹어요').ok).toBe(true)
    expect(checkTranslationAnswer('저는 사과를 먹어요.', '저는 사과를 마셔요').ok).toBe(false)

    const ranked = rankWeakSets({
      A: { right: 9, wrong: 1, updatedAt: 1 },
      C: { right: 2, wrong: 8, updatedAt: 1 },
      E: { right: 5, wrong: 5, updatedAt: 1 },
    })
    expect(ranked[0]).toBe('C')
    expect(ranked[1]).toBe('E')
    expect(ranked[2]).toBe('A')
  })
})
