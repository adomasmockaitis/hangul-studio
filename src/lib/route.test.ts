import { describe, expect, it } from 'vitest'
import { buildHash, parseHash, parseLearnSection } from './route'

describe('route', () => {
  it('fällt bei leerem oder unbekanntem Hash auf #/heute zurück', () => {
    expect(parseHash('')).toEqual({ tab: 'heute', sub: '', rest: '' })
    expect(parseHash('#')).toEqual({ tab: 'heute', sub: '', rest: '' })
    expect(parseHash('#/')).toEqual({ tab: 'heute', sub: '', rest: '' })
    expect(parseHash('#/unbekannt/x')).toEqual({ tab: 'heute', sub: '', rest: '' })
  })

  it('parst alle Haupt- und Nebenrouten korrekt', () => {
    expect(parseHash('#/heute')).toEqual({ tab: 'heute', sub: '', rest: '' })
    expect(parseHash('#/woerter/ordner')).toEqual({ tab: 'woerter', sub: '', rest: '' })
    expect(parseHash('#/labor')).toEqual({ tab: 'labor', sub: '', rest: '' })
    expect(parseHash('#/geschichten/stufe-1/cafe')).toEqual({ tab: 'geschichten', sub: 'stufe-1', rest: 'cafe' })
    expect(parseHash('#/sprechen/call/restaurant')).toEqual({ tab: 'sprechen', sub: 'call', rest: 'restaurant' })
    expect(parseHash('#/einstellungen/ki')).toEqual({ tab: 'einstellungen', sub: 'ki', rest: '' })
  })

  it('parst #/lernen/(kurs|frei|klausur)/* und nutzt kurs als Standard', () => {
    expect(parseHash('#/lernen')).toEqual({ tab: 'lernen', sub: 'kurs', rest: '' })
    expect(parseHash('#/lernen/kurs/m2')).toEqual({ tab: 'lernen', sub: 'kurs', rest: 'm2' })
    expect(parseHash('#/lernen/frei/grammatik/set-a')).toEqual({ tab: 'lernen', sub: 'frei', rest: 'grammatik/set-a' })
    expect(parseHash('#/lernen/klausur/zwischen')).toEqual({ tab: 'lernen', sub: 'klausur', rest: 'zwischen' })
    expect(parseHash('#/lernen/ungueltig/irgendwas')).toEqual({ tab: 'lernen', sub: 'kurs', rest: '' })
    expect(parseLearnSection('frei')).toBe('frei')
    expect(parseLearnSection('andere')).toBe('kurs')
  })

  it('erzeugt saubere Hashes und besteht den Roundtrip', () => {
    expect(buildHash('heute')).toBe('#/heute')
    expect(buildHash('woerter', 'ignoriert')).toBe('#/woerter')
    expect(buildHash('labor')).toBe('#/labor')
    expect(buildHash('lernen')).toBe('#/lernen/kurs')
    expect(buildHash('lernen', 'frei', 'vokabeln')).toBe('#/lernen/frei/vokabeln')
    expect(buildHash('lernen', 'klausur')).toBe('#/lernen/klausur')
    expect(buildHash('einstellungen', 'konto')).toBe('#/einstellungen/konto')
    expect(buildHash('geschichten', 'g-01', 'quiz')).toBe('#/geschichten/g-01/quiz')
    expect(parseHash(buildHash('sprechen', 'coach', 'minimalpaare'))).toEqual({
      tab: 'sprechen',
      sub: 'coach',
      rest: 'minimalpaare',
    })
  })
})
