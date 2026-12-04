import { describe, expect, it } from 'vitest'
import { emptyPayload, fingerprint } from './merge'
import { memoryRemote, syncWithRemote } from './remoteSync'
import { emptyParticleState } from './legacy/particleState'

// Regression: verschachtelte Schlüssel in particles (lessons) kamen nach Laden/Merge in anderer
// Reihenfolge an → Fingerprint ungleich → jeder Abgleich lud neu hoch (Sync-Endlosschleife, 04.12.2026).
describe('Sync-Fingerprint', () => {
  const withLessons = (lessons: Record<string, { right: number; wrong: number }>) => {
    const pa = emptyParticleState()
    pa.progress = { e: { status: 'passed', updatedAt: 1, lessons } } as unknown as typeof pa.progress
    return { ...emptyPayload(), particles: pa }
  }

  it('ignoriert die Reihenfolge verschachtelter Partikel-Schlüssel', () => {
    const a = withLessons({ ort: { right: 1, wrong: 0 }, zeit: { right: 1, wrong: 0 } })
    const b = withLessons({ zeit: { wrong: 0, right: 1 }, ort: { right: 1, wrong: 0 } })
    expect(fingerprint(a)).toBe(fingerprint(b))
  })

  it('lädt nicht erneut hoch, wenn sich nur die Schlüssel-Reihenfolge unterscheidet', async () => {
    const remote = memoryRemote(withLessons({ zeit: { wrong: 0, right: 1 }, ort: { right: 1, wrong: 0 } }))
    const local = withLessons({ ort: { right: 1, wrong: 0 }, zeit: { right: 1, wrong: 0 } })
    const res = await syncWithRemote({ remote, getLocal: () => local, applyLocal: () => {} })
    expect(res.uploaded).toBe(false)
    expect(remote.saves).toBe(0)
  })
})
