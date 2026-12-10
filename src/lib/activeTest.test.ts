import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearActiveTest,
  getActiveTest,
  isTabLockedByTest,
  setActiveTest,
  subscribeActiveTest,
  type ActiveTest,
} from './activeTest'

describe('activeTest', () => {
  afterEach(() => {
    setActiveTest(null)
  })

  it('verwaltet den aktuellen Testzustand und benachrichtigt Listener', () => {
    const listener = vi.fn()
    const off = subscribeActiveTest(listener)

    expect(getActiveTest()).toBeNull()
    const entry: ActiveTest = { label: 'Klausur', end: vi.fn(), allowedTabs: ['lernen'] }
    setActiveTest(entry)

    expect(getActiveTest()).toBe(entry)
    expect(listener).toHaveBeenCalledTimes(1)

    clearActiveTest(entry)
    expect(getActiveTest()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(2)

    off()
    setActiveTest(entry)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('löscht nur den passenden Eintrag bei clearActiveTest(expected)', () => {
    const first: ActiveTest = { label: 'Test 1', end: vi.fn() }
    const second: ActiveTest = { label: 'Test 2', end: vi.fn() }

    setActiveTest(first)
    setActiveTest(second)
    clearActiveTest(first)
    expect(getActiveTest()).toBe(second)

    clearActiveTest(second)
    expect(getActiveTest()).toBeNull()
  })

  it('sperrt nur nicht erlaubte Tabs während einer Klausur', () => {
    const exam: ActiveTest = { label: 'Klausur', end: vi.fn(), allowedTabs: ['lernen'] }
    setActiveTest(exam)

    expect(isTabLockedByTest('lernen')).toBe(false)
    expect(isTabLockedByTest('heute')).toBe(true)
    expect(isTabLockedByTest('geschichten')).toBe(true)
    expect(isTabLockedByTest('sprechen')).toBe(true)
    expect(isTabLockedByTest('woerter')).toBe(true)
    expect(isTabLockedByTest('einstellungen')).toBe(true)

    const quiz: ActiveTest = { label: 'Quiz', end: vi.fn() }
    setActiveTest(quiz)
    expect(isTabLockedByTest('heute')).toBe(false)
    expect(isTabLockedByTest('woerter')).toBe(false)
  })
})
