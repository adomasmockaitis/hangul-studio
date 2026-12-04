import { describe, expect, it, vi } from 'vitest'
import type { Stroke } from './ink'
import { checkHandwriting, dynamicTimeoutMs } from './handwritingCheck'

const sampleStroke: Stroke = [
  { x: 10, y: 10, t: 0 },
  { x: 40, y: 40, t: 80 },
]

describe('handwritingCheck', () => {
  it('prüft Standard-Reihenfolge inputtools → gemini → manual und wertet Top-1 streng aus', async () => {
    const readInputTools = vi.fn().mockResolvedValue(['안녕', '안영'])
    const readGemini = vi.fn()

    const res = await checkHandwriting({
      expected: '안녕',
      strokes: [sampleStroke],
      deps: { readInputTools, readGemini, hasGeminiKey: () => true },
    })

    expect(readInputTools).toHaveBeenCalledTimes(1)
    expect(readGemini).not.toHaveBeenCalled()
    expect(res).toMatchObject({
      ok: true,
      read: '안녕',
      method: 'inputtools',
      uncertain: true,
      candidates: ['안녕', '안영'],
    })
  })

  it('wertet Input Tools als falsch, wenn das Zielwort erst auf Rang 2 steht', async () => {
    const readInputTools = vi.fn().mockResolvedValue(['안영', '안녕'])

    const res = await checkHandwriting({
      expected: '안녕',
      strokes: [sampleStroke],
      deps: { readInputTools },
    })

    expect(res.ok).toBe(false)
    expect(res.method).toBe('inputtools')
    expect(res.read).toBe('안영')
    expect(res.uncertain).toBe(true)
  })

  it('normalisiert Hangul-Eingaben und Zielwort beim Vergleich (Leerzeichen/Satzzeichen)', async () => {
    const readInputTools = vi.fn().mockResolvedValue(['안녕하세요'])

    const res = await checkHandwriting({
      expected: '안녕 하세요!',
      strokes: [sampleStroke],
      deps: { readInputTools },
    })

    expect(res.ok).toBe(true)
    expect(res.read).toBe('안녕 하세요!')
  })

  it('wechselt bei Fehler oder leerer Input-Tools-Liste auf Gemini', async () => {
    const readInputTools = vi.fn().mockRejectedValue(new Error('Netzwerkfehler'))
    const readGemini = vi.fn().mockResolvedValue({
      recognizedText: '학교',
      quality: 4,
      tip: '',
      model: 'gemini-3.1-flash-lite',
      ms: 420,
    })

    const res = await checkHandwriting({
      expected: '학교',
      strokes: [sampleStroke],
      pngBase64: 'ZmFrZQ==',
      writingTips: true,
      tipThreshold: 3,
      deps: { readInputTools, readGemini, hasGeminiKey: () => true },
    })

    expect(readInputTools).toHaveBeenCalledTimes(1)
    expect(readGemini).toHaveBeenCalledTimes(1)
    expect(res).toMatchObject({
      ok: true,
      read: '학교',
      method: 'gemini',
      quality: 4,
      model: 'gemini-3.1-flash-lite',
      ms: 420,
    })
    expect(res.note).toContain('Netzwerkfehler')
  })

  it('wechselt bei leerer Kandidatenliste von Input Tools auf Gemini', async () => {
    const readInputTools = vi.fn().mockResolvedValue([])
    const readGemini = vi.fn().mockResolvedValue({
      recognizedText: '사랑',
      quality: 2,
      tip: 'Den zweiten Vokal etwas gerader ziehen.',
      model: 'gemini-flash-lite-latest',
      ms: 310,
    })

    const res = await checkHandwriting({
      expected: '사랑',
      strokes: [sampleStroke],
      pngBase64: () => 'ZmFrZQ==',
      writingTips: true,
      deps: { readInputTools, readGemini, hasGeminiKey: () => true },
    })

    expect(res).toMatchObject({
      ok: true,
      read: '사랑',
      method: 'gemini',
      quality: 2,
      tip: 'Den zweiten Vokal etwas gerader ziehen.',
    })
  })

  it('folgt benutzerdefinierter Reihenfolge gemini → inputtools → manual', async () => {
    const readInputTools = vi.fn().mockResolvedValue(['커피'])
    const readGemini = vi.fn().mockResolvedValue({ recognizedText: '커피', model: 'gemini-3.1-flash-lite', ms: 200 })

    const res = await checkHandwriting({
      expected: '커피',
      strokes: [sampleStroke],
      pngBase64: 'ZmFrZQ==',
      checkOrder: [
        { method: 'gemini', enabled: true },
        { method: 'inputtools', enabled: true },
        { method: 'manual', enabled: true },
      ],
      deps: { readInputTools, readGemini, hasGeminiKey: () => true },
    })

    expect(readGemini).toHaveBeenCalledTimes(1)
    expect(readInputTools).not.toHaveBeenCalled()
    expect(res.method).toBe('gemini')
    expect(res.ok).toBe(true)
  })

  it('überspringt deaktivierte Schritte und Gemini ohne API-Key', async () => {
    const readInputTools = vi.fn().mockResolvedValue(['물'])
    const readGemini = vi.fn()

    const res = await checkHandwriting({
      expected: '물',
      strokes: [sampleStroke],
      pngBase64: 'ZmFrZQ==',
      checkOrder: [
        { method: 'gemini', enabled: true },
        { method: 'inputtools', enabled: false },
        { method: 'manual', enabled: true },
      ],
      deps: { readInputTools, readGemini, hasGeminiKey: () => false },
    })

    expect(readGemini).not.toHaveBeenCalled()
    expect(readInputTools).not.toHaveBeenCalled()
    expect(res).toMatchObject({
      ok: false,
      read: '',
      method: 'manual',
    })
    expect(res.note).toContain('kein API-Key')
  })

  it('fällt sicher auf manual zurück, wenn Gemini und Input Tools scheitern (auch wenn manual deaktiviert ist)', async () => {
    const readInputTools = vi.fn().mockRejectedValue(new Error('Input Tools down'))
    const readGemini = vi.fn().mockRejectedValue(new Error('Gemini Timeout'))

    const res = await checkHandwriting({
      expected: '한국',
      strokes: [sampleStroke],
      pngBase64: 'ZmFrZQ==',
      checkOrder: [
        { method: 'inputtools', enabled: true },
        { method: 'gemini', enabled: true },
        { method: 'manual', enabled: false },
      ],
      deps: { readInputTools, readGemini, hasGeminiKey: () => true },
    })

    expect(res.method).toBe('manual')
    expect(res.ok).toBe(false)
    expect(res.read).toBe('')
    expect(res.note).toContain('Input Tools down')
    expect(res.note).toContain('Gemini Timeout')
  })

  it('skaliert dynamicTimeoutMs nach Silbenzahl und writingTips', () => {
    expect(dynamicTimeoutMs(5, '물', false)).toBe(5000)
    expect(dynamicTimeoutMs(5, '한국어', false)).toBe(5500)
    expect(dynamicTimeoutMs(5, '대한민국만세', false)).toBe(7000)
    expect(dynamicTimeoutMs(5, '물', true)).toBe(7500)
  })
})
