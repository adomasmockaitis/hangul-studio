/**
 * Reine Handballen-Schutzlogik ohne React-Abhängigkeit (SPEC-v3 Abschnitt 3.3).
 *
 * 1. 250-ms-Aktiv-Schreib-Sperre: Während ein Strich aktiv ist und für 250 ms nach pointerup
 *    werden Navigations-Aktionen (Weiter, Überspringen, Zurück, Schließen) ignoriert.
 * 2. Pen-only-Filter: 'pen' und 'mouse' sind immer erlaubt; 'touch' nur, wenn penOnly aus ist.
 */

export const PALM_LOCK_MS = 250

export type PointerKind = 'pen' | 'mouse' | 'touch' | (string & {})

/**
 * Entscheidet, ob ein Pointer-Event auf dem Zeichenfeld zeichnen darf.
 * - 'pen': immer erlaubt
 * - 'mouse': immer erlaubt
 * - 'touch' (und sonstige): nur erlaubt, wenn penOnly === false
 */
export function isPointerAllowed(pointerType: PointerKind, penOnly: boolean): boolean {
  if (pointerType === 'pen' || pointerType === 'mouse') return true
  return !penOnly
}

export interface PalmGuardOptions {
  /** Nachlauf-Sperrzeit nach pointerup in ms (Standard: 250) */
  lockMs?: number
  /** Zeitquelle für deterministische Tests */
  now?: () => number
}

export interface PalmGuard {
  /** Meldet den Beginn eines aktiven Strichs (pointerdown) */
  onStrokeStart: (pointerId?: number) => void
  /** Meldet das Ende eines Strichs (pointerup / pointercancel) */
  onStrokeEnd: (pointerId?: number) => void
  /** true, solange ein Strich aktiv ist oder die Nachlauf-Sperrfrist läuft */
  isLocked: () => boolean
  /** Führt fn nur aus, wenn nicht gesperrt; gibt true zurück, falls ausgeführt */
  guardAction: (fn: () => void) => boolean
  /** Setzt aktive Pointer und Sperr-Timer vollständig zurück */
  reset: () => void
  /** Beobachtet Zustandswechsel (locked: true/false) und gibt eine Unsubscribe-Funktion zurück */
  subscribe: (listener: (locked: boolean) => void) => () => void
}

export function createPalmGuard(options: PalmGuardOptions = {}): PalmGuard {
  const lockMs = options.lockMs ?? PALM_LOCK_MS
  const now = options.now ?? (() => Date.now())

  const activePointers = new Set<number>()
  const listeners = new Set<(locked: boolean) => void>()
  let lockedUntil = 0
  let unlockTimer: ReturnType<typeof setTimeout> | null = null
  let lastNotified = false

  const clearTimer = () => {
    if (unlockTimer !== null) {
      clearTimeout(unlockTimer)
      unlockTimer = null
    }
  }

  const isLocked = (): boolean => activePointers.size > 0 || now() < lockedUntil

  const notifyIfChanged = () => {
    const current = isLocked()
    if (current === lastNotified) return
    lastNotified = current
    for (const listener of listeners) listener(current)
  }

  const onStrokeStart = (pointerId = -1) => {
    clearTimer()
    lockedUntil = 0
    activePointers.add(pointerId)
    notifyIfChanged()
  }

  const onStrokeEnd = (pointerId = -1) => {
    if (!activePointers.delete(pointerId) && activePointers.size > 0) return
    if (activePointers.size > 0) return

    clearTimer()
    if (lockMs <= 0) {
      lockedUntil = 0
      notifyIfChanged()
      return
    }

    lockedUntil = now() + lockMs
    notifyIfChanged()
    unlockTimer = setTimeout(() => {
      unlockTimer = null
      if (activePointers.size === 0 && now() >= lockedUntil) {
        lockedUntil = 0
      }
      notifyIfChanged()
    }, lockMs)
  }

  const guardAction = (fn: () => void): boolean => {
    if (isLocked()) return false
    fn()
    return true
  }

  const reset = () => {
    clearTimer()
    activePointers.clear()
    lockedUntil = 0
    notifyIfChanged()
  }

  const subscribe = (listener: (locked: boolean) => void): (() => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return {
    onStrokeStart,
    onStrokeEnd,
    isLocked,
    guardAction,
    reset,
    subscribe,
  }
}
