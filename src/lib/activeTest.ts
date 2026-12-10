import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Tab } from './route'

/**
 * Läuft gerade ein Test (Quiz/Diktat) oder eine Klausur?
 * - Quiz/Diktat (ohne allowedTabs): nur der Wechsel ins Wörterbuch fragt nach; alle anderen Tabs laufen normal.
 * - Klausur (mit allowedTabs): alle nicht erlaubten Tabs sind in der Navigation gesperrt (Schloss) und fragen vor dem Abgeben nach.
 */
export interface ActiveTest {
  label: string
  end: () => void
  allowedTabs?: Tab[]
}

let current: ActiveTest | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const getActiveTest = () => current

export function subscribeActiveTest(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function setActiveTest(entry: ActiveTest | null): void {
  current = entry
  emit()
}

export function clearActiveTest(expected?: ActiveTest): void {
  if (expected && current !== expected) return
  if (current === null) return
  current = null
  emit()
}

/** Prüft, ob ein Tab während eines aktiven Tests (z. B. Klausur) gesperrt ist. */
export function isTabLockedByTest(tab: Tab, test: ActiveTest | null = current): boolean {
  return Boolean(test?.allowedTabs && !test.allowedTabs.includes(tab))
}

export function useCurrentActiveTest(): ActiveTest | null {
  return useSyncExternalStore(subscribeActiveTest, getActiveTest, getActiveTest)
}

export function useActiveTest(active: boolean, label: string, end: () => void, allowedTabs?: Tab[]) {
  const endRef = useRef(end)
  endRef.current = end
  const tabsKey = allowedTabs?.join(',') ?? ''
  useEffect(() => {
    if (!active) return
    const entry: ActiveTest = {
      label,
      end: () => endRef.current(),
      ...(allowedTabs ? { allowedTabs } : {}),
    }
    setActiveTest(entry)
    return () => {
      clearActiveTest(entry)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, label, tabsKey])
}
