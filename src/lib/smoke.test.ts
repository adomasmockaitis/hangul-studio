import { describe, expect, it } from 'vitest'

describe('Projekt-Setup', () => {
  it('Vitest läuft', () => {
    expect('한'.normalize('NFD').length).toBe(3)
  })
})
