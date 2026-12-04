import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPalmGuard, isPointerAllowed, PALM_LOCK_MS } from './palmGuard'

describe('palmGuard: Pen-only-Filter', () => {
  it('erlaubt pen und mouse immer, touch nur wenn penOnly aus ist', () => {
    expect(isPointerAllowed('pen', false)).toBe(true)
    expect(isPointerAllowed('pen', true)).toBe(true)

    expect(isPointerAllowed('mouse', false)).toBe(true)
    expect(isPointerAllowed('mouse', true)).toBe(true)

    expect(isPointerAllowed('touch', false)).toBe(true)
    expect(isPointerAllowed('touch', true)).toBe(false)
  })
})

describe('palmGuard: 250-ms-Aktiv-Schreib-Sperre', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('ist initial entsperrt und führt Aktionen aus', () => {
    const guard = createPalmGuard()
    const action = vi.fn()
    expect(guard.isLocked()).toBe(false)
    expect(guard.guardAction(action)).toBe(true)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('sperrt während eines aktiven Strichs und für genau 250 ms nach pointerup', () => {
    expect(PALM_LOCK_MS).toBe(250)
    const guard = createPalmGuard()
    const action = vi.fn()

    guard.onStrokeStart(1)
    expect(guard.isLocked()).toBe(true)
    expect(guard.guardAction(action)).toBe(false)

    // Auch nach langer Schreibzeit bleibt es bis pointerup gesperrt
    vi.advanceTimersByTime(1000)
    expect(guard.isLocked()).toBe(true)

    guard.onStrokeEnd(1)
    expect(guard.isLocked()).toBe(true)
    expect(guard.guardAction(action)).toBe(false)

    vi.advanceTimersByTime(100)
    expect(guard.isLocked()).toBe(true)
    expect(guard.guardAction(action)).toBe(false)

    vi.advanceTimersByTime(149) // gesamt 249 ms nach pointerup
    expect(guard.isLocked()).toBe(true)
    expect(guard.guardAction(action)).toBe(false)

    vi.advanceTimersByTime(1) // exakt 250 ms nach pointerup
    expect(guard.isLocked()).toBe(false)
    expect(guard.guardAction(action)).toBe(true)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('verlängert die Sperre sauber, wenn innerhalb der 250 ms erneut angesetzt wird', () => {
    const guard = createPalmGuard()
    const action = vi.fn()

    guard.onStrokeStart(1)
    guard.onStrokeEnd(1)

    vi.advanceTimersByTime(150)
    expect(guard.isLocked()).toBe(true)

    // Zweiter Strich beginnt vor Ablauf der 250 ms
    guard.onStrokeStart(2)
    vi.advanceTimersByTime(200)
    // Erster Timer wäre längst abgelaufen, aber zweiter Strich läuft noch
    expect(guard.isLocked()).toBe(true)

    guard.onStrokeEnd(2)
    vi.advanceTimersByTime(249)
    expect(guard.isLocked()).toBe(true)
    expect(guard.guardAction(action)).toBe(false)

    vi.advanceTimersByTime(1)
    expect(guard.isLocked()).toBe(false)
    expect(guard.guardAction(action)).toBe(true)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('bleibt bei mehreren gleichzeitigen Pointern gesperrt, bis alle beendet und 250 ms vergangen sind', () => {
    const guard = createPalmGuard()
    guard.onStrokeStart(10)
    guard.onStrokeStart(20)
    guard.onStrokeEnd(10)

    vi.advanceTimersByTime(500)
    expect(guard.isLocked()).toBe(true)

    guard.onStrokeEnd(20)
    expect(guard.isLocked()).toBe(true)

    vi.advanceTimersByTime(249)
    expect(guard.isLocked()).toBe(true)

    vi.advanceTimersByTime(1)
    expect(guard.isLocked()).toBe(false)
  })

  it('benachrichtigt Subscriber nur bei Zustandswechseln und unterstützt reset()', () => {
    const guard = createPalmGuard()
    const events: boolean[] = []
    const unsub = guard.subscribe((locked) => events.push(locked))

    guard.onStrokeStart(1)
    guard.onStrokeStart(1)
    guard.onStrokeEnd(1)
    vi.advanceTimersByTime(250)

    expect(events).toEqual([true, false])

    guard.onStrokeStart(2)
    guard.reset()
    expect(guard.isLocked()).toBe(false)
    expect(events).toEqual([true, false, true, false])

    unsub()
    guard.onStrokeStart(3)
    expect(events).toEqual([true, false, true, false])
  })
})
